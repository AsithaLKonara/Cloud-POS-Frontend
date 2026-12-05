export interface HeadlessDocContext {
  clientId: string;
  baseUrl: string;
  tenantName?: string;
  tenantSlug?: string;
}

export interface HeadlessEndpointSpec {
  id: string;
  group: "Catalog" | "Customer Auth" | "Checkout & Orders" | "Payments & IPN";
  method: "GET" | "POST";
  path: string;
  scope: string;
  summary: string;
  authRequired: boolean;
  queryParams?: Array<{ name: string; type: string; desc: string }>;
  headers?: string[];
  requestExample?: string;
  responseExample: string;
}

export const HEADLESS_SCOPES_SPEC = [
  { scope: "catalog:read", description: "Read active products, variants, branch stock, and categories" },
  { scope: "customers:read", description: "Authenticate storefront customers and read customer profiles" },
  { scope: "customers:write", description: "Register new storefront customer accounts" },
  { scope: "checkout:calculate", description: "Calculate cart subtotals, tenant tax rates, and district shipping fees" },
  { scope: "orders:create", description: "Create headless e-commerce orders (also accepts orders:write)" },
  { scope: "orders:read", description: "Look up order confirmation, status, and courier tracking" },
  { scope: "payments:read", description: "Query enabled online payment gateways and bank details" },
  { scope: "payments:process", description: "Initiate signed PayHere or OnePay checkout payloads" },
  { scope: "* / admin:all", description: "Full access across all headless endpoints" },
];

