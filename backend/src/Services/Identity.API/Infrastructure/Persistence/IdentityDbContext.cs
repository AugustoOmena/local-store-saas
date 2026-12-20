using Identity.API.Domain;
using Microsoft.EntityFrameworkCore;

namespace Identity.API.Infrastructure.Persistence;

public sealed class IdentityDbContext(DbContextOptions<IdentityDbContext> options) : DbContext(options)
{
    public DbSet<User> Users => Set<User>();
    public DbSet<Tenant> Tenants => Set<Tenant>();
    public DbSet<TenantMember> TenantMembers => Set<TenantMember>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.HasPostgresEnum<TenantMemberRole>("tenant_member_role");
        modelBuilder.HasPostgresEnum<CustomDomainStatus>("custom_domain_status");

        modelBuilder.Entity<User>(e =>
        {
            e.ToTable("users");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.AuthUserId).HasColumnName("auth_user_id");
            e.Property(x => x.Email).HasColumnName("email").HasMaxLength(255);
            e.Property(x => x.FullName).HasColumnName("full_name").HasMaxLength(150);
            e.Property(x => x.AvatarUrl).HasColumnName("avatar_url");
            e.Property(x => x.Phone).HasColumnName("phone").HasMaxLength(20);
            e.Property(x => x.CreatedAt).HasColumnName("created_at");
            e.Property(x => x.UpdatedAt).HasColumnName("updated_at");
        });

        modelBuilder.Entity<Tenant>(e =>
        {
            e.ToTable("tenants");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.Name).HasColumnName("name").HasMaxLength(120);
            e.Property(x => x.Slug).HasColumnName("slug").HasMaxLength(63);
            e.Property(x => x.CustomDomain).HasColumnName("custom_domain").HasMaxLength(255);
            e.Property(x => x.CustomDomainStatus).HasColumnName("custom_domain_status");
            e.Property(x => x.LogoUrl).HasColumnName("logo_url");
            e.Property(x => x.PrimaryColor).HasColumnName("primary_color").HasMaxLength(7);
            e.Property(x => x.SecondaryColor).HasColumnName("secondary_color").HasMaxLength(7);
            e.Property(x => x.ThemePreset).HasColumnName("theme_preset").HasMaxLength(50);
            e.Property(x => x.Description).HasColumnName("description");
            e.Property(x => x.Whatsapp).HasColumnName("whatsapp").HasMaxLength(20);
            e.Property(x => x.IsActive).HasColumnName("is_active");
            e.Property(x => x.AddressLine).HasColumnName("address_line").HasMaxLength(255);
            e.Property(x => x.Neighborhood).HasColumnName("neighborhood").HasMaxLength(100);
            e.Property(x => x.City).HasColumnName("city").HasMaxLength(100);
            e.Property(x => x.State).HasColumnName("state").HasMaxLength(2);
            e.Property(x => x.ZipCode).HasColumnName("zip_code").HasMaxLength(12);
            e.Property(x => x.Latitude).HasColumnName("latitude");
            e.Property(x => x.Longitude).HasColumnName("longitude");
            e.Property(x => x.GooglePlaceId).HasColumnName("google_place_id").HasMaxLength(255);
            e.Property(x => x.CreatedAt).HasColumnName("created_at");
            e.Property(x => x.UpdatedAt).HasColumnName("updated_at");
        });

        modelBuilder.Entity<TenantMember>(e =>
        {
            e.ToTable("tenant_members");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.TenantId).HasColumnName("tenant_id");
            e.Property(x => x.UserId).HasColumnName("user_id");
            e.Property(x => x.Role).HasColumnName("role");
            e.Property(x => x.CreatedAt).HasColumnName("created_at");
            e.Property(x => x.UpdatedAt).HasColumnName("updated_at");
        });
    }
}
