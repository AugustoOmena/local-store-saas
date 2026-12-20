using System.Security.Claims;
using System.Text;
using System.Text.RegularExpressions;
using Identity.API.Contracts;
using Identity.API.Domain;
using Identity.API.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Npgsql;
using Npgsql.NameTranslation;
using StoreSaas.SharedKernel.Errors;
using StoreSaas.SharedKernel.Tenancy;

var builder = WebApplication.CreateBuilder(args);

var connectionString = builder.Configuration.GetConnectionString("DefaultConnection")
    ?? throw new InvalidOperationException("ConnectionStrings:DefaultConnection is not configured.");

var nameTranslator = new NpgsqlNullNameTranslator();

var dataSourceBuilder = new NpgsqlDataSourceBuilder(connectionString);
dataSourceBuilder.MapEnum<TenantMemberRole>("tenant_member_role", nameTranslator);
dataSourceBuilder.MapEnum<CustomDomainStatus>("custom_domain_status", nameTranslator);
var dataSource = dataSourceBuilder.Build();

builder.Services.AddDbContext<IdentityDbContext>(options =>
    options.UseNpgsql(dataSource, o =>
    {
        o.MapEnum<TenantMemberRole>("tenant_member_role", nameTranslator: nameTranslator);
        o.MapEnum<CustomDomainStatus>("custom_domain_status", nameTranslator: nameTranslator);
    }));

builder.Services.AddScoped<ITenantContext, TenantContext>();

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

static IResult ErrorResponse(StoreSaas.SharedKernel.Results.Error error) =>
    Results.Json(new { code = error.Code, message = error.Message }, statusCode: (int)error.Type);

static async Task<User?> GetOrCreateCurrentUserAsync(ClaimsPrincipal principal, IdentityDbContext db, CancellationToken ct)
{
    var sub = principal.FindFirstValue(ClaimTypes.NameIdentifier) ?? principal.FindFirstValue("sub");
    if (!Guid.TryParse(sub, out var authUserId))
        return null;

    var user = await db.Users.FirstOrDefaultAsync(x => x.AuthUserId == authUserId, ct);
    if (user is not null)
        return user;

    var email = principal.FindFirstValue(ClaimTypes.Email) ?? principal.FindFirstValue("email") ?? string.Empty;
    var name = principal.FindFirstValue("name") ?? email.Split('@')[0];

    user = new User
    {
        AuthUserId = authUserId,
        Email = email,
        FullName = name
    };

    db.Users.Add(user);
    await db.SaveChangesAsync(ct);
    return user;
}

var slugRegex = new Regex("^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$", RegexOptions.Compiled);

app.MapGet("/health", () => Results.Ok(new { status = "ok", service = "Identity.API" }));

app.MapGet("/api/me", async (ClaimsPrincipal principal, IdentityDbContext db, CancellationToken ct) =>
{
    var user = await GetOrCreateCurrentUserAsync(principal, db, ct);
    if (user is null)
        return ErrorResponse(ErrorCatalog.AuthRequired);

    return Results.Ok(new
    {
        user.Id,
        user.AuthUserId,
        user.Email,
        user.FullName,
        user.AvatarUrl,
        user.Phone
    });
}).RequireAuthorization();

app.MapGet("/api/tenants/check-availability", async (string? name, string? slug, IdentityDbContext db, CancellationToken ct) =>
{
    var nameAvailable = true;
    var slugAvailable = true;
    var slugValid = true;

    if (!string.IsNullOrWhiteSpace(name))
    {
        var trimmedName = name.Trim();
        nameAvailable = !await db.Tenants.AsNoTracking()
            .AnyAsync(x => x.Name.ToLower() == trimmedName.ToLower(), ct);
    }

    if (!string.IsNullOrWhiteSpace(slug))
    {
        var normalizedSlug = slug.Trim().ToLowerInvariant();
        slugValid = slugRegex.IsMatch(normalizedSlug);
        slugAvailable = slugValid && !await db.Tenants.AsNoTracking()
            .AnyAsync(x => x.Slug == normalizedSlug, ct);
    }

    return Results.Ok(new { nameAvailable, slugValid, slugAvailable });
});

