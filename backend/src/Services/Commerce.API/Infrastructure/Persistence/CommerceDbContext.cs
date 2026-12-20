using Commerce.API.Domain;
using Microsoft.EntityFrameworkCore;

namespace Commerce.API.Infrastructure.Persistence;

public sealed class CommerceDbContext(DbContextOptions<CommerceDbContext> options) : DbContext(options)
{
    public DbSet<Order> Orders => Set<Order>();
    public DbSet<OrderItem> OrderItems => Set<OrderItem>();
    public DbSet<Payment> Payments => Set<Payment>();
    public DbSet<WebhookEvent> WebhookEvents => Set<WebhookEvent>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.HasPostgresEnum<FulfillmentType>("fulfillment_type");
        modelBuilder.HasPostgresEnum<PaymentMethod>("payment_method");
        modelBuilder.HasPostgresEnum<OrderStatus>("order_status");
        modelBuilder.HasPostgresEnum<PaymentProvider>("payment_provider");
        modelBuilder.HasPostgresEnum<PaymentStatus>("payment_status");
        modelBuilder.HasPostgresEnum<IntegrationProvider>("integration_provider");

        modelBuilder.Entity<Order>(e =>
        {
            e.ToTable("orders");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.TenantId).HasColumnName("tenant_id");
            e.Property(x => x.OrderNumber).HasColumnName("order_number").HasMaxLength(32);
            e.Property(x => x.CustomerUserId).HasColumnName("customer_user_id");
            e.Property(x => x.CustomerName).HasColumnName("customer_name").HasMaxLength(150);
            e.Property(x => x.CustomerEmail).HasColumnName("customer_email").HasMaxLength(255);
            e.Property(x => x.CustomerPhone).HasColumnName("customer_phone").HasMaxLength(20);
            e.Property(x => x.FulfillmentType).HasColumnName("fulfillment_type");
            e.Property(x => x.PaymentMethod).HasColumnName("payment_method");
            e.Property(x => x.OrderStatus).HasColumnName("order_status");
            e.Property(x => x.SubtotalAmount).HasColumnName("subtotal_amount");
            e.Property(x => x.DiscountAmount).HasColumnName("discount_amount");
            e.Property(x => x.ShippingCost).HasColumnName("shipping_cost");
            e.Property(x => x.TotalAmount).HasColumnName("total_amount");
            e.Property(x => x.ShippingAddress).HasColumnName("shipping_address").HasColumnType("jsonb");
            e.Property(x => x.MelhorEnvioOrderId).HasColumnName("melhor_envio_order_id").HasMaxLength(120);
            e.Property(x => x.TrackingCode).HasColumnName("tracking_code").HasMaxLength(100);
            e.Property(x => x.ScheduledAt).HasColumnName("scheduled_at");
            e.Property(x => x.Notes).HasColumnName("notes");
            e.Property(x => x.CreatedAt).HasColumnName("created_at");
            e.Property(x => x.UpdatedAt).HasColumnName("updated_at");

            e.HasMany(x => x.Items).WithOne().HasForeignKey(x => x.OrderId);
        });

        modelBuilder.Entity<OrderItem>(e =>
        {
            e.ToTable("order_items");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.OrderId).HasColumnName("order_id");
            e.Property(x => x.ProductId).HasColumnName("product_id");
            e.Property(x => x.VariantId).HasColumnName("variant_id");
            e.Property(x => x.ProductNameSnapshot).HasColumnName("product_name_snapshot").HasMaxLength(160);
            e.Property(x => x.VariantAttributesSnapshot).HasColumnName("variant_attributes_snapshot").HasColumnType("jsonb");
            e.Property(x => x.UnitPrice).HasColumnName("unit_price");
            e.Property(x => x.DiscountApplied).HasColumnName("discount_applied");
            e.Property(x => x.Quantity).HasColumnName("quantity");
            e.Property(x => x.TotalPrice).HasColumnName("total_price");
            e.Property(x => x.DigitalAccessEmail).HasColumnName("digital_access_email").HasMaxLength(255);
            e.Property(x => x.DigitalLinkSentAt).HasColumnName("digital_link_sent_at");
            e.Property(x => x.CreatedAt).HasColumnName("created_at");
        });

        modelBuilder.Entity<Payment>(e =>
        {
            e.ToTable("payments");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.TenantId).HasColumnName("tenant_id");
            e.Property(x => x.OrderId).HasColumnName("order_id");
            e.Property(x => x.Provider).HasColumnName("provider");
            e.Property(x => x.ExternalPaymentId).HasColumnName("external_payment_id").HasMaxLength(120);
            e.Property(x => x.IdempotencyKey).HasColumnName("idempotency_key").HasMaxLength(120);
            e.Property(x => x.Status).HasColumnName("status");
            e.Property(x => x.Amount).HasColumnName("amount");
            e.Property(x => x.PaidAt).HasColumnName("paid_at");
            e.Property(x => x.CreatedAt).HasColumnName("created_at");
            e.Property(x => x.UpdatedAt).HasColumnName("updated_at");
        });

        modelBuilder.Entity<WebhookEvent>(e =>
        {
            e.ToTable("webhook_events");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.Provider).HasColumnName("provider");
            e.Property(x => x.EventId).HasColumnName("event_id").HasMaxLength(180);
            e.Property(x => x.EventType).HasColumnName("event_type").HasMaxLength(100);
            e.Property(x => x.Payload).HasColumnName("payload").HasColumnType("jsonb");
            e.Property(x => x.ProcessedAt).HasColumnName("processed_at");
            e.Property(x => x.ErrorMessage).HasColumnName("error_message");
            e.Property(x => x.CreatedAt).HasColumnName("created_at");
        });
    }
}
