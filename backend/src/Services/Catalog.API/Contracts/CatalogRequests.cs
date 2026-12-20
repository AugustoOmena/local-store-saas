using System.Text.Json;
using Catalog.API.Domain;

namespace Catalog.API.Contracts;

public sealed record CreateCategoryRequest(
    Guid TenantId,
    Guid? ParentId,
    string Name,
    string Slug,
    int DisplayOrder = 0
);

public sealed record CreateProductRequest(
    Guid TenantId,
    Guid? CategoryId,
    string Name,
    string Slug,
    string? Description,
    ProductType ProductType,
    int? ServiceDurationMinutes,
    string? DigitalAccessUrl
);

public sealed record CreateVariantRequest(
    Guid TenantId,
    string? Sku,
    decimal Price,
    decimal? DiscountPrice,
    int? StockQuantity,
    JsonElement? Attributes,
    int? WeightGrams,
    decimal? HeightCm,
    decimal? WidthCm,
    decimal? LengthCm
);

public sealed record AddProductImageRequest(
    Guid TenantId,
    Guid? VariantId,
    string ImageUrl,
    int DisplayOrder = 0,
    bool IsPrimary = false
);
