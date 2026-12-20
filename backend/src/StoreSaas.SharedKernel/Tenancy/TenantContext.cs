namespace StoreSaas.SharedKernel.Tenancy;

public interface ITenantContext
{
    Guid? TenantId { get; }
    string? Slug { get; }
    bool IsResolved { get; }
    void SetTenant(Guid tenantId, string slug);
}

public sealed class TenantContext : ITenantContext
{
    public Guid? TenantId { get; private set; }
    public string? Slug { get; private set; }
    public bool IsResolved => TenantId.HasValue;

    public void SetTenant(Guid tenantId, string slug)
    {
        TenantId = tenantId;
        Slug = slug;
    }
}
