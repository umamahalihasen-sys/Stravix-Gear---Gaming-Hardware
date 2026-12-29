/** Categories, brand domains and CMS content for the demo seed. */

export const CATS: [string, string, [string, string][]][] = [
  ["Processors (CPU)", "processors", [["Intel Core", "intel-core"], ["AMD Ryzen", "amd-ryzen"]]],
  ["Graphics Cards (GPU)", "graphics-cards", [["NVIDIA GeForce", "nvidia-geforce"], ["AMD Radeon", "amd-radeon"]]],
  ["Motherboards", "motherboards", [["Intel Compatible", "mb-intel"], ["AMD Compatible", "mb-amd"], ["ATX", "mb-atx"], ["Micro-ATX", "mb-micro-atx"], ["Mini-ITX", "mb-mini-itx"]]],
  ["Memory (RAM)", "memory-ram", [["DDR4", "ddr4"], ["DDR5", "ddr5"], ["Desktop RAM", "desktop-ram"], ["Laptop RAM", "laptop-ram"]]],
  ["Storage", "storage", [["SATA SSD", "sata-ssd"], ["NVMe SSD", "nvme-ssd"], ["HDD", "hdd"], ["External Storage", "external-storage"]]],
  ["Power Supplies", "power-supplies", [["550W", "psu-550w"], ["650W", "psu-650w"], ["750W", "psu-750w"], ["850W", "psu-850w"], ["1000W and above", "psu-1000w"]]],
  ["Computer Cases", "computer-cases", [["ATX Cases", "case-atx"], ["Micro-ATX Cases", "case-micro-atx"], ["Mini-ITX Cases", "case-mini-itx"]]],
  ["Cooling Systems", "cooling-systems", [["Air Coolers", "air-coolers"], ["Liquid Cooling", "liquid-cooling"], ["Case Fans", "case-fans"]]],
  ["Monitors", "monitors", [["Gaming Monitors", "gaming-monitors"], ["Professional Monitors", "professional-monitors"], ["Office Monitors", "office-monitors"]]],
  ["Peripherals", "peripherals", [["Keyboards", "keyboards"], ["Mice", "mice"], ["Headsets", "headsets"], ["Speakers", "speakers"], ["Mouse Pads", "mouse-pads"], ["Controllers", "controllers"], ["Gaming Chairs", "gaming-chairs"]]],
  ["Networking", "networking", [["Routers", "routers"], ["Switches", "switches"], ["Access Points", "access-points"], ["Network Cables", "network-cables"]]],
  ["Complete Systems", "complete-systems", [["Gaming PCs", "gaming-pcs"], ["Office PCs", "office-pcs"], ["Workstations", "workstations"], ["Mini PCs", "mini-pcs"]]],
];

export const BRANDS = [
  "Intel", "AMD", "ASUS", "MSI", "Gigabyte", "Corsair", "Kingston", "Samsung", "Western Digital",
  "Seagate", "Cooler Master", "NZXT", "Lian Li", "Deepcool", "Noctua", "Seasonic", "Logitech",
  "Razer", "HyperX", "TP-Link", "LG", "BenQ", "Dell", "Crucial", "UGREEN", "Stravix", "Beelink",
  "Sapphire", "ASRock", "G.Skill", "SteelSeries", "NVIDIA", "Sony", "Microsoft", "Secretlab",
];

/** Brand → official domain used for the logo image (Google favicon service). */
export const BRAND_DOMAINS: Record<string, string> = {
  Intel: "intel.com", AMD: "amd.com", ASUS: "asus.com", MSI: "msi.com", Gigabyte: "gigabyte.com",
  Corsair: "corsair.com", Kingston: "kingston.com", Samsung: "samsung.com", "Western Digital": "wd.com",
  Seagate: "seagate.com", "Cooler Master": "coolermaster.com", NZXT: "nzxt.com", "Lian Li": "lian-li.com",
  Deepcool: "deepcool.com", Noctua: "noctua.at", Seasonic: "seasonic.com", Logitech: "logitech.com",
  Razer: "razer.com", HyperX: "hyperx.com", "TP-Link": "tp-link.com", LG: "lg.com", BenQ: "benq.com",
  Dell: "dell.com", Crucial: "crucial.com", UGREEN: "ugreen.com", Beelink: "beelink.com",
  Sapphire: "sapphiretech.com", ASRock: "asrock.com", "G.Skill": "gskill.com", SteelSeries: "steelseries.com",
  NVIDIA: "nvidia.com", Sony: "sony.com", Microsoft: "microsoft.com", Secretlab: "secretlab.co",
};

