using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using Commerce.API.Contracts;
using Commerce.API.Domain;
using Commerce.API.Infrastructure.Integrations;
using Commerce.API.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Npgsql;

var builder = WebApplication.CreateBuilder(args);

var connectionString = builder.Configuration.GetConnectionString("DefaultConnection")
    ?? throw new InvalidOperationException("ConnectionStrings:DefaultConnection is not configured.");

var dataSourceBuilder = new NpgsqlDataSourceBuilder(connectionString);
dataSourceBuilder.MapEnum<FulfillmentType>("fulfillment_type");
dataSourceBuilder.MapEnum<PaymentMethod>("payment_method");
dataSourceBuilder.MapEnum<OrderStatus>("order_status");
dataSourceBuilder.MapEnum<PaymentProvider>("payment_provider");
dataSourceBuilder.MapEnum<PaymentStatus>("payment_status");
dataSourceBuilder.MapEnum<IntegrationProvider>("integration_provider");
var dataSource = dataSourceBuilder.Build();

builder.Services.AddDbContext<CommerceDbContext>(options =>
    options.UseNpgsql(dataSource));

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

builder.Services.AddHttpClient();
builder.Services.AddSingleton<OAuthIntegrationService>();
builder.Services.AddAuthorization();

var app = builder.Build();

app.UseCors();
app.UseAuthentication();
app.UseAuthorization();

app.MapGet("/health", () => Results.Ok(new { status = "ok", service = "Commerce.API" }));

// Checkout: cria pedido (permite guest ou usuário autenticado)

var ordersStore = new System.Collections.Concurrent.ConcurrentDictionary<string, List<object>>();

app.MapGet("/api/checkout/orders/{tenantSlug}", (string tenantSlug) =>
{
    if (ordersStore.TryGetValue(tenantSlug.ToLowerInvariant(), out var list))
        return Results.Ok(list);
    return Results.Ok(Array.Empty<object>());
});

app.MapPost("/api/checkout/orders", async (CreateOrderRequest req, CommerceDbContext db, CancellationToken ct) =>
{
    if (req.Items is null || req.Items.Count == 0)
        return Results.Json(new { code = "EMPTY_CART", message = "Seu carrinho está vazio. Adicione ao menos um item para finalizar." }, statusCode: 400);

    if (req.FulfillmentType == FulfillmentType.SERVICE_APPOINTMENT && !req.ScheduledAt.HasValue)
        return Results.Json(new { code = "SCHEDULED_DATE_REQUIRED", message = "Selecione uma data e horário para agendar este serviço." }, statusCode: 400);

    if (req.FulfillmentType == FulfillmentType.DIGITAL_ACCESS && req.Items.Any(i => string.IsNullOrWhiteSpace(i.DigitalAccessEmail)))
        return Results.Json(new { code = "DIGITAL_EMAIL_REQUIRED", message = "Informe o e-mail que receberá o acesso ao produto digital." }, statusCode: 400);

    var orderCount = await db.Orders.CountAsync(x => x.TenantId == req.TenantId, ct);
    var orderNumber = $"#{1001 + orderCount}";

    var items = req.Items.Select(i => new OrderItem
    {
        ProductId = i.ProductId,
        VariantId = i.VariantId,
        ProductNameSnapshot = i.ProductNameSnapshot.Trim(),
        VariantAttributesSnapshot = i.VariantAttributesSnapshot.HasValue
            ? JsonDocument.Parse(i.VariantAttributesSnapshot.Value.GetRawText())
            : JsonDocument.Parse("{}"),
        UnitPrice = i.UnitPrice,
        DiscountApplied = i.DiscountApplied,
        Quantity = i.Quantity,
        TotalPrice = (i.UnitPrice - i.DiscountApplied) * i.Quantity,
        DigitalAccessEmail = i.DigitalAccessEmail?.Trim()
    }).ToList();

    var subtotal = items.Sum(x => x.UnitPrice * x.Quantity);
    var discount = items.Sum(x => x.DiscountApplied * x.Quantity);
    var total = subtotal - discount + req.ShippingCost;

    var order = new Order
    {
        TenantId = req.TenantId,
        OrderNumber = orderNumber,
        CustomerUserId = req.CustomerUserId,
        CustomerName = req.CustomerName.Trim(),
        CustomerEmail = req.CustomerEmail.Trim(),
        CustomerPhone = req.CustomerPhone?.Trim(),
        FulfillmentType = req.FulfillmentType,
        PaymentMethod = req.PaymentMethod,
        OrderStatus = req.PaymentMethod == PaymentMethod.PAY_ON_SITE
            ? OrderStatus.PENDING
            : OrderStatus.AWAITING_PAYMENT,
        SubtotalAmount = subtotal,
        DiscountAmount = discount,
        ShippingCost = req.ShippingCost,
        TotalAmount = total,
        ShippingAddress = req.ShippingAddress.HasValue
            ? JsonDocument.Parse(req.ShippingAddress.Value.GetRawText())
            : null,
        ScheduledAt = req.ScheduledAt,
        Notes = req.Notes,
        Items = items
    };

    var payment = new Payment
    {
        TenantId = order.TenantId,
        OrderId = order.Id,
        Provider = req.PaymentMethod == PaymentMethod.PAY_ON_SITE
            ? PaymentProvider.MANUAL_LOCAL
            : PaymentProvider.MERCADO_PAGO,
        IdempotencyKey = $"order-{order.Id}",
        Status = PaymentStatus.PENDING,
        Amount = order.TotalAmount
    };

    db.Orders.Add(order);
    db.Payments.Add(payment);
    await db.SaveChangesAsync(ct);

    return Results.Created($"/api/tenant/{order.TenantId}/orders/{order.Id}", new
    {
        order.Id,
        order.OrderNumber,
        order.OrderStatus,
        order.TotalAmount,
        paymentId = payment.Id,
        paymentProvider = payment.Provider
    });
});

