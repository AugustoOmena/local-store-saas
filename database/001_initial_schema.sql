CREATE TYPE "tenant_member_role" AS ENUM (
  'OWNER',
  'MANAGER',
  'CUSTOMER'
);

CREATE TYPE "custom_domain_status" AS ENUM (
  'NONE',
  'PENDING_VERIFICATION',
  'ACTIVE',
  'FAILED'
);

CREATE TYPE "integration_provider" AS ENUM (
  'MERCADO_PAGO',
  'MELHOR_ENVIO'
);

CREATE TYPE "product_type" AS ENUM (
  'PHYSICAL',
  'SERVICE',
  'DIGITAL'
);

CREATE TYPE "fulfillment_type" AS ENUM (
  'LOCAL_PICKUP',
  'LOCAL_DELIVERY',
  'CARRIER_MELHOR_ENVIO',
  'SERVICE_APPOINTMENT',
  'DIGITAL_ACCESS'
);

CREATE TYPE "payment_method" AS ENUM (
  'PIX',
  'CREDIT_CARD',
  'DEBIT_CARD',
  'PAY_ON_SITE'
);

CREATE TYPE "order_status" AS ENUM (
  'PENDING',
  'AWAITING_PAYMENT',
  'PAID',
  'PREPARING',
  'READY_FOR_PICKUP',
  'SHIPPED',
  'DELIVERED',
  'COMPLETED',
  'CANCELLED'
);

CREATE TYPE "payment_provider" AS ENUM (
  'MERCADO_PAGO',
  'MANUAL_LOCAL'
);

CREATE TYPE "payment_status" AS ENUM (
  'PENDING',
  'APPROVED',
  'IN_PROCESS',
  'REJECTED',
  'REFUNDED',
  'CANCELLED'
);

CREATE TABLE "users" (
  "id" uuid PRIMARY KEY DEFAULT (gen_random_uuid()),
  "auth_user_id" uuid UNIQUE NOT NULL,
  "email" varchar(255) UNIQUE NOT NULL,
  "full_name" varchar(150) NOT NULL,
  "avatar_url" text,
  "phone" varchar(20),
  "created_at" timestamptz NOT NULL DEFAULT (now()),
  "updated_at" timestamptz NOT NULL DEFAULT (now())
);

CREATE TABLE "tenants" (
  "id" uuid PRIMARY KEY DEFAULT (gen_random_uuid()),
  "name" varchar(120) UNIQUE NOT NULL,
  "slug" varchar(63) UNIQUE NOT NULL,
  "custom_domain" varchar(255) UNIQUE,
  "custom_domain_status" custom_domain_status NOT NULL DEFAULT 'NONE',
  "custom_domain_verified_at" timestamptz,
  "logo_url" text,
  "primary_color" varchar(7) NOT NULL DEFAULT '#0F172A',
  "secondary_color" varchar(7) NOT NULL DEFAULT '#3B82F6',
  "theme_preset" varchar(50) NOT NULL DEFAULT 'DEFAULT',
  "description" text,
  "whatsapp" varchar(20),
  "is_active" boolean NOT NULL DEFAULT true,
  "address_line" varchar(255),
  "neighborhood" varchar(100),
  "city" varchar(100),
  "state" varchar(2),
  "zip_code" varchar(12),
  "latitude" decimal(10,7),
  "longitude" decimal(10,7),
  "google_place_id" varchar(255),
  "created_at" timestamptz NOT NULL DEFAULT (now()),
  "updated_at" timestamptz NOT NULL DEFAULT (now())
);

CREATE TABLE "tenant_members" (
  "id" uuid PRIMARY KEY DEFAULT (gen_random_uuid()),
  "tenant_id" uuid NOT NULL,
  "user_id" uuid NOT NULL,
  "role" tenant_member_role NOT NULL DEFAULT 'CUSTOMER',
  "created_at" timestamptz NOT NULL DEFAULT (now()),
  "updated_at" timestamptz NOT NULL DEFAULT (now())
);

CREATE TABLE "tenant_integrations" (
  "id" uuid PRIMARY KEY DEFAULT (gen_random_uuid()),
  "tenant_id" uuid NOT NULL,
  "provider" integration_provider NOT NULL,
  "is_connected" boolean NOT NULL DEFAULT false,
  "external_account_id" varchar(120),
  "access_token_encrypted" text,
  "refresh_token_encrypted" text,
  "expires_at" timestamptz,
  "scopes" text,
  "connected_at" timestamptz,
  "created_at" timestamptz NOT NULL DEFAULT (now()),
  "updated_at" timestamptz NOT NULL DEFAULT (now())
);