export const HEADLESS_ENDPOINTS_SPEC: HeadlessEndpointSpec[] = [
  {
    id: "catalog-products",
    group: "Catalog",
    method: "GET",
    path: "/catalog/products",
    scope: "catalog:read",
    authRequired: true,
    summary: "List paginated ACTIVE products with variants, pricing, SKU/barcode, stock quantities, and categories.",
    queryParams: [
      { name: "page", type: "number", desc: "Page number (default: 1)" },
      { name: "limit", type: "number", desc: "Page size (default: 20, max: 100)" },
      { name: "search", type: "string", desc: "Case-insensitive filter against name, barcode, or SKU" },
      { name: "category", type: "string", desc: "Filter by exact category slug" },
    ],
    responseExample: `{
  "statusCode": 200,
  "success": true,
  "data": [
    {
      "id": "prod_88291a",
      "name": "Artisanal Ceylon Tea 250g",
      "slug": "artisanal-ceylon-tea-250g",
      "barcode": "8901234567890",
      "description": "Single-estate loose leaf tea",
      "productType": "STANDARD",
      "trackInventory": true,
      "unit": "pcs",
      "brand": "XONIT",
      "status": "ACTIVE",
      "category": { "id": "cat_1", "name": "Beverages", "slug": "beverages" },
      "variants": [
        {
          "id": "var_101",
          "name": "250g Tin",
          "sku": "TEA-250G",
          "price": 1500,
          "salePrice": 1250,
          "stockStatus": "instock",
          "quantity": 45,
          "featuredImage": "https://cdn.example.com/tea.jpg",
          "gallery": []
        }
      ]
    }
  ],
  "meta": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 }
}`,
  },
  {
    id: "catalog-product-single",
    group: "Catalog",
    method: "GET",
    path: "/catalog/products/:slugOrId",
    scope: "catalog:read",
    authRequired: true,
    summary: "Fetch a single ACTIVE product and all its variants by product ID or URL slug.",
    responseExample: `{
  "statusCode": 200,
  "success": true,
  "data": {
    "id": "prod_88291a",
    "name": "Artisanal Ceylon Tea 250g",
    "slug": "artisanal-ceylon-tea-250g",
    "variants": [
      { "id": "var_101", "name": "250g Tin", "sku": "TEA-250G", "price": 1500, "salePrice": 1250, "stockStatus": "instock", "quantity": 45 }
    ]
  }
}`,
  },
  {
    id: "catalog-categories",
    group: "Catalog",
    method: "GET",
    path: "/catalog/categories",
    scope: "catalog:read",
    authRequired: true,
    summary: "List all product categories configured for your tenant storefront.",
    responseExample: `{
  "statusCode": 200,
  "success": true,
  "data": [
    { "id": "cat_1", "name": "Beverages", "slug": "beverages", "description": "Teas & Coffees" }
  ]
}`,
  },
  {
    id: "auth-register",
    group: "Customer Auth",
    method: "POST",
    path: "/auth/register",
    scope: "customers:write",
    authRequired: true,
    summary: "Register a storefront customer under your tenant and return a signed customer JWT.",
    requestExample: `{
  "firstName": "Kamal",
  "lastName": "Perera",
  "email": "kamal@perera.lk",
  "phone": "+94771234567",
  "password": "StrongPassword#2026"
}`,
    responseExample: `{
  "statusCode": 201,
  "success": true,
  "message": "Customer registered successfully.",
  "data": {
    "customer": {
      "id": "cust_4401",
      "firstName": "Kamal",
      "lastName": "Perera",
      "email": "kamal@perera.lk",
      "phone": "+94771234567",
      "loyaltyPoints": 0
    },
    "token": "eyJhbGciOiJSUzI1NiIs..."
  }
}`,
  },
  {
    id: "auth-login",
    group: "Customer Auth",
    method: "POST",
    path: "/auth/login",
    scope: "customers:read",
    authRequired: true,
    summary: "Authenticate or look up an existing customer by emailOrPhone and issue a storefront JWT.",
    requestExample: `{
  "emailOrPhone": "kamal@perera.lk"
}`,
    responseExample: `{
  "statusCode": 200,
  "success": true,
  "data": {
    "customer": { "id": "cust_4401", "firstName": "Kamal", "lastName": "Perera", "email": "kamal@perera.lk", "loyaltyPoints": 120 },
    "token": "eyJhbGciOiJSUzI1NiIs..."
  }
}`,
  },
  {
    id: "auth-me",
    group: "Customer Auth",
    method: "GET",
    path: "/auth/me",
    scope: "customers:read",
    authRequired: true,
    headers: ["X-Customer-Token: <customer_jwt> (or Authorization: Bearer <customer_jwt> if X-Api-Key is used in X-Api-Key)"],
    summary: "Fetch the authenticated customer profile and their 5 most recent orders.",
    responseExample: `{
  "statusCode": 200,
  "success": true,
  "data": {
    "id": "cust_4401",
    "firstName": "Kamal",
    "lastName": "Perera",
    "email": "kamal@perera.lk",
    "orders": [
      { "id": "ord_9901", "orderNumber": "ORD-882101-412", "total": 2850, "status": "PENDING", "createdAt": "2026-12-06T01:15:00.000Z" }
    ]
  }
}`,
  },
  {
    id: "checkout-calculate",
    group: "Checkout & Orders",
    method: "POST",
    path: "/checkout/calculate",
    scope: "checkout:calculate or orders:read",
    authRequired: true,
    summary: "Compute authoritative server-side line totals, tenant tax rate, and district delivery fee (also mounted at /orders/calculate).",
    requestExample: `{
  "items": [
    { "productId": "prod_88291a", "variantId": "var_101", "quantity": 2 }
  ],
  "district": "Colombo"
}`,
    responseExample: `{
  "statusCode": 200,
  "success": true,
  "data": {
    "items": [
      { "productId": "prod_88291a", "name": "Artisanal Ceylon Tea 250g", "unitPrice": 1250, "quantity": 2, "lineTotal": 2500 }
    ],
    "currency": "LKR",
    "currencySymbol": "Rs.",
    "subtotal": 2500,
    "taxRate": 0,
    "taxAmount": 0,
    "shippingFee": 350,
    "total": 2850
  }
}`,
  },
  {
    id: "orders-create",
    group: "Checkout & Orders",
    method: "POST",
    path: "/orders",
    scope: "orders:create or orders:write",
    authRequired: true,
    summary: "Create an E-Commerce order in XONIT ERP, upsert guest/customer details, and dispatch the 'order.created' webhook (also mounted at POST /checkout).",
    requestExample: `{
  "customer": {
    "firstName": "Kamal",
    "lastName": "Perera",
    "email": "kamal@perera.lk",
    "phone": "+94771234567"
  },
  "shippingAddress": {
    "addressLine1": "42 Galle Road",
    "city": "Colombo 03",
    "district": "Colombo",
    "postalCode": "00300"
  },
  "items": [
    { "productId": "prod_88291a", "variantId": "var_101", "quantity": 2 }
  ],
  "paymentMethod": "PAYHERE",
  "notes": "Deliver between 2pm-5pm"
}`,
    responseExample: `{
  "statusCode": 201,
  "success": true,
  "message": "Order created successfully in XONIT ERP.",
  "data": {
    "id": "ord_9901",
    "orderNumber": "ORD-882101-412",
    "total": 2950,
    "subtotal": 2500,
    "shippingFee": 450,
    "status": "PENDING",
    "paymentStatus": "INITIATED",
    "paymentMethod": "PAYHERE",
    "items": [
      { "id": "oi_1", "variantId": "var_101", "quantity": 2, "priceAtPurchase": 1250 }
    ]
  }
}`,
  },
  {
    id: "orders-get",
    group: "Checkout & Orders",
    method: "GET",
    path: "/orders/:idOrRef",
    scope: "orders:read",
    authRequired: true,
    summary: "Retrieve order status, payment status, items, and tracking information by order UUID or orderNumber (also mounted at /checkout/:idOrRef).",
    responseExample: `{
  "statusCode": 200,
  "success": true,
  "data": {
    "id": "ord_9901",
    "orderNumber": "ORD-882101-412",
    "status": "PROCESSING",
    "paymentStatus": "PAID",
    "total": 2950,
    "trackingNumber": "FRD-998120"
  }
}`,
  },
  {
    id: "payments-methods",
    group: "Payments & IPN",
    method: "GET",
    path: "/payments/available-methods",
    scope: "payments:read or payments:process",
    authRequired: true,
    summary: "List enabled merchant payment methods (CASH_ON_DELIVERY, ONEPAY, PAYHERE, KOKO, WEBXPAY, LANKA_QR, BANK_TRANSFER) & bank details (alias: /payments/gateways).",
    responseExample: `{
  "statusCode": 200,
  "success": true,
  "data": {
    "availableMethods": ["CASH_ON_DELIVERY", "PAYHERE", "ONEPAY", "BANK_TRANSFER"],
    "bankDetails": {
      "bankName": "Commercial Bank",
      "accountNumber": "1000482910",
      "accountName": "XONIT Demo Store"
    }
  }
}`,
  },
  {
    id: "payments-initiate",
    group: "Payments & IPN",
    method: "POST",
    path: "/payments/initiate",
    scope: "payments:process",
    authRequired: true,
    summary: "Generate gateway checkoutUrl & cryptographically signed form parameters for ONEPAY or PAYHERE.",
    requestExample: `{
  "orderId": "ord_9901",
  "gateway": "PAYHERE",
  "returnUrl": "https://mystore.lk/checkout/success",
  "cancelUrl": "https://mystore.lk/checkout/cancel"
}`,
    responseExample: `{
  "statusCode": 200,
  "success": true,
  "data": {
    "gateway": "PAYHERE",
    "isSandbox": true,
    "checkoutUrl": "https://sandbox.payhere.lk/pay/checkout",
    "params": {
      "merchant_id": "122XXXX",
      "order_id": "ord_9901",
      "amount": "2950.00",
      "currency": "LKR",
      "notify_url": "https://api.xonit.space/api/v1/headless/payments/notify/payhere/<tenantId>",
      "hash": "A9B3..."
    }
  }
}`,
  },
  {
    id: "payments-ipn",
    group: "Payments & IPN",
    method: "POST",
    path: "/payments/notify/payhere/:tenantId (and /payments/notify/onepay/:tenantId)",
    scope: "Public IPN (HMAC/MD5 signature verified)",
    authRequired: false,
    summary: "Direct server-to-server payment gateway webhook callback endpoints automatically referenced in notify_url / callback_url.",
    responseExample: `200 OK (Gateway IPN verified -> updates Order paymentStatus="PAID" and triggers 'payment.succeeded' webhook)`,
  },
];