app.MapPost("/api/tenants", async (CreateTenantRequest request, ClaimsPrincipal principal, IdentityDbContext db, CancellationToken ct) =>
{
    var user = await GetOrCreateCurrentUserAsync(principal, db, ct);
    if (user is null)
        return ErrorResponse(ErrorCatalog.AuthRequired);

    var name = request.Name.Trim();
    var slug = request.Slug.Trim().ToLowerInvariant();

    if (!slugRegex.IsMatch(slug))
        return ErrorResponse(ErrorCatalog.StoreSlugInvalid);

    var nameExists = await db.Tenants.AsNoTracking()
        .AnyAsync(x => x.Name.ToLower() == name.ToLower(), ct);
    if (nameExists)
        return ErrorResponse(ErrorCatalog.StoreNameAlreadyExists);

    var slugExists = await db.Tenants.AsNoTracking()
        .AnyAsync(x => x.Slug == slug, ct);
    if (slugExists)
        return ErrorResponse(ErrorCatalog.StoreSlugAlreadyExists);

    await using var transaction = await db.Database.BeginTransactionAsync(ct);

    var tenant = new Tenant
    {
        Name = name,
        Slug = slug,
        LogoUrl = request.LogoUrl,
        PrimaryColor = string.IsNullOrWhiteSpace(request.PrimaryColor) ? "#0F172A" : request.PrimaryColor.Trim(),
        SecondaryColor = string.IsNullOrWhiteSpace(request.SecondaryColor) ? "#3B82F6" : request.SecondaryColor.Trim(),
        ThemePreset = string.IsNullOrWhiteSpace(request.ThemePreset) ? "DEFAULT" : request.ThemePreset.Trim().ToUpperInvariant(),
        Description = request.Description,
        Whatsapp = request.Whatsapp,
        AddressLine = request.AddressLine,
        Neighborhood = request.Neighborhood,
        City = request.City,
        State = request.State?.ToUpperInvariant(),
        ZipCode = request.ZipCode,
        Latitude = request.Latitude,
        Longitude = request.Longitude,
        GooglePlaceId = request.GooglePlaceId
    };

    db.Tenants.Add(tenant);
    await db.SaveChangesAsync(ct);

    var member = new TenantMember
    {
        TenantId = tenant.Id,
        UserId = user.Id,
        Role = TenantMemberRole.OWNER
    };

    db.TenantMembers.Add(member);
    await db.SaveChangesAsync(ct);
    await transaction.CommitAsync(ct);

    return Results.Created($"/api/tenants/public/{tenant.Slug}", new
    {
        tenant.Id,
        tenant.Name,
        tenant.Slug,
        tenant.PrimaryColor,
        tenant.SecondaryColor,
        tenant.ThemePreset,
        tenant.LogoUrl,
        role = member.Role.ToString()
    });
}).RequireAuthorization();

app.MapGet("/api/my-tenants", async (ClaimsPrincipal principal, IdentityDbContext db, CancellationToken ct) =>
{
    var user = await GetOrCreateCurrentUserAsync(principal, db, ct);
    if (user is null)
        return ErrorResponse(ErrorCatalog.AuthRequired);

    var stores = await (
        from m in db.TenantMembers.AsNoTracking()
        join t in db.Tenants.AsNoTracking() on m.TenantId equals t.Id
        where m.UserId == user.Id && (m.Role == TenantMemberRole.OWNER || m.Role == TenantMemberRole.MANAGER)
        select new
        {
            t.Id,
            t.Name,
            t.Slug,
            t.LogoUrl,
            t.PrimaryColor,
            t.SecondaryColor,
            t.IsActive,
            Role = m.Role.ToString()
        }
    ).ToListAsync(ct);

    return Results.Ok(stores);
}).RequireAuthorization();

app.MapGet("/api/tenants/public/{slugOrDomain}", async (string slugOrDomain, IdentityDbContext db, CancellationToken ct) =>
{
    var normalized = slugOrDomain.Trim().ToLowerInvariant();
    var tenant = await db.Tenants
        .AsNoTracking()
        .FirstOrDefaultAsync(x => x.Slug == normalized || x.CustomDomain == normalized, ct);

    if (tenant is null)
        return ErrorResponse(ErrorCatalog.TenantNotFound);

    if (!tenant.IsActive)
        return ErrorResponse(ErrorCatalog.TenantInactive);

    return Results.Ok(new
    {
        tenant.Id,
        tenant.Name,
        tenant.Slug,
        tenant.LogoUrl,
        tenant.PrimaryColor,
        tenant.SecondaryColor,
        tenant.ThemePreset,
        tenant.Description,
        tenant.Whatsapp,
        tenant.AddressLine,
        tenant.Neighborhood,
        tenant.City,
        tenant.State,
        tenant.ZipCode,
        tenant.Latitude,
        tenant.Longitude
    });
});

app.Run();
