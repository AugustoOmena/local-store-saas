using System.Collections.Concurrent;
using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace Commerce.API.Infrastructure.Integrations;

public record TenantIntegrationRecord(
    Guid TenantId,
    string Provider,
    string AccessToken,
    string? RefreshToken,
    DateTimeOffset ConnectedAt,
    DateTimeOffset? ExpiresAt);

public class OAuthIntegrationService(
    IConfiguration configuration,
    IHttpClientFactory httpClientFactory)
{
    private static readonly ConcurrentDictionary<string, TenantIntegrationRecord> Store = new();

    public IReadOnlyCollection<object> GetTenantStatus(Guid tenantId)
    {
        var providers = new[] { "MERCADO_PAGO", "MELHOR_ENVIO" };
        return providers.Select(p =>
        {
            var key = $"{tenantId}:{p}";
            var exists = Store.TryGetValue(key, out var rec);
            return (object)new
            {
                provider = p,
                connected = exists,
                connectedAt = exists ? rec?.ConnectedAt : null,
                expiresAt = exists ? rec?.ExpiresAt : null
            };
        }).ToList();
    }

    public string BuildAuthorizeUrl(string provider, Guid tenantId, string returnUrl)
    {
        var state = CreateState(tenantId, provider, returnUrl);

        if (provider == "MERCADO_PAGO")
        {
            var clientId = configuration["MercadoPago:ClientId"] ?? "CONFIGURE_NO_APPSETTINGS";
            var redirectUri = configuration["MercadoPago:RedirectUri"]
                ?? "http://localhost:5003/api/integrations/mercadopago/callback";

            return $"https://auth.mercadopago.com.br/authorization?client_id={Uri.EscapeDataString(clientId)}&response_type=code&platform_id=mp&state={Uri.EscapeDataString(state)}&redirect_uri={Uri.EscapeDataString(redirectUri)}";
        }

        if (provider == "MELHOR_ENVIO")
        {
            var clientId = configuration["MelhorEnvio:ClientId"] ?? "CONFIGURE_NO_APPSETTINGS";
            var redirectUri = configuration["MelhorEnvio:RedirectUri"]
                ?? "http://localhost:5003/api/integrations/melhorenvio/callback";
            var isSandbox = configuration.GetValue("MelhorEnvio:Sandbox", true);
            var baseHost = isSandbox ? "https://sandbox.melhorenvio.com.br" : "https://melhorenvio.com.br";
            var scope = "cart-read cart-write companies-read shipping-calculate shipping-cancel shipping-checkout shipping-generate shipping-preview shipping-print shipping-share shipping-tracking";

            return $"{baseHost}/oauth/authorize?client_id={Uri.EscapeDataString(clientId)}&redirect_uri={Uri.EscapeDataString(redirectUri)}&response_type=code&state={Uri.EscapeDataString(state)}&scope={Uri.EscapeDataString(scope)}";
        }

        throw new ArgumentException($"Provedor não suportado: {provider}");
    }

    public async Task<(bool Ok, string ReturnUrl, string? Error)> HandleCallbackAsync(
        string provider,
        string code,
        string state,
        CancellationToken ct)
    {
        if (!TryValidateState(state, provider, out var tenantId, out var returnUrl))
            return (false, "http://localhost:4200", "Estado OAuth inválido ou expirado.");

        var client = httpClientFactory.CreateClient();
        string tokenUrl;
        Dictionary<string, string> form;

        if (provider == "MERCADO_PAGO")
        {
            tokenUrl = "https://api.mercadopago.com/oauth/token";
            form = new Dictionary<string, string>
            {
                ["grant_type"] = "authorization_code",
                ["client_id"] = configuration["MercadoPago:ClientId"] ?? "",
                ["client_secret"] = configuration["MercadoPago:ClientSecret"] ?? "",
                ["code"] = code,
                ["redirect_uri"] = configuration["MercadoPago:RedirectUri"]
                    ?? "http://localhost:5003/api/integrations/mercadopago/callback"
            };
        }
        else
        {
            var isSandbox = configuration.GetValue("MelhorEnvio:Sandbox", true);
            var baseHost = isSandbox ? "https://sandbox.melhorenvio.com.br" : "https://melhorenvio.com.br";
            tokenUrl = $"{baseHost}/oauth/token";
            form = new Dictionary<string, string>
            {
                ["grant_type"] = "authorization_code",
                ["client_id"] = configuration["MelhorEnvio:ClientId"] ?? "",
                ["client_secret"] = configuration["MelhorEnvio:ClientSecret"] ?? "",
                ["code"] = code,
                ["redirect_uri"] = configuration["MelhorEnvio:RedirectUri"]
                    ?? "http://localhost:5003/api/integrations/melhorenvio/callback"
            };
            client.DefaultRequestHeaders.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));
            client.DefaultRequestHeaders.UserAgent.ParseAdd("LocalStoreSaaS/1.0");
        }

        using var response = await client.PostAsync(tokenUrl, new FormUrlEncodedContent(form), ct);
        if (!response.IsSuccessStatusCode)
        {
            var errBody = await response.Content.ReadAsStringAsync(ct);
            return (false, returnUrl, $"Falha ao trocar código OAuth ({(int)response.StatusCode}): {errBody}");
        }

        var json = await response.Content.ReadAsStringAsync(ct);
        using var doc = JsonDocument.Parse(json);
        var root = doc.RootElement;

        var accessToken = root.GetProperty("access_token").GetString() ?? string.Empty;
        var refreshToken = root.TryGetProperty("refresh_token", out var rt) ? rt.GetString() : null;
        DateTimeOffset? expiresAt = root.TryGetProperty("expires_in", out var exp) && exp.TryGetInt64(out var seconds)
            ? DateTimeOffset.UtcNow.AddSeconds(seconds)
            : null;

        var key = $"{tenantId}:{provider}";
        Store[key] = new TenantIntegrationRecord(
            tenantId,
            provider,
            accessToken,
            refreshToken,
            DateTimeOffset.UtcNow,
            expiresAt);

        return (true, returnUrl, null);
    }

    public bool Disconnect(Guid tenantId, string provider)
    {
        return Store.TryRemove($"{tenantId}:{provider}", out _);
    }

    private string CreateState(Guid tenantId, string provider, string returnUrl)
    {
        var payload = $"{tenantId}|{provider}|{returnUrl}|{DateTimeOffset.UtcNow.ToUnixTimeSeconds()}";
        var payloadB64 = Convert.ToBase64String(Encoding.UTF8.GetBytes(payload)).Replace("+", "-").Replace("/", "_").TrimEnd('=');
        var sig = ComputeHmac(payloadB64);
        return $"{payloadB64}.{sig}";
    }

    private bool TryValidateState(string state, string expectedProvider, out Guid tenantId, out string returnUrl)
    {
        tenantId = Guid.Empty;
        returnUrl = "http://localhost:4200";

        var parts = state.Split('.');
        if (parts.Length != 2) return false;

        var expectedSig = ComputeHmac(parts[0]);
        if (!CryptographicOperations.FixedTimeEquals(
                Encoding.UTF8.GetBytes(expectedSig),
                Encoding.UTF8.GetBytes(parts[1])))
            return false;

        var padded = parts[0].Replace("-", "+").Replace("_", "/");
        padded = padded.PadRight(padded.Length + (4 - padded.Length % 4) % 4, '=');
        var raw = Encoding.UTF8.GetString(Convert.FromBase64String(padded));
        var fields = raw.Split('|');
        if (fields.Length != 4) return false;
        if (!Guid.TryParse(fields[0], out tenantId)) return false;
        if (fields[1] != expectedProvider) return false;

        returnUrl = fields[2];
        return true;
    }

    private string ComputeHmac(string data)
    {
        var secret = configuration["OAuth:StateSecret"] ?? "dev-only-state-secret-change-in-production";
        using var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(secret));
        var hash = hmac.ComputeHash(Encoding.UTF8.GetBytes(data));
        return Convert.ToBase64String(hash).Replace("+", "-").Replace("/", "_").TrimEnd('=');
    }
}