export function buildNextJsStarterSnippet(ctx: HeadlessDocContext): string {
  return `// lib/xonit.ts — Drop-in Server SDK for Next.js / React / Node Storefronts
const XONIT_API_BASE = process.env.XONIT_HEADLESS_URL || "${ctx.baseUrl}";
const XONIT_CLIENT_ID = process.env.XONIT_CLIENT_ID || "${ctx.clientId}";
const XONIT_API_KEY = process.env.XONIT_API_KEY || "xak_live_YOUR_API_SECRET";

export async function xonitRequest<T = any>(
  path: string,
  options: RequestInit = {}
): Promise<{ statusCode: number; success: boolean; data: T; meta?: any }> {
  const cleanPath = path.startsWith("/") ? path : \`/\${path}\`;
  const headers = new Headers(options.headers || {});
  headers.set("x-client-id", XONIT_CLIENT_ID);
  headers.set("x-api-key", XONIT_API_KEY);
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(\`\${XONIT_API_BASE}\${cleanPath}\`, {
    ...options,
    headers,
  });

  const payload = await res.json();
  if (!res.ok || payload.success === false) {
    throw new Error(payload.message || \`XONIT API failed (\${res.status})\`);
  }
  return payload;
}`;
}

export function buildWebhookVerificationSnippet(): string {
  return `import crypto from "crypto";

// Verify inbound webhook requests from XONIT ('X-Xonit-Signature: t=...,v1=...')
export function verifyXonitWebhook(rawBody: string, signatureHeader: string, secretKey: string): boolean {
  const parts = Object.fromEntries(signatureHeader.split(",").map((kv) => kv.split("=")));
  if (!parts.t || !parts.v1) return false;
  const expected = crypto
    .createHmac("sha256", secretKey)
    .update(\`\${parts.t}.\${rawBody}\`)
    .digest("hex");
  return crypto.timingSafeEqual(Buffer.from(parts.v1), Buffer.from(expected));
}`;
}

