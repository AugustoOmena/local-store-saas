using System.Text.Json;

namespace Commerce.API.Domain;

public enum FulfillmentType { LOCAL_PICKUP, LOCAL_DELIVERY, CARRIER_MELHOR_ENVIO, SERVICE_APPOINTMENT, DIGITAL_ACCESS }
public enum PaymentMethod { PIX, CREDIT_CARD, DEBIT_CARD, PAY_ON_SITE }
public enum OrderStatus { PENDING, AWAITING_PAYMENT, PAID, PREPARING, READY_FOR_PICKUP, SHIPPED, DELIVERED, COMPLETED, CANCELLED }
public enum PaymentProvider { MERCADO_PAGO, MANUAL_LOCAL }
public enum PaymentStatus { PENDING, APPROVED, IN_PROCESS, REJECTED, REFUNDED, CANCELLED }
public enum IntegrationProvider { MERCADO_PAGO, MELHOR_ENVIO }

public sealed class Order
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid TenantId { get; set; }
    public string OrderNumber { get; set; } = string.Empty;
    public Guid? CustomerUserId { get; set; }
    public string CustomerName { get; set; } = string.Empty;
    public string CustomerEmail { get; set; } = string.Empty;
    public string? CustomerPhone { get; set; }
    public FulfillmentType FulfillmentType { get; set; }
    public PaymentMethod PaymentMethod { get; set; }
    public OrderStatus OrderStatus { get; set; } = OrderStatus.PENDING;
    public decimal SubtotalAmount { get; set; }
    public decimal DiscountAmount { get; set; }
    public decimal ShippingCost { get; set; }
    public decimal TotalAmount { get; set; }
    public JsonDocument? ShippingAddress { get; set; }
    public string? MelhorEnvioOrderId { get; set; }
    public string? TrackingCode { get; set; }
    public DateTimeOffset? ScheduledAt { get; set; }
    public string? Notes { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;

    public List<OrderItem> Items { get; set; } = [];
}

public sealed class OrderItem
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid OrderId { get; set; }
    public Guid? ProductId { get; set; }
    public Guid? VariantId { get; set; }
    public string ProductNameSnapshot { get; set; } = string.Empty;
    public JsonDocument VariantAttributesSnapshot { get; set; } = JsonDocument.Parse("{}");
    public decimal UnitPrice { get; set; }
    public decimal DiscountApplied { get; set; }
    public int Quantity { get; set; } = 1;
    public decimal TotalPrice { get; set; }
    public string? DigitalAccessEmail { get; set; }
    public DateTimeOffset? DigitalLinkSentAt { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public sealed class Payment
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid TenantId { get; set; }
    public Guid OrderId { get; set; }
    public PaymentProvider Provider { get; set; }
    public string? ExternalPaymentId { get; set; }
    public string IdempotencyKey { get; set; } = string.Empty;
    public PaymentStatus Status { get; set; } = PaymentStatus.PENDING;
    public decimal Amount { get; set; }
    public DateTimeOffset? PaidAt { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public sealed class WebhookEvent
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public IntegrationProvider Provider { get; set; }
    public string EventId { get; set; } = string.Empty;
    public string? EventType { get; set; }
    public JsonDocument Payload { get; set; } = JsonDocument.Parse("{}");
    public DateTimeOffset? ProcessedAt { get; set; }
    public string? ErrorMessage { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}