export const DESC = (n: string, c: string) =>
  `${n} is genuine, brand-new stock with official local warranty cover. Specs are listed for PC-builder compatibility checks, and every unit is inspected by the ${c} team at Stravix Gear before it leaves our warehouse. Choose islandwide courier delivery or same-day Click & Collect from the Colombo showroom.`;

export const CONTENT: Record<string, string> = {
  json_announcements: JSON.stringify(["🚚 Free islandwide delivery on orders over Rs. 50,000", "⚡ Click & Collect from our Colombo showroom — ready in 2 hours", "🎮 Ryzen 7 7800X3D and RTX 40 SUPER series now in stock", "🛡️ Genuine products with official warranty support"]),
  json_faq: JSON.stringify([
    { q: "Are your products genuine?", a: "Yes. Every product is sourced from authorised distributors and carries the manufacturer's or distributor's warranty." },
    { q: "How long does delivery take?", a: "Colombo and suburbs: 1–2 working days. Other districts: 2–4 working days via our courier partners." },
    { q: "Can I collect my order from the showroom?", a: "Yes. Choose Store Pickup or Click & Collect at checkout. We reserve your items and notify you with a pickup reference once ready." },
    { q: "How do I claim warranty?", a: "Sign in, open Account → Warranty claims, select the purchased item, enter the serial number and describe the issue. Our support team will review it within 1–2 working days." },
    { q: "Which payment methods do you accept?", a: "Online card payments (Visa/Mastercard), bank transfer, and Cash on Delivery for eligible home-delivery orders. We never store card numbers." },
    { q: "Can I get a quotation for bulk or corporate purchases?", a: "Absolutely — use the Quotation Request page. Our sales team will prepare a priced quotation, usually within one working day." },
  ]),
  about_story: "Stravix Gear began as a small hardware counter in Colombo, serving local gamers and builders who wanted genuine parts and honest advice. Today we operate a showroom, a central warehouse and this online store on a single live inventory — so what you see online is what is on our shelves.",
  about_mission: "To make genuine, high-performance computer hardware accessible to every Sri Lankan builder, gamer and business — backed by real technical expertise and dependable after-sales support.",
  about_vision: "To be Sri Lanka's most trusted destination for gaming and computing technology, online and in-store.",
  about_values: "Authenticity · Transparent pricing · Technical honesty · Fast, dependable service · Long-term warranty care",
  policy_shipping: "Islandwide delivery by trusted courier partners.\n\nDelivery fee: Rs. 450 per order (free for orders over Rs. 50,000).\nColombo & suburbs: 1–2 working days. Other districts: 2–4 working days.\nYou will receive a tracking number by email once your order ships. Click & Collect orders are ready for pickup within 2 working hours during opening hours.",
  policy_return: "Unopened products in original packaging may be returned within 7 days of delivery for exchange or store credit.\n\nOpened or installed components are covered by the manufacturer warranty rather than the return policy. Custom-built systems and special-order items are non-returnable unless faulty.\nReturns can be processed at our showroom or arranged via customer support.",
  policy_refund: "Approved refunds are issued to the original payment method within 7–14 working days. Bank-transfer and COD refunds are paid by bank transfer to an account you nominate. Delivery fees are non-refundable unless the return is due to our error.",
  policy_warranty: "All products carry the warranty period shown on the product page (e.g. 12–120 months depending on the product). Warranty covers manufacturing defects and does not cover physical damage, liquid damage, burnt components, unauthorised modification or removal of serial/warranty seals.\n\nTo claim, submit a warranty claim from your account with your order number, serial number and photographs of the issue. Products may need to be inspected at our service centre. Resolution may be repair, replacement or refund at the manufacturer's discretion.",
  policy_privacy: "We collect only the information needed to process your orders and provide support: name, contact details, delivery address and order history. We never store full card numbers or CVV codes — card payments are processed by our PCI-compliant payment partner. We do not sell personal data. You can request account deletion by contacting support.",
  policy_terms: "By using this website and placing orders you agree to these terms. Prices are in Sri Lankan Rupees (LKR) and may change without notice until an order is confirmed. Stock is reserved when you place an order; unpaid online orders are released after the reservation window. We reserve the right to cancel orders in case of pricing errors or suspected fraud.",
};
