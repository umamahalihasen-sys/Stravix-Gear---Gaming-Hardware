export const COMPANY = {
  name: "Stravix Gear",
  legal: "Stravix Technologies",
  tagline: "Precision gaming hardware, delivered islandwide.",
  phone: "+94 11 234 5678",
  whatsapp: "94786123764",
  email: "sales@stravixgear.lk",
  address: "No. 128, Galle Road, Colombo 03, Sri Lanka",
  hours: "Mon–Sat 9:30 AM – 7:00 PM · Sun 10:00 AM – 4:00 PM",
};

export const DISTRICTS = [
  "Colombo", "Gampaha", "Kalutara", "Kandy", "Matale", "Nuwara Eliya", "Galle", "Matara", "Hambantota", "Jaffna",
  "Kilinochchi", "Mannar", "Vavuniya", "Mullaitivu", "Batticaloa", "Ampara", "Trincomalee", "Kurunegala", "Puttalam",
  "Anuradhapura", "Polonnaruwa", "Badulla", "Monaragala", "Ratnapura", "Kegalle",
];

export const ORDER_STATUSES = [
  "pending", "confirmed", "processing", "ready_for_pickup", "shipped", "out_for_delivery", "delivered", "cancelled", "refunded",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const WARRANTY_STATUSES = [
  "submitted", "under_review", "approved", "rejected", "awaiting_inspection", "repair_in_progress", "replacement_in_progress", "resolved",
] as const;

export const ROLE_NAMES = ["customer", "administrator", "inventory_manager", "sales_manager", "support_officer", "cashier"] as const;

/** Which staff roles can open which admin section. Administrators can open everything. */
export const SECTION_ROLES: Record<string, string[]> = {
  dashboard: ["inventory_manager", "sales_manager", "support_officer", "cashier"],
  products: ["inventory_manager", "sales_manager"],
  products_write: ["inventory_manager"],
  catalog: ["inventory_manager"],
  inventory: ["inventory_manager", "cashier"],
  orders: ["sales_manager"],
  customers: ["sales_manager", "support_officer"],
  payments: ["sales_manager"],
  quotations: ["sales_manager"],
  warranty: ["support_officer"],
  support: ["support_officer"],
  pos: ["cashier"],
  content: ["sales_manager"],
  promotions: ["sales_manager"],
  reports: ["sales_manager", "inventory_manager"],
  staff: [],
};

export function canAccess(roles: string[], section: string) {
  if (roles.includes("administrator")) return true;
  return (SECTION_ROLES[section] ?? []).some((r) => roles.includes(r));
}

export const DELIVERY = {
  fee: 450,
  freeAbove: 50000,
  reservationMinutes: { card: 60, bank_transfer: 1440, cod: 2880, local_wallet: 60 } as Record<string, number>,
};

export function lkr(n: number | string | null | undefined) {
  const v = Number(n ?? 0);
  return "Rs. " + v.toLocaleString("en-LK", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

export function slugify(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 120);
}

export function label(s: string) {
  return s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function discountPct(price: number, original?: number | null) {
  if (!original || original <= price) return 0;
  return Math.round(((original - price) / original) * 100);
}

export function fmtDate(d: Date | string | null | undefined, withTime = false) {
  if (!d) return "—";
  const dt = new Date(d);
  return dt.toLocaleString(
    "en-GB",
    withTime
      ? { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }
      : { day: "2-digit", month: "short", year: "numeric" },
  );
}

/** Neutralize spreadsheet formula prefixes (CWE-1236) and apply RFC 4180 CSV escaping. */
export function safeCsvCell(value: unknown): string {
  const raw = value instanceof Date ? value.toISOString() : String(value ?? "");
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return /[",\n\r]/.test(neutralized) ? `"${neutralized.replace(/"/g, '""')}"` : neutralized;
}

export function toCsv(rows: Record<string, unknown>[]) {
  if (!rows.length) return "";
  const cols = Object.keys(rows[0]);
  return [cols.map(safeCsvCell).join(","), ...rows.map((r) => cols.map((c) => safeCsvCell(r[c])).join(","))].join("\n");
}

export function isSafeInternalPath(next?: string | null): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) {
    return "/account";
  }
  return next;
}
