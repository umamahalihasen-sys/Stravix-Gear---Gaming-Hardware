import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

const id = () => uuid("id").primaryKey().defaultRandom();
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () => timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();
const money = (name: string) => numeric(name, { precision: 12, scale: 2 }).notNull().default("0");

/* ───────────── Identity & access ───────────── */
export const users = pgTable(
  "users",
  {
    id: id(),
    fullName: varchar("full_name", { length: 160 }).notNull(),
    email: varchar("email", { length: 255 }).notNull(),
    phone: varchar("phone", { length: 40 }),
    passwordHash: text("password_hash").notNull(),
    accountStatus: varchar("account_status", { length: 20 }).notNull().default("active"),
    emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => [uniqueIndex("users_email_uq").on(t.email)],
);

export const roles = pgTable("roles", {
  id: id(),
  name: varchar("name", { length: 60 }).notNull().unique(),
  description: text("description"),
});

export const userRoles = pgTable(
  "user_roles",
  {
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    roleId: uuid("role_id").notNull().references(() => roles.id, { onDelete: "cascade" }),
  },
  (t) => [uniqueIndex("user_roles_uq").on(t.userId, t.roleId)],
);

export const authTokens = pgTable("auth_tokens", {
  id: id(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  type: varchar("type", { length: 20 }).notNull(), // reset | verify
  tokenHash: varchar("token_hash", { length: 128 }).notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdAt: createdAt(),
});

export const addresses = pgTable("addresses", {
  id: id(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  recipientName: varchar("recipient_name", { length: 160 }).notNull(),
  phone: varchar("phone", { length: 40 }).notNull(),
  addressLine1: varchar("address_line_1", { length: 255 }).notNull(),
  addressLine2: varchar("address_line_2", { length: 255 }),
  city: varchar("city", { length: 100 }).notNull(),
  district: varchar("district", { length: 100 }).notNull(),
  postalCode: varchar("postal_code", { length: 20 }),
  isDefault: boolean("is_default").notNull().default(false),
  createdAt: createdAt(),
});

/* ───────────── Catalog ───────────── */
export const categories = pgTable(
  "categories",
  {
    id: id(),
    parentId: uuid("parent_id"),
    name: varchar("name", { length: 120 }).notNull(),
    slug: varchar("slug", { length: 140 }).notNull(),
    description: text("description"),
    imageUrl: text("image_url"),
    displayOrder: integer("display_order").notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("categories_slug_uq").on(t.slug)],
);

export const brands = pgTable(
  "brands",
  {
    id: id(),
    name: varchar("name", { length: 120 }).notNull(),
    slug: varchar("slug", { length: 140 }).notNull(),
    logoUrl: text("logo_url"),
    description: text("description"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("brands_slug_uq").on(t.slug)],
);

export const products = pgTable(
  "products",
  {
    id: id(),
    sku: varchar("sku", { length: 60 }).notNull(),
    barcode: varchar("barcode", { length: 60 }),
    name: varchar("name", { length: 255 }).notNull(),
    slug: varchar("slug", { length: 280 }).notNull(),
    modelNumber: varchar("model_number", { length: 100 }),
    description: text("description"),
    brandId: uuid("brand_id").references(() => brands.id),
    categoryId: uuid("category_id").references(() => categories.id),
    condition: varchar("condition", { length: 20 }).notNull().default("new"), // new | refurbished | used
    costPrice: money("cost_price"),
    sellingPrice: money("selling_price"),
    originalPrice: numeric("original_price", { precision: 12, scale: 2 }),
    warrantyMonths: integer("warranty_months").notNull().default(12),
    warrantyTerms: text("warranty_terms"),
    status: varchar("status", { length: 20 }).notNull().default("published"), // published | draft
    verificationStatus: varchar("verification_status", { length: 20 }).notNull().default("needs_review"), // verified | needs_review
    imageStatus: varchar("image_status", { length: 20 }).notNull().default("needs_review"), // verified | needs_review
    verificationUrl: text("verification_url"),
    imageSourceUrl: text("image_source_url"),
    isFeatured: boolean("is_featured").notNull().default(false),
    soldCount: integer("sold_count").notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("products_sku_uq").on(t.sku),
    uniqueIndex("products_slug_uq").on(t.slug),
    uniqueIndex("products_barcode_uq").on(t.barcode),
    index("products_category_idx").on(t.categoryId),
    index("products_brand_idx").on(t.brandId),
    index("products_status_sold_idx").on(t.status, t.deletedAt, t.soldCount),
  ],
);

export const productImages = pgTable(
  "product_images",
  {
    id: id(),
    productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
    imageUrl: text("image_url").notNull(),
    altText: varchar("alt_text", { length: 255 }),
    displayOrder: integer("display_order").notNull().default(0),
    // Workflow: only 'approved' rows are rendered on published pages.
    status: varchar("status", { length: 20 }).notNull().default("pending_review"), // pending_review | approved | rejected | broken
    prevStatus: varchar("prev_status", { length: 20 }), // status to restore when a broken link recovers
    source: varchar("source", { length: 20 }).notNull().default("manual"), // manual | upload | search | import | seed | legacy
    provider: varchar("provider", { length: 40 }), // openverse | wikimedia | csv | ...
    sourceUrl: text("source_url"), // provenance page (never the image itself for search results)
    sha256: varchar("sha256", { length: 64 }),
    width: integer("width"),
    height: integer("height"),
    bytes: integer("bytes"),
    license: varchar("license", { length: 40 }),
    licenseUrl: text("license_url"),
    attribution: text("attribution"),
    lastError: text("last_error"),
    checkedAt: timestamp("checked_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("product_images_product_order_idx").on(t.productId, t.displayOrder),
    index("product_images_status_idx").on(t.status),
    uniqueIndex("product_images_product_sha_uq")
      .on(t.productId, t.sha256)
      .where(sql`${t.sha256} is not null`),
  ],
);

/** Temporary search results (expire, never rendered by the storefront). */
export const imageCandidates = pgTable(
  "image_candidates",
  {
    id: id(),
    productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
    provider: varchar("provider", { length: 40 }).notNull(),
    query: varchar("query", { length: 300 }).notNull(),
    url: text("url").notNull(),
    thumbUrl: text("thumb_url"),
    width: integer("width"),
    height: integer("height"),
    title: varchar("title", { length: 500 }),
    license: varchar("license", { length: 40 }),
    licenseUrl: text("license_url"),
    attribution: text("attribution"),
    sourcePage: text("source_page"),
    state: varchar("state", { length: 20 }).notNull().default("new"), // new | assigned | dismissed
    createdAt: createdAt(),
    expiresAt: timestamp("expires_at", { withTimezone: true })
      .notNull()
      .default(sql`now() + interval '7 days'`),
  },
  (t) => [
    index("image_candidates_product_idx").on(t.productId, t.state),
    index("image_candidates_expiry_idx").on(t.expiresAt),
    uniqueIndex("image_candidates_product_url_uq").on(t.productId, t.url),
  ],
);

/** Bulk operation log (CSV imports, bulk searches, verification runs). */
export const imageJobs = pgTable(
  "image_jobs",
  {
    id: id(),
    kind: varchar("kind", { length: 40 }).notNull(),
    status: varchar("status", { length: 20 }).notNull().default("running"), // running | done | failed
    total: integer("total").notNull().default(0),
    succeeded: integer("succeeded").notNull().default(0),
    failed: integer("failed").notNull().default(0),
    createdBy: uuid("created_by").references(() => users.id),
    details: jsonb("details"),
    createdAt: createdAt(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
  },
  (t) => [index("image_jobs_created_idx").on(t.createdAt)],
);

export const productSpecifications = pgTable(
  "product_specifications",
  {
    id: id(),
    productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
    specificationName: varchar("specification_name", { length: 120 }).notNull(),
    specificationValue: varchar("specification_value", { length: 255 }).notNull(),
    specificationUnit: varchar("specification_unit", { length: 30 }),
  },
  (t) => [index("specs_product_idx").on(t.productId)],
);

/* ───────────── Stores & inventory ───────────── */
export const stores = pgTable("stores", {
  id: id(),
  name: varchar("name", { length: 120 }).notNull(),
  storeType: varchar("store_type", { length: 20 }).notNull().default("showroom"), // showroom | warehouse
  address: text("address"),
  phone: varchar("phone", { length: 40 }),
  openingHours: text("opening_hours"),
  status: varchar("status", { length: 20 }).notNull().default("active"),
});

export const inventory = pgTable(
  "inventory",
  {
    id: id(),
    productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
    storeId: uuid("store_id").notNull().references(() => stores.id),
    quantityOnHand: integer("quantity_on_hand").notNull().default(0),
    quantityReserved: integer("quantity_reserved").notNull().default(0),
    lowStockThreshold: integer("low_stock_threshold").notNull().default(3),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("inventory_product_store_uq").on(t.productId, t.storeId)],
);

export const stockMovements = pgTable(
  "stock_movements",
  {
    id: id(),
    productId: uuid("product_id").notNull().references(() => products.id),
    storeId: uuid("store_id").notNull().references(() => stores.id),
    movementType: varchar("movement_type", { length: 30 }).notNull(),
    quantity: integer("quantity").notNull(),
    referenceType: varchar("reference_type", { length: 30 }),
    referenceId: varchar("reference_id", { length: 80 }),
    note: text("note"),
    performedBy: uuid("performed_by").references(() => users.id),
    createdAt: createdAt(),
  },
  (t) => [index("movements_product_idx").on(t.productId)],
);

export const suppliers = pgTable("suppliers", {
  id: id(),
  supplierName: varchar("supplier_name", { length: 160 }).notNull(),
  contactPerson: varchar("contact_person", { length: 160 }),
  email: varchar("email", { length: 255 }),
  phone: varchar("phone", { length: 40 }),
  address: text("address"),
});

export const supplierProducts = pgTable("supplier_products", {
  id: id(),
  supplierId: uuid("supplier_id").notNull().references(() => suppliers.id, { onDelete: "cascade" }),
  productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  supplierSku: varchar("supplier_sku", { length: 80 }),
  purchasePrice: money("purchase_price"),
});

export const stockTransfers = pgTable("stock_transfers", {
  id: id(),
  sourceStoreId: uuid("source_store_id").notNull().references(() => stores.id),
  destinationStoreId: uuid("destination_store_id").notNull().references(() => stores.id),
  status: varchar("status", { length: 20 }).notNull().default("completed"),
  createdBy: uuid("created_by").references(() => users.id),
  createdAt: createdAt(),
});

export const stockTransferItems = pgTable("stock_transfer_items", {
  id: id(),
  transferId: uuid("transfer_id").notNull().references(() => stockTransfers.id, { onDelete: "cascade" }),
  productId: uuid("product_id").notNull().references(() => products.id),
  quantity: integer("quantity").notNull(),
});

/* ───────────── Cart, orders, payments ───────────── */
export const carts = pgTable("carts", {
  id: id(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
  sessionId: varchar("session_id", { length: 80 }),
  couponCode: varchar("coupon_code", { length: 40 }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const cartItems = pgTable(
  "cart_items",
  {
    id: id(),
    cartId: uuid("cart_id").notNull().references(() => carts.id, { onDelete: "cascade" }),
    productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
    quantity: integer("quantity").notNull().default(1),
  },
  (t) => [uniqueIndex("cart_items_uq").on(t.cartId, t.productId)],
);

export const coupons = pgTable(
  "coupons",
  {
    id: id(),
    code: varchar("code", { length: 40 }).notNull(),
    description: varchar("description", { length: 255 }),
    discountType: varchar("discount_type", { length: 10 }).notNull(), // percent | fixed
    discountValue: money("discount_value"),
    minimumOrder: money("minimum_order"),
    usageLimit: integer("usage_limit"),
    usedCount: integer("used_count").notNull().default(0),
    startDate: timestamp("start_date", { withTimezone: true }),
    expiryDate: timestamp("expiry_date", { withTimezone: true }),
    status: varchar("status", { length: 20 }).notNull().default("active"),
  },
  (t) => [uniqueIndex("coupons_code_uq").on(t.code)],
);

export const quotations = pgTable(
  "quotations",
  {
    id: id(),
    quotationNumber: varchar("quotation_number", { length: 30 }).notNull(),
    userId: uuid("user_id").references(() => users.id),
    customerName: varchar("customer_name", { length: 160 }).notNull(),
    customerEmail: varchar("customer_email", { length: 255 }).notNull(),
    customerPhone: varchar("customer_phone", { length: 40 }).notNull(),
    businessName: varchar("business_name", { length: 160 }),
    deliveryLocation: varchar("delivery_location", { length: 255 }),
    requirements: text("requirements"),
    status: varchar("status", { length: 20 }).notNull().default("requested"), // requested | quoted | sent | approved | rejected | converted
    subtotal: money("subtotal"),
    totalAmount: money("total_amount"),
    validUntil: timestamp("valid_until", { withTimezone: true }),
    notes: text("notes"),
    convertedOrderId: uuid("converted_order_id"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("quotations_number_uq").on(t.quotationNumber)],
);

export const quotationItems = pgTable("quotation_items", {
  id: id(),
  quotationId: uuid("quotation_id").notNull().references(() => quotations.id, { onDelete: "cascade" }),
  productId: uuid("product_id").references(() => products.id),
  description: varchar("description", { length: 400 }).notNull(),
  quantity: integer("quantity").notNull().default(1),
  unitPrice: money("unit_price"),
  lineTotal: money("line_total"),
});

export const orders = pgTable(
  "orders",
  {
    id: id(),
    orderNumber: varchar("order_number", { length: 30 }).notNull(),
    userId: uuid("user_id").references(() => users.id),
    deliveryAddressId: uuid("delivery_address_id").references(() => addresses.id),
    orderSource: varchar("order_source", { length: 20 }).notNull().default("online"),
    deliveryMethod: varchar("delivery_method", { length: 20 }).notNull().default("home_delivery"),
    pickupStoreId: uuid("pickup_store_id").references(() => stores.id),
    pickupReference: varchar("pickup_reference", { length: 20 }),
    customerName: varchar("customer_name", { length: 160 }).notNull(),
    customerEmail: varchar("customer_email", { length: 255 }).notNull(),
    customerPhone: varchar("customer_phone", { length: 40 }).notNull(),
    shippingAddress: text("shipping_address"),
    shippingCity: varchar("shipping_city", { length: 100 }),
    shippingDistrict: varchar("shipping_district", { length: 100 }),
    shippingPostalCode: varchar("shipping_postal_code", { length: 20 }),
    deliveryInstructions: text("delivery_instructions"),
    couponCode: varchar("coupon_code", { length: 40 }),
    subtotal: money("subtotal"),
    discountTotal: money("discount_total"),
    deliveryFee: money("delivery_fee"),
    totalAmount: money("total_amount"),
    paymentMethod: varchar("payment_method", { length: 20 }).notNull().default("card"), // card | bank_transfer | cod | local_wallet
    paymentStatus: varchar("payment_status", { length: 20 }).notNull().default("pending"), // pending | paid | failed | refunded
    orderStatus: varchar("order_status", { length: 30 }).notNull().default("pending"),
    reservationExpiresAt: timestamp("reservation_expires_at", { withTimezone: true }),
    stockState: varchar("stock_state", { length: 12 }).notNull().default("reserved"), // reserved | fulfilled | released
    quotationId: uuid("quotation_id"),
    idempotencyKey: varchar("idempotency_key", { length: 120 }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("orders_number_uq").on(t.orderNumber),
    uniqueIndex("orders_idempotency_key_uq").on(t.idempotencyKey),
    index("orders_user_idx").on(t.userId),
    index("orders_status_created_idx").on(t.orderStatus, t.createdAt),
    index("orders_payment_status_idx").on(t.paymentStatus),
    index("orders_reservation_exp_idx").on(t.reservationExpiresAt),
  ],
);

export const orderItems = pgTable("order_items", {
  id: id(),
  orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  productId: uuid("product_id").references(() => products.id),
  productNameSnapshot: varchar("product_name_snapshot", { length: 255 }).notNull(),
  skuSnapshot: varchar("sku_snapshot", { length: 60 }).notNull(),
  unitPrice: money("unit_price"),
  costSnapshot: money("cost_snapshot"),
  quantity: integer("quantity").notNull(),
  warrantyMonthsSnapshot: integer("warranty_months_snapshot").notNull().default(0),
  lineTotal: money("line_total"),
  reservations: jsonb("reservations"), // [{storeId, qty}]
});

export const orderStatusHistory = pgTable("order_status_history", {
  id: id(),
  orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  status: varchar("status", { length: 30 }).notNull(),
  note: text("note"),
  changedBy: uuid("changed_by").references(() => users.id),
  createdAt: createdAt(),
});

export const shipments = pgTable("shipments", {
  id: id(),
  orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  courierName: varchar("courier_name", { length: 120 }),
  trackingNumber: varchar("tracking_number", { length: 80 }),
  shippingStatus: varchar("shipping_status", { length: 30 }).notNull().default("pending"),
  shippedAt: timestamp("shipped_at", { withTimezone: true }),
  deliveredAt: timestamp("delivered_at", { withTimezone: true }),
});

export const payments = pgTable("payments", {
  id: id(),
  orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  paymentMethod: varchar("payment_method", { length: 20 }).notNull(),
  gatewayReference: varchar("gateway_reference", { length: 120 }),
  amount: money("amount"),
  currency: varchar("currency", { length: 3 }).notNull().default("LKR"),
  paymentStatus: varchar("payment_status", { length: 20 }).notNull().default("pending"),
  note: text("note"),
  paidAt: timestamp("paid_at", { withTimezone: true }),
  createdAt: createdAt(),
});

export const paymentEvents = pgTable(
  "payment_events",
  {
    id: id(),
    paymentId: uuid("payment_id").references(() => payments.id, { onDelete: "cascade" }),
    eventReference: varchar("event_reference", { length: 160 }).notNull(),
    eventType: varchar("event_type", { length: 40 }).notNull(),
    verificationStatus: varchar("verification_status", { length: 20 }).notNull(),
    payload: jsonb("payload"),
    receivedAt: timestamp("received_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("payment_events_ref_uq").on(t.eventReference)],
);

/* ───────────── Engagement ───────────── */
export const productReviews = pgTable(
  "product_reviews",
  {
    id: id(),
    userId: uuid("user_id").notNull().references(() => users.id),
    productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
    orderItemId: uuid("order_item_id").references(() => orderItems.id),
    rating: integer("rating").notNull(),
    reviewText: text("review_text"),
    status: varchar("status", { length: 20 }).notNull().default("published"),
    createdAt: createdAt(),
  },
  (t) => [index("product_reviews_product_status_idx").on(t.productId, t.status)],
);

export const wishlists = pgTable(
  "wishlists",
  {
    id: id(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("wishlist_uq").on(t.userId, t.productId)],
);

export const pcBuilds = pgTable("pc_builds", {
  id: id(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
  buildName: varchar("build_name", { length: 160 }).notNull(),
  totalPrice: money("total_price"),
  compatibilityStatus: varchar("compatibility_status", { length: 20 }).notNull().default("verify"),
  shareCode: varchar("share_code", { length: 20 }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const pcBuildItems = pgTable("pc_build_items", {
  id: id(),
  pcBuildId: uuid("pc_build_id").notNull().references(() => pcBuilds.id, { onDelete: "cascade" }),
  productId: uuid("product_id").notNull().references(() => products.id),
  componentType: varchar("component_type", { length: 20 }).notNull(),
  quantity: integer("quantity").notNull().default(1),
  priceSnapshot: money("price_snapshot"),
});

/* ───────────── After-sales ───────────── */
export const warrantyClaims = pgTable(
  "warranty_claims",
  {
    id: id(),
    claimNumber: varchar("claim_number", { length: 30 }).notNull(),
    orderItemId: uuid("order_item_id").notNull().references(() => orderItems.id),
    userId: uuid("user_id").notNull().references(() => users.id),
    serialNumber: varchar("serial_number", { length: 100 }).notNull(),
    issueDescription: text("issue_description").notNull(),
    claimStatus: varchar("claim_status", { length: 30 }).notNull().default("submitted"),
    inspectionNotes: text("inspection_notes"),
    resolutionNotes: text("resolution_notes"),
    submittedAt: timestamp("submitted_at", { withTimezone: true }).notNull().defaultNow(),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  },
  (t) => [uniqueIndex("claims_number_uq").on(t.claimNumber)],
);

export const warrantyClaimAttachments = pgTable("warranty_claim_attachments", {
  id: id(),
  warrantyClaimId: uuid("warranty_claim_id").notNull().references(() => warrantyClaims.id, { onDelete: "cascade" }),
  fileUrl: text("file_url").notNull(),
  fileType: varchar("file_type", { length: 80 }),
});

export const supportTickets = pgTable("support_tickets", {
  id: id(),
  userId: uuid("user_id").references(() => users.id),
  guestName: varchar("guest_name", { length: 160 }),
  guestEmail: varchar("guest_email", { length: 255 }),
  subject: varchar("subject", { length: 255 }).notNull(),
  description: text("description").notNull(),
  priority: varchar("priority", { length: 10 }).notNull().default("normal"),
  status: varchar("status", { length: 20 }).notNull().default("open"),
  createdAt: createdAt(),
});

export const supportMessages = pgTable(
  "support_messages",
  {
    id: id(),
    ticketId: uuid("ticket_id").notNull().references(() => supportTickets.id, { onDelete: "cascade" }),
    senderId: uuid("sender_id").references(() => users.id),
    message: text("message").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("support_messages_ticket_idx").on(t.ticketId)],
);

/* ───────────── POS ───────────── */
export const posSales = pgTable(
  "pos_sales",
  {
    id: id(),
    receiptNumber: varchar("receipt_number", { length: 30 }).notNull(),
    storeId: uuid("store_id").notNull().references(() => stores.id),
    cashierId: uuid("cashier_id").references(() => users.id),
    customerId: uuid("customer_id").references(() => users.id),
    subtotal: money("subtotal"),
    discountTotal: money("discount_total"),
    totalAmount: money("total_amount"),
    paymentMethod: varchar("payment_method", { length: 20 }).notNull().default("cash"),
    saleStatus: varchar("sale_status", { length: 20 }).notNull().default("completed"), // completed | returned
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("pos_receipt_uq").on(t.receiptNumber)],
);

export const posSaleItems = pgTable("pos_sale_items", {
  id: id(),
  posSaleId: uuid("pos_sale_id").notNull().references(() => posSales.id, { onDelete: "cascade" }),
  productId: uuid("product_id").notNull().references(() => products.id),
  quantity: integer("quantity").notNull(),
  unitPrice: money("unit_price"),
  costSnapshot: money("cost_snapshot"),
  lineTotal: money("line_total"),
});

/* ───────────── Platform ───────────── */
export const notifications = pgTable("notifications", {
  id: id(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
  title: varchar("title", { length: 200 }).notNull(),
  message: text("message").notNull(),
  notificationType: varchar("notification_type", { length: 30 }).notNull().default("info"),
  readAt: timestamp("read_at", { withTimezone: true }),
  createdAt: createdAt(),
});

export const adminActivityLogs = pgTable("admin_activity_logs", {
  id: id(),
  userId: uuid("user_id").references(() => users.id),
  action: varchar("action", { length: 120 }).notNull(),
  entityType: varchar("entity_type", { length: 60 }),
  entityId: varchar("entity_id", { length: 80 }),
  ipAddress: varchar("ip_address", { length: 60 }),
  createdAt: createdAt(),
});

export const siteContent = pgTable("site_content", {
  key: varchar("key", { length: 80 }).primaryKey(),
  value: text("value").notNull(),
  updatedAt: updatedAt(),
});

export const newsletterSubscribers = pgTable(
  "newsletter_subscribers",
  {
    id: id(),
    email: varchar("email", { length: 255 }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("newsletter_email_uq").on(t.email)],
);
