#!/usr/bin/env bash
set -u

IDENTITY_URL="${IDENTITY_URL:-http://localhost:5001}"
CATALOG_URL="${CATALOG_URL:-http://localhost:5002}"
COMMERCE_URL="${COMMERCE_URL:-http://localhost:5003}"

check_endpoint() {
  local name="$1"
  local method="$2"
  local url="$3"
  local body="${4:-}"

  echo ""
  echo "=== $name ($method $url) ==="
  if [ -n "$body" ]; then
    curl -sS -w "\nHTTP_STATUS:%{http_code}\n" -X "$method" "$url" \
      -H "Content-Type: application/json" \
      -d "$body"
  else
    curl -sS -w "\nHTTP_STATUS:%{http_code}\n" -X "$method" "$url"
  fi
}

check_endpoint "Identity Health" "GET" "$IDENTITY_URL/health"
check_endpoint "Catalog Health" "GET" "$CATALOG_URL/health"
check_endpoint "Commerce Health" "GET" "$COMMERCE_URL/health"

check_endpoint "Check Availability" "GET" "$IDENTITY_URL/api/tenants/check-availability?name=Studio%20Rosa&slug=studio-rosa"
check_endpoint "Tenant Not Found (404 expected)" "GET" "$IDENTITY_URL/api/tenants/public/loja-que-nao-existe"
check_endpoint "Me Without Token (401 expected)" "GET" "$IDENTITY_URL/api/me"
check_endpoint "Empty Cart Checkout (400 expected)" "POST" "$COMMERCE_URL/api/checkout/orders" '{"tenantId":"00000000-0000-0000-0000-000000000001","customerName":"Teste","customerEmail":"teste@email.com","fulfillmentType":"LOCAL_PICKUP","paymentMethod":"PAY_ON_SITE","shippingCost":0,"items":[]}'
check_endpoint "Mercado Pago Webhook" "POST" "$COMMERCE_URL/api/webhooks/mercadopago" '{"eventId":"evt-smoke-001","eventType":"payment.created","payload":{"status":"approved"}}'
check_endpoint "Mercado Pago Webhook Duplicate (ignored_duplicate)" "POST" "$COMMERCE_URL/api/webhooks/mercadopago" '{"eventId":"evt-smoke-001","eventType":"payment.created","payload":{"status":"approved"}}'