CREATE TABLE "categories" (
  "id" uuid PRIMARY KEY DEFAULT (gen_random_uuid()),
  "tenant_id" uuid NOT NULL,
  "parent_id" uuid,
  "name" varchar(100) NOT NULL,
  "slug" varchar(120) NOT NULL,
  "display_order" int NOT NULL DEFAULT 0,
  "is_active" boolean NOT NULL DEFAULT true,
  "created_at" timestamptz NOT NULL DEFAULT (now()),
  "updated_at" timestamptz NOT NULL DEFAULT (now())
);

CREATE TABLE "products" (
  "id" uuid PRIMARY KEY DEFAULT (gen_random_uuid()),
  "tenant_id" uuid NOT NULL,
  "category_id" uuid,
  "name" varchar(160) NOT NULL,
  "slug" varchar(180) NOT NULL,
  "description" text,
  "product_type" product_type NOT NULL DEFAULT 'PHYSICAL',
  "is_active" boolean NOT NULL DEFAULT true,
  "service_duration_minutes" int,
  "digital_access_url" text,
  "created_at" timestamptz NOT NULL DEFAULT (now()),
  "updated_at" timestamptz NOT NULL DEFAULT (now())
);

CREATE TABLE "product_variants" (
  "id" uuid PRIMARY KEY DEFAULT (gen_random_uuid()),
  "tenant_id" uuid NOT NULL,
  "product_id" uuid NOT NULL,
  "sku" varchar(80),
  "price" decimal(12,2) NOT NULL,
  "discount_price" decimal(12,2),
  "stock_quantity" int,
  "attributes" jsonb NOT NULL DEFAULT ('{}'::jsonb),
  "weight_grams" int,
  "height_cm" decimal(6,2),
  "width_cm" decimal(6,2),
  "length_cm" decimal(6,2),
  "is_active" boolean NOT NULL DEFAULT true,
  "created_at" timestamptz NOT NULL DEFAULT (now()),
  "updated_at" timestamptz NOT NULL DEFAULT (now())
);

CREATE TABLE "product_images" (
  "id" uuid PRIMARY KEY DEFAULT (gen_random_uuid()),
  "tenant_id" uuid NOT NULL,
  "product_id" uuid NOT NULL,
  "variant_id" uuid,
  "image_url" text NOT NULL,
  "display_order" int NOT NULL DEFAULT 0,
  "is_primary" boolean NOT NULL DEFAULT false,
  "created_at" timestamptz NOT NULL DEFAULT (now())
);

CREATE TABLE "orders" (
  "id" uuid PRIMARY KEY DEFAULT (gen_random_uuid()),
  "tenant_id" uuid NOT NULL,
  "order_number" varchar(32) NOT NULL,
  "customer_user_id" uuid,
  "customer_name" varchar(150) NOT NULL,
  "customer_email" varchar(255) NOT NULL,
  "customer_phone" varchar(20),
  "fulfillment_type" fulfillment_type NOT NULL,
  "payment_method" payment_method NOT NULL,
  "order_status" order_status NOT NULL DEFAULT 'PENDING',
  "subtotal_amount" decimal(12,2) NOT NULL,
  "discount_amount" decimal(12,2) NOT NULL DEFAULT 0,
  "shipping_cost" decimal(12,2) NOT NULL DEFAULT 0,
  "total_amount" decimal(12,2) NOT NULL,
  "shipping_address" jsonb,
  "melhor_envio_order_id" varchar(120),
  "tracking_code" varchar(100),
  "scheduled_at" timestamptz,
  "notes" text,
  "created_at" timestamptz NOT NULL DEFAULT (now()),
  "updated_at" timestamptz NOT NULL DEFAULT (now())
);

CREATE TABLE "order_items" (
  "id" uuid PRIMARY KEY DEFAULT (gen_random_uuid()),
  "order_id" uuid NOT NULL,
  "product_id" uuid,
  "variant_id" uuid,
  "product_name_snapshot" varchar(160) NOT NULL,
  "variant_attributes_snapshot" jsonb NOT NULL DEFAULT ('{}'::jsonb),
  "unit_price" decimal(12,2) NOT NULL,
  "discount_applied" decimal(12,2) NOT NULL DEFAULT 0,
  "quantity" int NOT NULL DEFAULT 1,
  "total_price" decimal(12,2) NOT NULL,
  "digital_access_email" varchar(255),
  "digital_link_sent_at" timestamptz,
  "created_at" timestamptz NOT NULL DEFAULT (now())
);

CREATE TABLE "payments" (
  "id" uuid PRIMARY KEY DEFAULT (gen_random_uuid()),
  "tenant_id" uuid NOT NULL,
  "order_id" uuid NOT NULL,
  "provider" payment_provider NOT NULL,
  "external_payment_id" varchar(120),
  "idempotency_key" varchar(120) UNIQUE NOT NULL,
  "status" payment_status NOT NULL DEFAULT 'PENDING',
  "amount" decimal(12,2) NOT NULL,
  "paid_at" timestamptz,
  "created_at" timestamptz NOT NULL DEFAULT (now()),
  "updated_at" timestamptz NOT NULL DEFAULT (now())
);

