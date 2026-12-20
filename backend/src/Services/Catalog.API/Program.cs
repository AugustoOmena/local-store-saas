using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using Catalog.API.Contracts;
using Catalog.API.Domain;
using Catalog.API.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Npgsql;
using Npgsql.NameTranslation;

var builder = WebApplication.CreateBuilder(args);

var connectionString = builder.Configuration.GetConnectionString("DefaultConnection")
    ?? throw new InvalidOperationException("ConnectionStrings:DefaultConnection is not configured.");

var nameTranslator = new NpgsqlNullNameTranslator();

var dataSourceBuilder = new NpgsqlDataSourceBuilder(connectionString);
dataSourceBuilder.MapEnum<ProductType>("product_type", nameTranslator);
var dataSource = dataSourceBuilder.Build();

builder.Services.AddDbContext<CatalogDbContext>(options =>
    options.UseNpgsql(dataSource, o =>
    {
        o.MapEnum<ProductType>("product_type", nameTranslator: nameTranslator);
    }));

builder.Services.ConfigureHttpJsonOptions(options =>
{
    options.SerializerOptions.Converters.Add(new JsonStringEnumConverter());
});

builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
        policy.AllowAnyOrigin().AllowAnyHeader().AllowAnyMethod());
});

var supabaseUrl = builder.Configuration["Supabase:Url"]?.TrimEnd('/');
var jwtSecret = builder.Configuration["Supabase:JwtSecret"];
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        if (!string.IsNullOrWhiteSpace(supabaseUrl))
        {
            options.Authority = $"{supabaseUrl}/auth/v1";
            options.RequireHttpsMetadata = true;
            options.TokenValidationParameters = new TokenValidationParameters
            {
                ValidateIssuer = true,
                ValidIssuer = $"{supabaseUrl}/auth/v1",
                ValidateAudience = true,
                ValidAudience = "authenticated",
                ValidateLifetime = true
            };
        }
        else if (!string.IsNullOrWhiteSpace(jwtSecret))
        {
            options.TokenValidationParameters = new TokenValidationParameters
            {
                ValidateIssuer = false,
                ValidateAudience = false,
                ValidateLifetime = true,
                ValidateIssuerSigningKey = true,
                IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtSecret))
            };
        }
    });

builder.Services.AddAuthorization();

var app = builder.Build();

app.UseCors();
app.UseAuthentication();
app.UseAuthorization();

app.MapGet("/health", () => Results.Ok(new { status = "ok", service = "Catalog.API" }));

app.MapGet("/api/storefront/{tenantId:guid}/categories", async (Guid tenantId, CatalogDbContext db, CancellationToken ct) =>
{
    var categories = await db.Categories.AsNoTracking()
        .Where(x => x.TenantId == tenantId && x.IsActive)
        .OrderBy(x => x.DisplayOrder)
        .ThenBy(x => x.Name)
        .ToListAsync(ct);

    return Results.Ok(categories);
});

app.MapPost("/api/catalog/categories", async (CreateCategoryRequest req, CatalogDbContext db, CancellationToken ct) =>
{
    var slug = req.Slug.Trim().ToLowerInvariant();
    var exists = await db.Categories.AsNoTracking()
        .AnyAsync(x => x.TenantId == req.TenantId && x.Slug == slug, ct);

    if (exists)
        return Results.Json(new { code = "CATEGORY_SLUG_EXISTS", message = "Já existe uma categoria com esse endereço nesta loja." }, statusCode: 409);

    var category = new Category
    {
        TenantId = req.TenantId,
        ParentId = req.ParentId,
        Name = req.Name.Trim(),
        Slug = slug,
        DisplayOrder = req.DisplayOrder
    };

    db.Categories.Add(category);
    await db.SaveChangesAsync(ct);
    return Results.Created($"/api/storefront/{category.TenantId}/categories", category);
}).RequireAuthorization();

app.MapGet("/api/storefront/{tenantId:guid}/products", async (
    Guid tenantId,
    Guid? categoryId,
    ProductType? type,
    CatalogDbContext db,
    CancellationToken ct) =>
{
    var query = db.Products.AsNoTracking()
        .Include(x => x.Variants.Where(v => v.IsActive))
        .Include(x => x.Images.OrderBy(i => i.DisplayOrder))
        .Where(x => x.TenantId == tenantId && x.IsActive);

    if (categoryId.HasValue)
        query = query.Where(x => x.CategoryId == categoryId.Value);

    if (type.HasValue)
        query = query.Where(x => x.ProductType == type.Value);

    var products = await query.OrderByDescending(x => x.CreatedAt).ToListAsync(ct);
    return Results.Ok(products);
});

