import { ROLE_NAMES } from "@/lib/utils";

type RoleName = (typeof ROLE_NAMES)[number];

const descriptions: Record<RoleName, string> = {
  customer: "Shopper",
  administrator: "Full system access",
  inventory_manager: "Stock, suppliers & transfers",
  sales_manager: "Orders, quotations & promotions",
  support_officer: "Tickets & warranty",
  cashier: "Showroom POS",
};

export const ROLE_DEFINITIONS = ROLE_NAMES.map((name) => ({
  name,
  description: descriptions[name],
}));
