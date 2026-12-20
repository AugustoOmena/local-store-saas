using System.Text.Json;
using Commerce.API.Domain;

namespace Commerce.API.Contracts;

public sealed record CreateOrderItemRequest(
    Guid? ProductId,
    Guid? VariantId,
    string ProductNameSnapshot,
    JsonElement? VariantAttributesSnapshot,
    decimal UnitPrice,
    decimal DiscountApplied,
    int Quantity,
    string? DigitalAccessEmail
);

public sealed record CreateOrderRequest(
    Guid TenantId,
    Guid? CustomerUserId,
    string CustomerName,
    string CustomerEmail,
    string? CustomerPhone,
    FulfillmentType FulfillmentType,
    PaymentMethod PaymentMethod,
    decimal ShippingCost,
    JsonElement? ShippingAddress,
    DateTimeOffset? ScheduledAt,
    string? Notes,
    List<CreateOrderItemRequest> Items
);

public sealed record UpdateOrderStatusRequest(OrderStatus Status, string? TrackingCode = null);

public sealed record WebhookPayloadRequest(string EventId, string? EventType, JsonElement Payload);
