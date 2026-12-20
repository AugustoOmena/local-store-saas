namespace Identity.API.Contracts;

public sealed record CreateTenantRequest(
    string Name,
    string Slug,
    string? LogoUrl,
    string? PrimaryColor,
    string? SecondaryColor,
    string? ThemePreset,
    string? Description,
    string? Whatsapp,
    string? AddressLine,
    string? Neighborhood,
    string? City,
    string? State,
    string? ZipCode,
    decimal? Latitude,
    decimal? Longitude,
    string? GooglePlaceId
);