export function buildHeadlessApiMarkdown(ctx: HeadlessDocContext): string {
  const generatedDate = new Date().toISOString().split("T")[0];
  const storeTitle = ctx.tenantName ? `${ctx.tenantName} — ` : "";

  const scopesTable = [
    "| Scope | Permission Granted |",
    "| :--- | :--- |",
    ...HEADLESS_SCOPES_SPEC.map((s) => `| \`${s.scope}\` | ${s.description} |`),
  ].join("\n");

  const endpointsMd = HEADLESS_ENDPOINTS_SPEC.map((ep) => {
    const queryBlock = ep.queryParams?.length
      ? [
          "**Query Parameters:**",
          "",
          "| Parameter | Type | Description |",
          "| :--- | :--- | :--- |",
          ...ep.queryParams.map((q) => `| \`${q.name}\` | \`${q.type}\` | ${q.desc} |`),
          "",
        ].join("\n")
      : "";

    const headersBlock = ep.headers?.length
      ? `**Extra Headers:**\n${ep.headers.map((h) => `- \`${h}\``).join("\n")}\n\n`
      : "";

    const reqBlock = ep.requestExample
      ? `**Request Body (\`application/json\`):**\n\`\`\`json\n${ep.requestExample}\n\`\`\`\n\n`
      : "";

    return [
      `### \`${ep.method} ${ep.path}\``,
      "",
      `- **Category:** ${ep.group}`,
      `- **Required Scope:** \`${ep.scope}\``,
      `- **API Key Auth:** ${ep.authRequired ? "Required (`X-Client-Id` + `X-Api-Key`)" : "No (Gateway Signature Verified)"}`,
      "",
      ep.summary,
      "",
      queryBlock + headersBlock + reqBlock + `**Response Example:**\n\`\`\`json\n${ep.responseExample}\n\`\`\``,
    ].join("\n");
  }).join("\n\n---\n\n");

  return `# ${storeTitle}XONIT Headless Storefront & Web Builder API Documentation

> Complete developer specification for building external e-commerce websites, mobile apps, and custom checkouts backed by XONIT POS & ERP inventory, orders, and Sri Lankan payment gateways.

- **Generated:** ${generatedDate}
- **Base URL:** \`${ctx.baseUrl}\`
- **Active Client ID:** \`${ctx.clientId}\`

---

## 1. Quick Start & Authentication

Every protected request under \`${ctx.baseUrl}\` requires your API credentials in request headers (or \`Authorization: ApiKey <secret>\` + \`X-Client-Id\`):

\`\`\`http
X-Client-Id: ${ctx.clientId}
X-Api-Key: xak_live_YOUR_SECRET_KEY
Content-Type: application/json
\`\`\`

### Security Notes
- **Never expose \`xak_live_...\` keys in public browser bundles.** Call XONIT from Next.js Server Components, Route Handlers (\`/app/api/*\`), or a Node/Python backend.
- Each key enforces configured **CORS Allowed Origins**, optional **IP Whitelists**, **Per-Minute Rate Limits**, and your tenant's \`HEADLESS_DEVELOPER_API\` entitlement.
- Requests include normalized envelopes with \`statusCode\`, \`success\`, \`data\`, and optional pagination \`meta\`.

### Environment Variables (\`.env.local\`)
\`\`\`env
XONIT_HEADLESS_URL=${ctx.baseUrl}
XONIT_CLIENT_ID=${ctx.clientId}
XONIT_API_KEY=xak_live_YOUR_API_SECRET
\`\`\`

---

## 2. API Key Scopes Reference

${scopesTable}

---

## 3. Ready-to-Use Web Storefront Starter SDK (Next.js / TypeScript)

\`\`\`ts
${buildNextJsStarterSnippet(ctx)}
\`\`\`

### Typical Storefront Purchase Flow
1. Fetch catalog & categories via \`GET /catalog/products\` and \`GET /catalog/categories\`.
2. Show authoritative prices/shipping/taxes via \`POST /checkout/calculate\`.
3. Create the order in XONIT ERP via \`POST /orders\` (returns \`data.id\` & \`orderNumber\`).
4. Fetch enabled payment gateways via \`GET /payments/available-methods\`.
5. For online gateways (\`PAYHERE\` or \`ONEPAY\`), call \`POST /payments/initiate\` and POST/redirect the shopper to the returned \`checkoutUrl\` with \`params\`.
6. Poll \`GET /orders/:idOrRef\` or listen for signed webhooks (\`order.created\`, \`payment.succeeded\`).

---

## 4. Complete Endpoint Reference

${endpointsMd}

---

## 5. Outbound Webhooks & Signature Verification

XONIT asynchronously dispatches signed JSON events (\`order.created\`, \`payment.succeeded\`, \`*\`) with these headers:
- \`X-Xonit-Event\`: Event name (e.g. \`order.created\`)
- \`X-Xonit-Signature\`: \`t=<unix_timestamp>,v1=<hmac_sha256_hex>\` computed over \`"<timestamp>.<raw_json_body>"\` using your webhook endpoint's \`secretKey\`.

\`\`\`ts
${buildWebhookVerificationSnippet()}
\`\`\`
`;
}

export function downloadHeadlessApiMarkdown(ctx: HeadlessDocContext): void {
  const markdown = buildHeadlessApiMarkdown(ctx);
  const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  const slug = (ctx.tenantSlug || ctx.tenantName || "xonit")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  anchor.href = url;
  anchor.download = `${slug}-headless-api-docs.md`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