CREATE TABLE "webhook_events" (
  "id" uuid PRIMARY KEY DEFAULT (gen_random_uuid()),
  "provider" integration_provider NOT NULL,
  "event_id" varchar(180) NOT NULL,
  "event_type" varchar(100),
  "payload" jsonb NOT NULL,
  "processed_at" timestamptz,
  "error_message" text,
  "created_at" timestamptz NOT NULL DEFAULT (now())
);

CREATE UNIQUE INDEX ON "users" ("auth_user_id");

CREATE UNIQUE INDEX ON "users" ("email");

CREATE UNIQUE INDEX ON "tenants" ("slug");

CREATE UNIQUE INDEX ON "tenants" ("custom_domain");

CREATE INDEX ON "tenants" ("is_active");

CREATE UNIQUE INDEX ON "tenant_members" ("tenant_id", "user_id");

CREATE INDEX ON "tenant_members" ("user_id", "role");

CREATE UNIQUE INDEX ON "tenant_integrations" ("tenant_id", "provider");

CREATE UNIQUE INDEX ON "categories" ("tenant_id", "slug");

CREATE INDEX ON "categories" ("tenant_id", "is_active", "display_order");

CREATE UNIQUE INDEX ON "products" ("tenant_id", "slug");

CREATE INDEX ON "products" ("tenant_id", "product_type", "is_active");

CREATE UNIQUE INDEX ON "product_variants" ("tenant_id", "sku");

CREATE INDEX ON "product_variants" ("product_id");

CREATE INDEX ON "product_variants" ("product_id", "is_active");

CREATE INDEX ON "product_images" ("product_id", "display_order");

CREATE INDEX ON "product_images" ("variant_id");

CREATE UNIQUE INDEX ON "orders" ("tenant_id", "order_number");

CREATE INDEX ON "orders" ("tenant_id", "order_status", "created_at");

CREATE INDEX ON "orders" ("customer_user_id");

CREATE INDEX ON "orders" ("tenant_id", "scheduled_at");

CREATE INDEX ON "order_items" ("order_id");

CREATE INDEX ON "order_items" ("product_id");

CREATE INDEX ON "payments" ("order_id");

CREATE UNIQUE INDEX ON "payments" ("provider", "external_payment_id");

CREATE INDEX ON "payments" ("tenant_id", "status");

CREATE UNIQUE INDEX ON "webhook_events" ("provider", "event_id");

CREATE INDEX ON "webhook_events" ("processed_at");

COMMENT ON COLUMN "users"."auth_user_id" IS 'References Supabase Auth auth.users.id (Google OAuth)';

COMMENT ON TABLE "tenants" IS 'Each tenant represents an isolated storefront/business routed by subdomain or custom_domain.';

COMMENT ON COLUMN "tenants"."name" IS 'Unique public store/business name';

COMMENT ON COLUMN "tenants"."slug" IS 'Used as subdomain: slug.meudominio.com (DNS label safe)';

COMMENT ON COLUMN "tenants"."custom_domain" IS 'Optional custom domain owned by tenant';

COMMENT ON COLUMN "tenants"."primary_color" IS 'Hex color code';

COMMENT ON COLUMN "tenants"."secondary_color" IS 'Hex color code';

COMMENT ON COLUMN "tenants"."theme_preset" IS 'e.g., APPAREL, BEAUTY_SALON, HARDWARE, AUTO_REPAIR';

COMMENT ON TABLE "tenant_members" IS 'Allows one user to own/manage multiple stores while acting as a customer in others.';

COMMENT ON TABLE "tenant_integrations" IS 'Business Rule: If MERCADO_PAGO is not connected, checkout only allows PAY_ON_SITE. If MELHOR_ENVIO is not connected, only LOCAL_PICKUP or LOCAL_DELIVERY are allowed.';

COMMENT ON COLUMN "tenant_integrations"."external_account_id" IS 'Merchant ID in Mercado Pago or User ID in Melhor Envio';

COMMENT ON COLUMN "tenant_integrations"."access_token_encrypted" IS 'Sensitive: encrypted at application layer (AES-256 / KMS)';

COMMENT ON COLUMN "tenant_integrations"."refresh_token_encrypted" IS 'Sensitive: encrypted at application layer (AES-256 / KMS)';

COMMENT ON COLUMN "tenant_integrations"."scopes" IS 'Space-separated OAuth scopes granted by the merchant';