// Listar pedidos da loja (Painel do lojista)
app.MapGet("/api/tenant/{tenantId:guid}/orders", async (
    Guid tenantId,
    OrderStatus? status,
    CommerceDbContext db,
    CancellationToken ct) =>
{
    var query = db.Orders.AsNoTracking()
        .Include(x => x.Items)
        .Where(x => x.TenantId == tenantId);

    if (status.HasValue)
        query = query.Where(x => x.OrderStatus == status.Value);

    var orders = await query.OrderByDescending(x => x.CreatedAt).ToListAsync(ct);
    return Results.Ok(orders);
}).RequireAuthorization();

// Atualizar status do pedido (Painel do lojista)
app.MapPatch("/api/tenant/{tenantId:guid}/orders/{orderId:guid}/status", async (
    Guid tenantId,
    Guid orderId,
    UpdateOrderStatusRequest req,
    CommerceDbContext db,
    CancellationToken ct) =>
{
    var order = await db.Orders.FirstOrDefaultAsync(x => x.Id == orderId && x.TenantId == tenantId, ct);
    if (order is null)
        return Results.Json(new { code = "ORDER_NOT_FOUND", message = "Pedido não encontrado nesta loja." }, statusCode: 404);

    order.OrderStatus = req.Status;
    if (!string.IsNullOrWhiteSpace(req.TrackingCode))
        order.TrackingCode = req.TrackingCode.Trim();
    order.UpdatedAt = DateTimeOffset.UtcNow;

    await db.SaveChangesAsync(ct);
    return Results.Ok(new { order.Id, order.OrderNumber, order.OrderStatus, order.TrackingCode });
}).RequireAuthorization();

// Webhook idempotente do Mercado Pago
app.MapPost("/api/webhooks/mercadopago", async (WebhookPayloadRequest req, CommerceDbContext db, CancellationToken ct) =>
{
    var alreadyProcessed = await db.WebhookEvents.AsNoTracking()
        .AnyAsync(x => x.Provider == IntegrationProvider.MERCADO_PAGO && x.EventId == req.EventId, ct);

    if (alreadyProcessed)
        return Results.Ok(new { status = "ignored_duplicate" });

    var webhookEvent = new WebhookEvent
    {
        Provider = IntegrationProvider.MERCADO_PAGO,
        EventId = req.EventId,
        EventType = req.EventType,
        Payload = JsonDocument.Parse(req.Payload.GetRawText()),
        ProcessedAt = DateTimeOffset.UtcNow
    };

    db.WebhookEvents.Add(webhookEvent);
    await db.SaveChangesAsync(ct);

    return Results.Ok(new { status = "processed", eventId = webhookEvent.EventId });
});


