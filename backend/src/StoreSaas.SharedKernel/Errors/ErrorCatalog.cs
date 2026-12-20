using StoreSaas.SharedKernel.Results;

namespace StoreSaas.SharedKernel.Errors;

public static class ErrorCatalog
{
    // Multi-Tenancy & Store
    public static readonly Error TenantNotFound = new(
        "TENANT_NOT_FOUND",
        "Loja não encontrada. Verifique se o endereço digitado está correto.",
        ErrorType.NotFound);

    public static readonly Error TenantInactive = new(
        "TENANT_INACTIVE",
        "Esta loja está temporariamente indisponível no momento.",
        ErrorType.Forbidden);

    public static readonly Error StoreNameAlreadyExists = new(
        "STORE_NAME_ALREADY_EXISTS",
        "Já existe uma loja cadastrada com esse nome. Escolha um nome diferente.",
        ErrorType.Conflict);

    public static readonly Error StoreSlugAlreadyExists = new(
        "STORE_SLUG_ALREADY_EXISTS",
        "Esse endereço de subdomínio já está em uso. Tente outra variação.",
        ErrorType.Conflict);

    public static readonly Error StoreSlugInvalid = new(
        "STORE_SLUG_INVALID",
        "O endereço da loja deve conter apenas letras minúsculas, números e hífens.",
        ErrorType.Validation);

    public static readonly Error CustomDomainAlreadyExists = new(
        "CUSTOM_DOMAIN_ALREADY_EXISTS",
        "Este domínio personalizado já está vinculado a outra loja.",
        ErrorType.Conflict);

    // Auth & RBAC
    public static readonly Error AuthRequired = new(
        "AUTH_REQUIRED",
        "Você precisa entrar na sua conta para continuar.",
        ErrorType.Unauthorized);

    public static readonly Error ForbiddenTenantAccess = new(
        "FORBIDDEN_TENANT_ACCESS",
        "Você não tem permissão para gerenciar os dados desta loja.",
        ErrorType.Forbidden);

    public static readonly Error ForbiddenRole = new(
        "FORBIDDEN_ROLE",
        "Apenas o proprietário da loja pode realizar esta ação.",
        ErrorType.Forbidden);

    // OAuth Integrations
    public static readonly Error PaymentOnlineNotAvailable = new(
        "PAYMENT_ONLINE_NOT_AVAILABLE",
        "Esta loja ainda não habilitou pagamento online. Escolha pagamento no local para concluir seu pedido.",
        ErrorType.UnprocessableEntity);

    public static readonly Error CarrierShippingNotAvailable = new(
        "CARRIER_SHIPPING_NOT_AVAILABLE",
        "Envio por transportadora indisponível nesta loja. Selecione retirada no local ou entrega no bairro.",
        ErrorType.UnprocessableEntity);

    public static readonly Error OAuthConnectionFailed = new(
        "OAUTH_CONNECTION_FAILED",
        "Não foi possível concluir a autorização com o provedor. Tente conectar novamente.",
        ErrorType.BadGateway);
}