COMMENT ON COLUMN "categories"."parent_id" IS 'Optional nested category support';

COMMENT ON COLUMN "products"."service_duration_minutes" IS 'Used when product_type = SERVICE (e.g., 45 min manicure)';

COMMENT ON COLUMN "products"."digital_access_url" IS 'Used when product_type = DIGITAL; sensitive link delivered post-payment';

COMMENT ON COLUMN "product_variants"."tenant_id" IS 'Denormalized for RLS & tenant-scoped queries (FK visual line omitted to reduce clutter)';

COMMENT ON COLUMN "product_variants"."discount_price" IS 'Final promotional price if lower than price';

COMMENT ON COLUMN "product_variants"."stock_quantity" IS 'Nullable for SERVICE and DIGITAL products';

COMMENT ON COLUMN "product_variants"."attributes" IS 'Flexible specs: color, size, model, print, material';

COMMENT ON COLUMN "product_images"."tenant_id" IS 'Denormalized for RLS & tenant-scoped queries (FK visual line omitted to reduce clutter)';

COMMENT ON COLUMN "product_images"."variant_id" IS 'Optional: set if image belongs to a specific variant';

COMMENT ON COLUMN "orders"."order_number" IS 'Human-readable code scoped per tenant (e.g., #1042)';

COMMENT ON COLUMN "orders"."customer_user_id" IS 'Nullable for guest checkout';

COMMENT ON COLUMN "orders"."shipping_address" IS 'Immutable snapshot of delivery address at checkout';

COMMENT ON COLUMN "orders"."scheduled_at" IS 'Required when fulfillment_type = SERVICE_APPOINTMENT';

COMMENT ON COLUMN "order_items"."product_id" IS 'Nullable if catalog product is later deleted';

COMMENT ON COLUMN "order_items"."variant_id" IS 'Nullable if variant is later deleted';

COMMENT ON COLUMN "order_items"."digital_access_email" IS 'Target email authorized to receive digital product';

COMMENT ON COLUMN "payments"."tenant_id" IS 'Denormalized for RLS & tenant-scoped queries (FK visual line omitted to reduce clutter)';

COMMENT ON COLUMN "payments"."external_payment_id" IS 'Payment ID returned by Mercado Pago';

COMMENT ON COLUMN "payments"."idempotency_key" IS 'Prevents duplicate charges on retries';

COMMENT ON COLUMN "webhook_events"."event_id" IS 'Provider unique event/notification ID for idempotency';

ALTER TABLE "tenant_members" ADD FOREIGN KEY ("tenant_id") REFERENCES "tenants" ("id") ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "tenant_members" ADD FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "tenant_integrations" ADD FOREIGN KEY ("tenant_id") REFERENCES "tenants" ("id") ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "categories" ADD FOREIGN KEY ("tenant_id") REFERENCES "tenants" ("id") ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "categories" ADD FOREIGN KEY ("parent_id") REFERENCES "categories" ("id") ON DELETE SET NULL DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "products" ADD FOREIGN KEY ("tenant_id") REFERENCES "tenants" ("id") ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "products" ADD FOREIGN KEY ("category_id") REFERENCES "categories" ("id") ON DELETE SET NULL DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "product_variants" ADD FOREIGN KEY ("product_id") REFERENCES "products" ("id") ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "product_images" ADD FOREIGN KEY ("product_id") REFERENCES "products" ("id") ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "product_images" ADD FOREIGN KEY ("variant_id") REFERENCES "product_variants" ("id") ON DELETE SET NULL DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "orders" ADD FOREIGN KEY ("tenant_id") REFERENCES "tenants" ("id") ON DELETE RESTRICT DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "orders" ADD FOREIGN KEY ("customer_user_id") REFERENCES "users" ("id") ON DELETE SET NULL DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "order_items" ADD FOREIGN KEY ("order_id") REFERENCES "orders" ("id") ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "order_items" ADD FOREIGN KEY ("product_id") REFERENCES "products" ("id") ON DELETE SET NULL DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "order_items" ADD FOREIGN KEY ("variant_id") REFERENCES "product_variants" ("id") ON DELETE SET NULL DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "payments" ADD FOREIGN KEY ("order_id") REFERENCES "orders" ("id") ON DELETE RESTRICT DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE "product_variants" ADD FOREIGN KEY ("tenant_id") REFERENCES "tenants" ("id") ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "product_images" ADD FOREIGN KEY ("tenant_id") REFERENCES "tenants" ("id") ON DELETE CASCADE DEFERRABLE INITIALLY IMMEDIATE;
ALTER TABLE "payments" ADD FOREIGN KEY ("tenant_id") REFERENCES "tenants" ("id") ON DELETE RESTRICT DEFERRABLE INITIALLY IMMEDIATE;