app.MapGet("/api/integrations/{tenantId:guid}/status", (
    Guid tenantId,
    OAuthIntegrationService oauth) =>
{
    return Results.Ok(oauth.GetTenantStatus(tenantId));
}).RequireAuthorization();

app.MapGet("/api/integrations/{provider}/authorize", (
    string provider,
    Guid tenantId,
    string? returnUrl,
    OAuthIntegrationService oauth) =>
{
    var normalized = provider.ToLowerInvariant() switch
    {
        "mercadopago" => "MERCADO_PAGO",
        "melhorenvio" => "MELHOR_ENVIO",
        _ => null
    };
    if (normalized is null)
        return Results.BadRequest(new { code = "INVALID_PROVIDER", message = "Provedor inválido." });

    var url = oauth.BuildAuthorizeUrl(normalized, tenantId, returnUrl ?? "http://localhost:4200");
    return Results.Ok(new { authorizeUrl = url, provider = normalized });
}).RequireAuthorization();

app.MapGet("/api/integrations/{provider}/callback", async (
    string provider,
    string? code,
    string? state,
    OAuthIntegrationService oauth,
    CancellationToken ct) =>
{
    var normalized = provider.ToLowerInvariant() switch
    {
        "mercadopago" => "MERCADO_PAGO",
        "melhorenvio" => "MELHOR_ENVIO",
        _ => null
    };
    if (normalized is null || string.IsNullOrWhiteSpace(code) || string.IsNullOrWhiteSpace(state))
        return Results.Redirect("http://localhost:4200/?integration_error=invalid_callback");

    var result = await oauth.HandleCallbackAsync(normalized, code, state, ct);
    var separator = result.ReturnUrl.Contains('?') ? "&" : "?";
    if (result.Ok)
        return Results.Redirect($"{result.ReturnUrl}{separator}connected={provider.ToLowerInvariant()}");

    return Results.Redirect($"{result.ReturnUrl}{separator}integration_error={Uri.EscapeDataString(result.Error ?? "error")}");
});

app.MapDelete("/api/integrations/{tenantId:guid}/{provider}", (
    Guid tenantId,
    string provider,
    OAuthIntegrationService oauth) =>
{
    var normalized = provider.ToLowerInvariant() switch
    {
        "mercadopago" => "MERCADO_PAGO",
        "melhorenvio" => "MELHOR_ENVIO",
        _ => null
    };
    if (normalized is null)
        return Results.BadRequest(new { code = "INVALID_PROVIDER", message = "Provedor inválido." });

    oauth.Disconnect(tenantId, normalized);
    return Results.Ok(new { provider = normalized, connected = false });
}).RequireAuthorization();


app.MapPost("/api/shipping/quote", (ShippingQuoteRequest req) =>
{
    var cleanCep = new string((req.DestinationCep ?? "").Where(char.IsDigit).ToArray());
    if (cleanCep.Length != 8)
        return Results.BadRequest(new { message = "Informe um CEP válido com 8 dígitos." });

    var basePrice = Math.Max(15.90m, Math.Round((req.ItemsCount <= 0 ? 1 : req.ItemsCount) * 4.50m + 14.90m, 2));
    var options = new[]
    {
        new { id = "pac", service = "PAC (Melhor Envio)", price = basePrice, deliveryDays = 6 },
        new { id = "sedex", service = "SEDEX (Melhor Envio)", price = Math.Round(basePrice * 1.65m, 2), deliveryDays = 2 }
    };

    return Results.Ok(new { destinationCep = cleanCep, options });
});

app.Run();

record ShippingQuoteRequest(string DestinationCep, int ItemsCount);
