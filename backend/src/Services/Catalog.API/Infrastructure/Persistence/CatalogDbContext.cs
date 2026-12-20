using Catalog.API.Domain;
using Microsoft.EntityFrameworkCore;

namespace Catalog.API.Infrastructure.Persistence;

public sealed class CatalogDbContext(DbContextOptions<CatalogDbContext> options) : DbContext(options)
{
    public DbSet<Category> Categories => Set<Category>();
    public DbSet<Product> Products => Set<Product>();
    public DbSet<ProductVariant> ProductVariants => Set<ProductVariant>();
    public DbSet<ProductImage> ProductImages => Set<ProductImage>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.HasPostgresEnum<ProductType>("product_type");

        modelBuilder.Entity<Category>(e =>
        {
            e.ToTable("categories");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.TenantId).HasColumnName("tenant_id");
            e.Property(x => x.ParentId).HasColumnName("parent_id");
            e.Property(x => x.Name).HasColumnName("name").HasMaxLength(100);
            e.Property(x => x.Slug).HasColumnName("slug").HasMaxLength(120);
            e.Property(x => x.DisplayOrder).HasColumnName("display_order");
            e.Property(x => x.IsActive).HasColumnName("is_active");
            e.Property(x => x.CreatedAt).HasColumnName("created_at");
            e.Property(x => x.UpdatedAt).HasColumnName("updated_at");
        });

        modelBuilder.Entity<Product>(e =>
        {
            e.ToTable("products");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.TenantId).HasColumnName("tenant_id");
            e.Property(x => x.CategoryId).HasColumnName("category_id");
            e.Property(x => x.Name).HasColumnName("name").HasMaxLength(160);
            e.Property(x => x.Slug).HasColumnName("slug").HasMaxLength(180);
            e.Property(x => x.Description).HasColumnName("description");
            e.Property(x => x.ProductType).HasColumnName("product_type");
            e.Property(x => x.IsActive).HasColumnName("is_active");
            e.Property(x => x.ServiceDurationMinutes).HasColumnName("service_duration_minutes");
            e.Property(x => x.DigitalAccessUrl).HasColumnName("digital_access_url");
            e.Property(x => x.CreatedAt).HasColumnName("created_at");
            e.Property(x => x.UpdatedAt).HasColumnName("updated_at");

            e.HasMany(x => x.Variants).WithOne().HasForeignKey(x => x.ProductId);
            e.HasMany(x => x.Images).WithOne().HasForeignKey(x => x.ProductId);
        });

        modelBuilder.Entity<ProductVariant>(e =>
        {
            e.ToTable("product_variants");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.TenantId).HasColumnName("tenant_id");
            e.Property(x => x.ProductId).HasColumnName("product_id");
            e.Property(x => x.Sku).HasColumnName("sku").HasMaxLength(80);
            e.Property(x => x.Price).HasColumnName("price");
            e.Property(x => x.DiscountPrice).HasColumnName("discount_price");
            e.Property(x => x.StockQuantity).HasColumnName("stock_quantity");
            e.Property(x => x.Attributes).HasColumnName("attributes").HasColumnType("jsonb");
            e.Property(x => x.WeightGrams).HasColumnName("weight_grams");
            e.Property(x => x.HeightCm).HasColumnName("height_cm");
            e.Property(x => x.WidthCm).HasColumnName("width_cm");
            e.Property(x => x.LengthCm).HasColumnName("length_cm");
            e.Property(x => x.IsActive).HasColumnName("is_active");
            e.Property(x => x.CreatedAt).HasColumnName("created_at");
            e.Property(x => x.UpdatedAt).HasColumnName("updated_at");
        });

        modelBuilder.Entity<ProductImage>(e =>
        {
            e.ToTable("product_images");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.TenantId).HasColumnName("tenant_id");
            e.Property(x => x.ProductId).HasColumnName("product_id");
            e.Property(x => x.VariantId).HasColumnName("variant_id");
            e.Property(x => x.ImageUrl).HasColumnName("image_url");
            e.Property(x => x.DisplayOrder).HasColumnName("display_order");
            e.Property(x => x.IsPrimary).HasColumnName("is_primary");
            e.Property(x => x.CreatedAt).HasColumnName("created_at");
        });
    }
}