app.MapPost("/api/catalog/products", async (CreateProductRequest req, CatalogDbContext db, CancellationToken ct) =>
{
    if (req.ProductType == ProductType.SERVICE && (!req.ServiceDurationMinutes.HasValue || req.ServiceDurationMinutes <= 0))
        return Results.Json(new { code = "SERVICE_DURATION_REQUIRED", message = "Informe a duração em minutos para cadastrar um serviço." }, statusCode: 400);

    if (req.ProductType == ProductType.DIGITAL && string.IsNullOrWhiteSpace(req.DigitalAccessUrl))
        return Results.Json(new { code = "DIGITAL_ACCESS_URL_REQUIRED", message = "Informe o link de acesso digital para este infoproduto." }, statusCode: 400);

    var slug = req.Slug.Trim().ToLowerInvariant();
    var exists = await db.Products.AsNoTracking()
        .AnyAsync(x => x.TenantId == req.TenantId && x.Slug == slug, ct);

    if (exists)
        return Results.Json(new { code = "PRODUCT_SLUG_EXISTS", message = "Já existe um produto com esse endereço nesta loja." }, statusCode: 409);

    var product = new Product
    {
        TenantId = req.TenantId,
        CategoryId = req.CategoryId,
        Name = req.Name.Trim(),
        Slug = slug,
        Description = req.Description,
        ProductType = req.ProductType,
        ServiceDurationMinutes = req.ServiceDurationMinutes,
        DigitalAccessUrl = req.DigitalAccessUrl
    };

    db.Products.Add(product);
    await db.SaveChangesAsync(ct);
    return Results.Created($"/api/storefront/{product.TenantId}/products/{product.Id}", product);
}).RequireAuthorization();

app.MapPost("/api/catalog/products/{productId:guid}/variants", async (
    Guid productId,
    CreateVariantRequest req,
    CatalogDbContext db,
    CancellationToken ct) =>
{
    var product = await db.Products.FirstOrDefaultAsync(x => x.Id == productId && x.TenantId == req.TenantId, ct);
    if (product is null)
        return Results.Json(new { code = "PRODUCT_NOT_FOUND", message = "Produto ou serviço não encontrado nesta loja." }, statusCode: 404);

    if (!string.IsNullOrWhiteSpace(req.Sku))
    {
        var sku = req.Sku.Trim();
        var skuExists = await db.ProductVariants.AsNoTracking()
            .AnyAsync(x => x.TenantId == req.TenantId && x.Sku == sku, ct);
        if (skuExists)
            return Results.Json(new { code = "PRODUCT_SKU_DUPLICATED", message = "Já existe uma variante com este código SKU na sua loja." }, statusCode: 409);
    }

    var variant = new ProductVariant
    {
        TenantId = req.TenantId,
        ProductId = productId,
        Sku = req.Sku?.Trim(),
        Price = req.Price,
        DiscountPrice = req.DiscountPrice,
        StockQuantity = req.StockQuantity,
        Attributes = req.Attributes.HasValue ? JsonDocument.Parse(req.Attributes.Value.GetRawText()) : JsonDocument.Parse("{}"),
        WeightGrams = req.WeightGrams,
        HeightCm = req.HeightCm,
        WidthCm = req.WidthCm,
        LengthCm = req.LengthCm
    };

    db.ProductVariants.Add(variant);
    await db.SaveChangesAsync(ct);
    return Results.Created($"/api/catalog/products/{productId}/variants/{variant.Id}", variant);
}).RequireAuthorization();

app.MapPost("/api/catalog/products/{productId:guid}/images", async (
    Guid productId,
    AddProductImageRequest req,
    CatalogDbContext db,
    CancellationToken ct) =>
{
    var productExists = await db.Products.AsNoTracking()
        .AnyAsync(x => x.Id == productId && x.TenantId == req.TenantId, ct);
    if (!productExists)
        return Results.Json(new { code = "PRODUCT_NOT_FOUND", message = "Produto ou serviço não encontrado nesta loja." }, statusCode: 404);

    var image = new ProductImage
    {
        TenantId = req.TenantId,
        ProductId = productId,
        VariantId = req.VariantId,
        ImageUrl = req.ImageUrl.Trim(),
        DisplayOrder = req.DisplayOrder,
        IsPrimary = req.IsPrimary
    };

    db.ProductImages.Add(image);
    await db.SaveChangesAsync(ct);
    return Results.Created($"/api/catalog/products/{productId}/images/{image.Id}", image);
}).RequireAuthorization();

app.Run();
