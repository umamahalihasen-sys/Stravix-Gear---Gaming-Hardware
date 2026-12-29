import { sql } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { db } from "./index";
import * as S from "./schema";
import { CATS, BRANDS, BRAND_DOMAINS, CONTENT, DESC } from "./seed-data";
import { PRODUCTS } from "./seed-products";
import { CAT_IMG, imagesFor, logoFor } from "./seed-images";

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const daysAgo = (n: number) => new Date(Date.now() - n * 86400_000);
const daysAhead = (n: number) => new Date(Date.now() + n * 86400_000);

/* Deterministic pseudo-random so reseeds look the same */
let _s = 20261221;
const rnd = () => (_s = (_s * 1103515245 + 12345) % 2147483648) / 2147483648;
const pick = <T>(a: T[]): T => a[Math.floor(rnd() * a.length)];
const ri = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));

const CUSTOMERS: [string, string, string, string, string, string][] = [
  ["Dilan Jayawardena", "customer@example.com", "+94771234567", "Nugegoda", "Colombo", "10250"],
  ["Nimal Perera", "nimal@example.com", "+94770000011", "Kandy", "Kandy", "20000"],
  ["Ayesha Fernando", "ayesha@example.com", "+94770000012", "Galle", "Galle", "80000"],
  ["Kasun Silva", "kasun@example.com", "+94770000013", "Negombo", "Gampaha", "11500"],
  ["Sanduni Rathnayake", "sanduni@example.com", "+94770000014", "Matara", "Matara", "81000"],
  ["Mohammed Fairoz", "fairoz@example.com", "+94770000015", "Kurunegala", "Kurunegala", "60000"],
  ["Tharindu Bandara", "tharindu@example.com", "+94770000016", "Kandy", "Kandy", "20000"],
  ["Ishara Wickramasinghe", "ishara@example.com", "+94770000017", "Colombo 05", "Colombo", "00500"],
  ["Priyantha Perera", "priyantha@pererait.lk", "+94770000018", "Colombo 04", "Colombo", "00400"],
  ["Ruwan Jayasuriya", "ruwan@techsource.lk", "+94770000019", "Kelaniya", "Gampaha", "11600"],
];

const POOL = [
  "CPU-003", "GPU-001", "RAM-001", "SSD-001", "MB-002", "PSU-001", "CASE-002", "MON-001",
  "PER-002", "NET-001", "CPU-005", "SSD-003", "PER-001", "COOL-002", "SYS-001", "GPU-005",
  "RAM-002", "HDD-001", "MON-002", "PER-003", "GPU-007", "CPU-007", "SSD-005", "PSU-006",
  "CASE-006", "NET-005", "PER-006", "RAM-006", "MB-008", "SYS-002", "GPU-011", "MON-008",
];

const REVIEW_TEXTS = [
  "Excellent product, arrived well packed and works perfectly.",
  "Great price compared to other shops. Genuine warranty card included.",
  "Fast delivery to Kandy and the staff gave great technical advice.",
  "Runs cool and quiet. Highly recommended for builds.",
  "Perfect for my gaming setup — very happy with the purchase.",
  "Bought two for our office. Both arrived next day, no issues at all.",
  "Good value for money. The showroom team helped me choose the right part.",
  "Installed and working flawlessly with my B650 board. Recommended.",
  "Solid build quality. Slightly louder than expected under full load.",
  "Islandwide delivery took two days to Matara. Packaging was secure.",
  "Cheapest genuine stock I found in Sri Lanka. Will order again.",
  "Warranty card was valid and activated without any hassle.",
  "Plug and play, no drivers needed. Exactly as described.",
  "The team answered all my compatibility questions before I bought.",
  "Been using it for a month now — stable and fast. No regrets.",
];

const CHAINS: Record<string, string[]> = {
  pending: ["pending"],
  confirmed: ["pending", "confirmed"],
  processing: ["pending", "confirmed", "processing"],
  ready_for_pickup: ["pending", "confirmed", "processing", "ready_for_pickup"],
  shipped: ["pending", "confirmed", "processing", "shipped"],
  out_for_delivery: ["pending", "confirmed", "processing", "shipped", "out_for_delivery"],
  delivered: ["pending", "confirmed", "processing", "shipped", "out_for_delivery", "delivered"],
  cancelled: ["pending", "cancelled"],
  refunded: ["pending", "confirmed", "processing", "shipped", "out_for_delivery", "delivered", "refunded"],
};
const PICKUP_CHAINS = ["pending", "confirmed", "processing", "ready_for_pickup", "delivered"];
const COURIERS = ["Domex", "Webxpress", "SL Post Express"];

export async function seedIfEmpty() {
  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(777001)`);
    const [{ n }] = (await tx.execute(sql`select count(*)::int as n from roles`)).rows as { n: number }[];
    if (n > 0) return;
    console.log("[seed] Seeding Stravix Gear demo data…");

    // ── Roles ──
    const roleDefs: [string, string][] = [
      ["customer", "Shopper"], ["administrator", "Full system access"], ["inventory_manager", "Stock, suppliers & transfers"],
      ["sales_manager", "Orders, quotations & promotions"], ["support_officer", "Tickets & warranty"], ["cashier", "Showroom POS"],
    ];
    const roleRows = await tx.insert(S.roles).values(roleDefs.map(([name, description]) => ({ name, description }))).returning();
    const roleId = (nm: string) => roleRows.find((r) => r.name === nm)!.id;

    // ── Stores ──
    const [showroom, warehouse] = await tx.insert(S.stores).values([
      { name: "Main Showroom — Colombo 03", storeType: "showroom", address: "No. 128, Galle Road, Colombo 03", phone: "+94 11 234 5678", openingHours: "Mon–Sat 9:30–19:00 · Sun 10:00–16:00" },
      { name: "Central Warehouse — Peliyagoda", storeType: "warehouse", address: "Industrial Zone, Peliyagoda", phone: "+94 11 234 5679", openingHours: "Mon–Fri 8:30–17:30" },
    ]).returning();

    // ── Users ──
    const h = (p: string) => bcrypt.hashSync(p, 12);
    const mk = async (fullName: string, email: string, pw: string, role: string, phone: string) => {
      const [u] = await tx.insert(S.users).values({ fullName, email, phone, passwordHash: h(pw), emailVerifiedAt: new Date(), createdAt: daysAgo(150) }).returning();
      await tx.insert(S.userRoles).values({ userId: u.id, roleId: roleId(role) });
      return u;
    };
    await mk("Stravix Admin", "admin@stravixgear.lk", "Admin@12345", "administrator", "+94771000001");
    const invMgr = await mk("Inventory Manager", "inventory@stravixgear.lk", "Staff@12345", "inventory_manager", "+94771000002");
    await mk("Sales Manager", "sales@stravixgear.lk", "Staff@12345", "sales_manager", "+94771000003");
    const support = await mk("Support Officer", "support@stravixgear.lk", "Staff@12345", "support_officer", "+94771000004");
    const cashier = await mk("Showroom Cashier", "cashier@stravixgear.lk", "Staff@12345", "cashier", "+94771000005");
    const custs: Awaited<ReturnType<typeof mk>>[] = [];
    for (const [i, [name, email, phone, city, district, postal]] of CUSTOMERS.entries()) {
      const u = await mk(name, email, i === 0 ? "Customer@123" : "Customer@123", "customer", phone);
      await tx.insert(S.addresses).values({ userId: u.id, recipientName: name, phone, addressLine1: `${ri(10, 200)}/${ri(1, 99)}, ${pick(["Lake Road", "Station Road", "Main Street", "Temple Road", "Galle Road", "Kandy Road"])}`, city, district, postalCode: postal, isDefault: true });
      custs.push(u);
    }
    const cust = custs[0];

    // ── Categories (with images) ──
    const catId: Record<string, string> = {};
    for (const [i, [name, s, kids]] of CATS.entries()) {
      const [p] = await tx.insert(S.categories).values({ name, slug: s, displayOrder: i, description: `Shop ${name} from top brands.`, imageUrl: CAT_IMG[s]?.[0] ?? null }).returning();
      catId[s] = p.id;
      for (const [j, [kn, ks]] of kids.entries()) {
        const [c] = await tx.insert(S.categories).values({ name: kn, slug: ks, parentId: p.id, displayOrder: j, imageUrl: CAT_IMG[ks]?.[0] ?? CAT_IMG[s]?.[0] ?? null }).returning();
        catId[ks] = c.id;
      }
    }
    const brandRows = await tx.insert(S.brands).values(BRANDS.map((name) => ({ name, slug: slug(name), logoUrl: logoFor(name, BRAND_DOMAINS[name]), description: `${name} products available at Stravix Gear.` }))).returning();
    const brandId = (nm: string) => brandRows.find((b) => b.name === nm)!.id;

    // ── Products + specs + images + inventory ──
    const prodRows: { id: string; sku: string; price: number; cost: number; name: string }[] = [];
    for (const [i, [sku, name, brand, cat, price, orig, warranty, specs, feat]] of PRODUCTS.entries()) {
      const cost = Math.round(price * 0.86);
      const [p] = await tx.insert(S.products).values({
        sku, barcode: `47900${String(1000 + i).padStart(5, "0")}`, name, slug: `${slug(name)}-${sku.toLowerCase()}`, modelNumber: sku.replace("-", ""),
        description: DESC(name, cat.replace(/-/g, " ")), brandId: brandId(brand), categoryId: catId[cat],
        costPrice: String(cost), sellingPrice: String(price), originalPrice: orig ? String(orig) : null,
        warrantyMonths: warranty, warrantyTerms: `${warranty} months manufacturer warranty from date of purchase. Covers manufacturing defects only.`,
        verificationStatus: "needs_review",
        imageStatus: "verified",
        imageSourceUrl: `/images/products/${sku}/01-main.svg`,
        isFeatured: !!feat, soldCount: 0, createdAt: daysAgo((PRODUCTS.length - i) % 60),
      }).returning();
      prodRows.push({ id: p.id, sku, price, cost, name });
      for (const [k, v] of Object.entries(specs)) {
        const m = v.match(/^([\d.x]+)\s?(W|mm|GB|MHz|MB\/s|Hz|GHz|in|g|Mbps|ms)$/);
        await tx.insert(S.productSpecifications).values({ productId: p.id, specificationName: k, specificationValue: v, specificationUnit: m ? m[2] : null });
      }
      for (const [k, url] of imagesFor(sku, cat).entries()) {
        await tx
          .insert(S.productImages)
          .values({ productId: p.id, imageUrl: url, altText: name, displayOrder: k, status: "approved", source: "seed" });
      }
      const out = sku === "GPU-003" || sku === "CPU-006", low = sku === "GPU-004" || sku === "PSU-004" || sku === "GPU-009";
      const sQty = out ? 0 : low ? 1 : 2 + (i % 5), wQty = out ? 0 : low ? 1 : 4 + ((i * 3) % 9);
      await tx.insert(S.inventory).values([
        { productId: p.id, storeId: showroom.id, quantityOnHand: sQty, lowStockThreshold: 2 },
        { productId: p.id, storeId: warehouse.id, quantityOnHand: wQty, lowStockThreshold: 3 },
      ]);
      await tx.insert(S.stockMovements).values([
        { productId: p.id, storeId: showroom.id, movementType: "purchase_in", quantity: sQty, note: "Opening stock", performedBy: invMgr.id },
        { productId: p.id, storeId: warehouse.id, movementType: "purchase_in", quantity: wQty, note: "Opening stock", performedBy: invMgr.id },
      ]);
    }
    const P = (sku: string) => prodRows.find((p) => p.sku === sku)!;

    // ── Suppliers ──
    const sups = await tx.insert(S.suppliers).values([
      { supplierName: "Ingram Micro Lanka", contactPerson: "Ravi Kumar", email: "orders@ingram.example", phone: "+94112000111", address: "Colombo 02" },
      { supplierName: "Redington Distribution", contactPerson: "S. Mendis", email: "sales@redington.example", phone: "+94112000222", address: "Colombo 10" },
      { supplierName: "Sphere Edusions (Pvt) Ltd", contactPerson: "Nadeesha P.", email: "sales@sphere.example", phone: "+94112000333", address: "Colombo 07" },
    ]).returning();
    const supLinks: [number, string, string, number][] = [[0, "CPU-001", "IM-I5-13400F", 58000], [1, "GPU-001", "RD-4060", 110000], [0, "GPU-002", "IM-4070S", 224000], [2, "RAM-001", "SE-VEN32D5", 49000], [2, "SSD-001", "SE-980P1T", 39500], [1, "MB-002", "RD-B650TOM", 73000], [0, "MON-001", "IM-27GP850", 111000], [2, "CASE-002", "SE-LAN216", 36500], [1, "PSU-001", "RD-RM750E", 46000], [0, "SYS-001", "IM-SG-PHANTOM", 362000]];
    await tx.insert(S.supplierProducts).values(supLinks.map(([si, sku, ss, pp]) => ({ supplierId: sups[si].id, productId: P(sku).id, supplierSku: ss, purchasePrice: String(pp) })));

    // ── Coupons + CMS content ──
    await tx.insert(S.coupons).values([
      { code: "WELCOME10", description: "10% off your first order", discountType: "percent", discountValue: "10", minimumOrder: "10000", usageLimit: 500, expiryDate: daysAhead(180) },
      { code: "GAMER5000", description: "Rs. 5,000 off orders over Rs. 75,000", discountType: "fixed", discountValue: "5000", minimumOrder: "75000", usageLimit: 200, expiryDate: daysAhead(90) },
      { code: "XMAS20", description: "20% off orders over Rs. 50,000 — festive offer", discountType: "percent", discountValue: "20", minimumOrder: "50000", usageLimit: 100, expiryDate: daysAhead(30) },
      { code: "FREESHIP", description: "Free islandwide delivery on any order", discountType: "fixed", discountValue: "450", minimumOrder: "0", usageLimit: 1000, expiryDate: daysAhead(365) },
    ]);
    for (const [key, value] of Object.entries(CONTENT)) await tx.insert(S.siteContent).values({ key, value });

    // ── Orders ──
    const orderItemMap = new Map<string, string>(); // `${userId}|${sku}` → orderItemId
    const claimable: { id: string; userId: string; sku: string }[] = [];
    let seq = 1;
    const mkOrder = async (
      daysBack: number, customer: typeof cust, skus: [string, number][], status: string,
      pay: string, payStatus: string, method = "home_delivery", stockState = "fulfilled", coupon?: string,
    ) => {
      const items = skus.map(([s, q]) => ({ p: P(s), q }));
      const sub = items.reduce((a, it) => a + it.p.price * it.q, 0);
      let discount = 0, fee = method === "home_delivery" && sub < 50000 ? 450 : 0;
      if (coupon === "WELCOME10" && sub >= 10000) discount = Math.round(sub * 0.1);
      if (coupon === "GAMER5000" && sub >= 75000) discount = 5000;
      if (coupon === "XMAS20" && sub >= 50000) discount = Math.round(sub * 0.2);
      if (coupon === "FREESHIP") { fee = 0; discount = 0; }
      const dt = daysAgo(daysBack);
      const [o] = await tx.insert(S.orders).values({
        orderNumber: `SG-${dt.toISOString().slice(0, 10).replace(/-/g, "")}-S${String(seq++).padStart(4, "0")}`,
        userId: customer.id, deliveryMethod: method, pickupStoreId: method === "home_delivery" ? null : showroom.id,
        pickupReference: method === "home_delivery" ? null : `PU-${2000 + seq}`,
        customerName: customer.fullName, customerEmail: customer.email, customerPhone: customer.phone ?? "+94770000000",
        shippingAddress: `${ri(10, 200)}/${ri(1, 99)}, ${pick(["Lake Road", "Station Road", "Main Street", "Temple Road"])}`,
        shippingCity: pick(["Colombo", "Kandy", "Galle", "Negombo", "Matara"]), shippingDistrict: pick(["Colombo", "Kandy", "Gampaha", "Galle", "Matara"]),
        shippingPostalCode: pick(["10250", "20000", "80000", "11500", "81000"]),
        couponCode: coupon ?? null, subtotal: String(sub), discountTotal: String(discount), deliveryFee: String(fee),
        totalAmount: String(sub - discount + fee), paymentMethod: pay, paymentStatus: payStatus, orderStatus: status,
        stockState, reservationExpiresAt: payStatus === "pending" ? new Date(Date.now() + 20 * 3600_000) : null,
        createdAt: dt, updatedAt: dt,
      }).returning();
      for (const it of items) {
        const [oi] = await tx.insert(S.orderItems).values({
          orderId: o.id, productId: it.p.id, productNameSnapshot: it.p.name, skuSnapshot: it.p.sku,
          unitPrice: String(it.p.price), costSnapshot: String(it.p.cost), quantity: it.q,
          warrantyMonthsSnapshot: PRODUCTS.find((x) => x[0] === it.p.sku)?.[6] ?? 12,
          lineTotal: String(it.p.price * it.q), reservations: [{ storeId: warehouse.id, qty: it.q }],
        }).returning();
        const key = `${customer.id}|${it.p.sku}`;
        if (!orderItemMap.has(key)) orderItemMap.set(key, oi.id);
        if (["delivered", "shipped", "out_for_delivery"].includes(status) && claimable.length < 40) claimable.push({ id: oi.id, userId: customer.id, sku: it.p.sku });
        if (stockState === "reserved") await tx.execute(sql`update inventory set quantity_reserved = quantity_reserved + ${it.q} where product_id=${it.p.id}::uuid and store_id=${warehouse.id}::uuid`);
      }
      const chain = method === "home_delivery" ? (CHAINS[status] ?? ["pending"]) : (status === "delivered" ? PICKUP_CHAINS : (CHAINS[status] ?? ["pending"]));
      await tx.insert(S.orderStatusHistory).values(chain.map((st, i) => ({
        orderId: o.id, status: st, note: st === "pending" ? "Order placed" : `Status → ${st.replace(/_/g, " ")}`,
        changedBy: i === 0 ? null : invMgr.id, createdAt: new Date(dt.getTime() + (i + 1) * 5 * 3600_000),
      })));
      const [payRow] = await tx.insert(S.payments).values({
        orderId: o.id, paymentMethod: pay, amount: String(sub - discount + fee), paymentStatus: payStatus,
        paidAt: payStatus === "paid" ? dt : null, gatewayReference: payStatus === "paid" && pay === "card" ? `SBX${seq}00${ri(10, 99)}` : null, createdAt: dt,
      }).returning();
      if (payStatus === "paid" && pay === "card") {
        await tx.insert(S.paymentEvents).values({ paymentId: payRow.id, eventReference: `EVT-${o.orderNumber}`, eventType: "status_update", verificationStatus: "verified", payload: { order: o.orderNumber, amount: sub - discount + fee }, receivedAt: dt });
      }
      if (["shipped", "out_for_delivery", "delivered"].includes(status)) {
        const courier = pick(COURIERS);
        await tx.insert(S.shipments).values({
          orderId: o.id, courierName: courier, trackingNumber: `${courier.split(" ")[0].slice(0, 3).toUpperCase()}${100000 + seq * 37}`,
          shippingStatus: status, shippedAt: new Date(dt.getTime() + 8 * 3600_000),
          deliveredAt: status === "delivered" ? new Date(dt.getTime() + 40 * 3600_000) : null,
        });
      }
      return o;
    };

    // Historic delivered orders across ~12 months, spread over all customers
    for (let k = 0; k < 26; k++) {
      const customer = custs[k % custs.length];
      const a = POOL[k % POOL.length], b = POOL[(k * 7 + 3) % POOL.length], c = k % 4 === 0 ? POOL[(k * 5 + 11) % POOL.length] : null;
      const skus: [string, number][] = [[a, ri(1, 2)], [b, 1], ...(c && c !== a && c !== b ? ([[c, 1]] as [string, number][]) : [])];
      const coupon = k % 6 === 0 ? pick(["WELCOME10", "GAMER5000", "XMAS20"]) : undefined;
      await mkOrder(12 + k * 13, customer, skus, "delivered", k % 3 === 0 ? "bank_transfer" : k % 5 === 0 ? "cod" : "card", "paid",
        k % 4 === 0 ? "store_pickup" : "home_delivery", "fulfilled", coupon);
    }
    // Recent activity in every remaining state
    await mkOrder(2, custs[1], [["MON-002", 1], ["PER-003", 1]], "shipped", "card", "paid");
    await mkOrder(1, custs[2], [["GPU-007", 1]], "out_for_delivery", "card", "paid");
    await mkOrder(3, custs[3], [["SYS-002", 2]], "processing", "card", "paid");
    await mkOrder(1, custs[4], [["RAM-006", 2], ["SSD-006", 1]], "confirmed", "bank_transfer", "pending");
    await mkOrder(0, cust, [["SSD-004", 2], ["RAM-002", 1]], "pending", "card", "pending", "home_delivery", "reserved");
    await mkOrder(0, custs[5], [["PER-003", 1]], "ready_for_pickup", "card", "paid", "store_pickup", "reserved");
    await mkOrder(0, custs[6], [["GPU-011", 1], ["PSU-006", 1]], "confirmed", "cod", "pending", "home_delivery", "reserved");
    await mkOrder(20, custs[7], [["CASE-008", 1]], "cancelled", "card", "refunded");
    await mkOrder(40, custs[8], [["MON-006", 3]], "refunded", "bank_transfer", "refunded");
    await mkOrder(6, custs[9], [["CPU-008", 1]], "cancelled", "card", "failed", "home_delivery", "released");

    // ── POS showroom sales ──
    for (let k = 0; k < 30; k++) {
      const sku = POOL[(k * 3) % POOL.length], p = P(sku), dt = daysAgo(2 + k * 12), qty = ri(1, 2);
      const disc = k % 7 === 0 ? Math.round(p.price * qty * 0.05) : 0;
      const [sale] = await tx.insert(S.posSales).values({
        receiptNumber: `RC-${dt.toISOString().slice(0, 10).replace(/-/g, "")}-P${String(k + 1).padStart(4, "0")}`,
        storeId: showroom.id, cashierId: k % 3 === 0 ? cashier.id : invMgr.id, customerId: k % 4 === 0 ? pick(custs).id : null,
        subtotal: String(p.price * qty), discountTotal: String(disc), totalAmount: String(p.price * qty - disc),
        paymentMethod: pick(["cash", "card", "local_wallet"]), saleStatus: k === 11 || k === 24 ? "returned" : "completed", createdAt: dt,
      }).returning();
      await tx.insert(S.posSaleItems).values({ posSaleId: sale.id, productId: p.id, quantity: qty, unitPrice: String(p.price), costSnapshot: String(p.cost), lineTotal: String(p.price * qty) });
      await tx.insert(S.stockMovements).values({ productId: p.id, storeId: showroom.id, movementType: "sale_pos", quantity: -qty, referenceType: "pos_sale", referenceId: sale.receiptNumber, performedBy: sale.cashierId, note: `Receipt ${sale.receiptNumber}` });
    }

    // ── Reviews (linked to real purchases where possible) ──
    for (let k = 0; k < 36; k++) {
      const customer = custs[k % custs.length];
      const sku = POOL[(k * 5 + 2) % POOL.length];
      await tx.insert(S.productReviews).values({
        userId: customer.id, productId: P(sku).id, orderItemId: orderItemMap.get(`${customer.id}|${sku}`) ?? null,
        rating: k % 9 === 0 ? 3 : k % 4 === 0 ? 4 : 5, reviewText: REVIEW_TEXTS[k % REVIEW_TEXTS.length],
        createdAt: daysAgo(ri(3, 300)),
      });
    }

    // ── Quotations ──
    const mkQuotation = async (num: string, custIdx: number | null, name: string, email: string, phone: string, business: string | null, status: string, lines: [string, number, number][], req: string, loc: string, notes?: string) => {
      const sub = lines.reduce((a, [, q, up]) => a + up * q, 0);
      const [q] = await tx.insert(S.quotations).values({
        quotationNumber: num, userId: custIdx === null ? null : custs[custIdx].id, customerName: name, customerEmail: email, customerPhone: phone,
        businessName: business, deliveryLocation: loc, requirements: req, status,
        subtotal: String(sub), totalAmount: String(sub), validUntil: daysAhead(14), notes: notes ?? null, createdAt: daysAgo(ri(2, 60)),
      }).returning();
      await tx.insert(S.quotationItems).values(lines.map(([sku, qty, up]) => ({ quotationId: q.id, productId: P(sku).id, description: P(sku).name, quantity: qty, unitPrice: String(up), lineTotal: String(up * qty) })));
      return q;
    };
    await mkQuotation("QT-DEMO-0001", 0, cust.fullName, cust.email, "+94771234567", "Jayawardena Associates", "requested", [["SYS-002", 10, 145000]], "10 office desktops with Windows 11 Pro licences.", "Nugegoda");
    await mkQuotation("QT-DEMO-0002", 9, "Ruwan Jayasuriya", "ruwan@techsource.lk", "+94770000019", "TechSource (Pvt) Ltd", "quoted", [["SYS-006", 20, 455000], ["MON-008", 20, 31500], ["PER-012", 20, 20500]], "Monthly supply of esports lab PCs for a training institute.", "Kelaniya", "Volume pricing applied — valid 14 days.");
    await mkQuotation("QT-DEMO-0003", 8, "Priyantha Perera", "priyantha@pererait.lk", "+94770000018", "Perera IT Solutions", "sent", [["MON-004", 15, 44500], ["PER-007", 15, 23500], ["NET-005", 3, 31500]], "Fit-out for a new office floor — monitors, keyboards and Wi-Fi.", "Colombo 04");
    await mkQuotation("QT-DEMO-0004", 1, "Nimal Perera", "nimal@example.com", "+94770000011", null, "approved", [["SYS-003", 3, 715000]], "Three video-editing workstations for a media company.", "Kandy");
    await mkQuotation("QT-DEMO-0005", 2, "Ayesha Fernando", "ayesha@example.com", "+94770000012", null, "rejected", [["GPU-004", 5, 775000]], "Five top-end GPUs for a crypto experiment.", "Galle", "Declined — credit limit exceeded.");
    const q6 = await mkQuotation("QT-DEMO-0006", 3, "Kasun Silva", "kasun@example.com", "+94770000013", "Silva Gaming Cafe", "converted", [["SYS-001", 6, 375000], ["MON-002", 6, 50500]], "Six gaming rigs for a new cafe in Negombo.", "Negombo");
    await mkQuotation("QT-DEMO-0007", null, "Lanka Soft Solutions", "purchasing@lankasoft.lk", "+94115550100", "Lanka Soft Solutions (Pvt) Ltd", "requested", [["RAM-009", 40, 14900]], "Bulk memory kits for staff desktop refresh.", "Colombo 03");
    await mkQuotation("QT-DEMO-0008", 4, "Sanduni Rathnayake", "sanduni@example.com", "+94770000014", null, "quoted", [["MON-005", 2, 182000], ["PER-001", 2, 56000]], "Two high-refresh monitor + mouse combos.", "Matara");
    // Link the converted quotation to a real delivered order
    const convOrder = await tx.select().from(S.orders).where(sql`order_status = 'delivered' limit 1`);
    if (convOrder.length) {
      await tx.execute(sql`update orders set quotation_id = ${q6.id}::uuid where id = ${convOrder[0].id}::uuid`);
      await tx.execute(sql`update quotations set converted_order_id = ${convOrder[0].id}::uuid where id = ${q6.id}::uuid`);
    }

    // ── Warranty claims ──
    const claimStatuses = ["submitted", "under_review", "approved", "rejected", "awaiting_inspection", "repair_in_progress", "resolved"];
    for (let k = 0; k < Math.min(7, claimable.length); k++) {
      const item = claimable[k];
      const st = claimStatuses[k];
      await tx.insert(S.warrantyClaims).values({
        claimNumber: `WC-${daysAgo(5 + k * 9).toISOString().slice(0, 10).replace(/-/g, "")}-${String(k + 1).padStart(4, "0")}`,
        orderItemId: item.id, userId: item.userId, serialNumber: `SN-${ri(1000, 9999)}-${ri(1000, 9999)}`,
        issueDescription: pick([
          "Device intermittently fails to power on after a few hours of use.",
          "Screen shows random flickering at 144Hz after a month of use.",
          "Fan makes a loud grinding noise under load.",
          "Unit stopped being detected by the system after a power surge.",
          "One memory channel is not detected; system boots with reduced performance.",
          "Bluetooth and Wi-Fi stopped working after the last update.",
        ]),
        claimStatus: st,
        inspectionNotes: ["awaiting_inspection", "repair_in_progress", "resolved"].includes(st) ? "Unit received at service centre; bench-tested and fault confirmed." : null,
        resolutionNotes: st === "resolved" ? "Repaired under warranty and returned to customer." : st === "rejected" ? "Physical liquid damage found — outside warranty terms." : null,
        submittedAt: daysAgo(5 + k * 9), resolvedAt: st === "resolved" ? daysAgo(2) : null,
      });
    }

    // ── Support tickets + messages ──
    const ticketDefs: [string, string, string, string][] = [
      ["Help choosing a PSU for RTX 4070 SUPER", "Which PSU wattage would you recommend for a Ryzen 7 + 4070 SUPER build?", "normal", "open"],
      ["Delivery to Jaffna?", "Do you deliver to Jaffna and how long does it usually take?", "low", "closed"],
      ["Order SG-20260105-S0007 not updated", "The tracking has not updated for three days. Can you check?", "high", "open"],
      ["Warranty invoice copy needed", "I need a duplicate invoice for warranty claim at the service centre.", "normal", "closed"],
      ["Bulk order enquiry for cafe", "We need 12 headsets and 12 mice — can you do a package price?", "normal", "open"],
      ["RAM compatibility question", "Is CL30 DDR5-6000 stable on B650 boards or should I take CL36?", "low", "closed"],
      ["Faulty mouse scroll wheel", "Scroll wheel jumps randomly after two months. What is the process?", "urgent", "open"],
    ];
    for (const [k, [subject, desc, priority, status]] of ticketDefs.entries()) {
      const author = custs[k % custs.length];
      const [t] = await tx.insert(S.supportTickets).values({ userId: author.id, subject, description: desc, priority, status, createdAt: daysAgo(1 + k * 4) }).returning();
      await tx.insert(S.supportMessages).values({ ticketId: t.id, senderId: author.id, message: desc, createdAt: daysAgo(1 + k * 4) });
      if (status === "closed") await tx.insert(S.supportMessages).values({ ticketId: t.id, senderId: support.id, message: "Thanks for reaching out — this has been resolved. Let us know if anything else comes up!", createdAt: daysAgo(1 + k * 4 - 0.5) });
    }

    // ── Saved PC builds ──
    const builds: [string, string, [string, string, number][]][] = [
      ["Stream Rig 2026", "compatible", [["cpu", "CPU-004", 1], ["motherboard", "MB-002", 1], ["ram", "RAM-001", 1], ["gpu", "GPU-002", 1], ["storage", "SSD-001", 1], ["psu", "PSU-001", 1], ["case", "CASE-002", 1], ["cooler", "COOL-001", 1], ["fans", "FAN-001", 1]]],
      ["Budget Starter (needs fixes)", "incompatible", [["cpu", "CPU-005", 1], ["motherboard", "MB-001", 1], ["ram", "RAM-002", 1], ["storage", "SSD-004", 1], ["psu", "PSU-003", 1], ["case", "CASE-004", 1]]],
      ["Office Refresh", "verify", [["cpu", "CPU-007", 1], ["motherboard", "MB-006", 1], ["ram", "RAM-008", 1], ["storage", "SSD-006", 1], ["psu", "PSU-005", 1], ["case", "CASE-008", 1]]],
    ];
    for (const [k, [name, compat, items]] of builds.entries()) {
      const total = items.reduce((a, [, sku, q]) => a + P(sku).price * q, 0);
      const [b] = await tx.insert(S.pcBuilds).values({ userId: cust.id, buildName: name, totalPrice: String(total), compatibilityStatus: compat, shareCode: `BLD-${1000 + k}`, createdAt: daysAgo(3 + k * 6) }).returning();
      await tx.insert(S.pcBuildItems).values(items.map(([type, sku, q]) => ({ pcBuildId: b.id, productId: P(sku).id, componentType: type, quantity: q, priceSnapshot: String(P(sku).price) })));
    }

    // ── Wishlists ──
    for (const u of custs.slice(0, 6)) {
      for (const sku of [POOL[ri(0, POOL.length - 1)], POOL[ri(0, POOL.length - 1)], POOL[ri(0, POOL.length - 1)]]) {
        await tx.insert(S.wishlists).values({ userId: u.id, productId: P(sku).id }).onConflictDoNothing();
      }
    }

    // ── Active demo cart ──
    const [cart] = await tx.insert(S.carts).values({ userId: cust.id, couponCode: "WELCOME10" }).returning();
    await tx.insert(S.cartItems).values([{ cartId: cart.id, productId: P("GPU-002").id, quantity: 1 }, { cartId: cart.id, productId: P("RAM-001").id, quantity: 2 }]);

    // ── Stock transfers ──
    const [t1] = await tx.insert(S.stockTransfers).values({ sourceStoreId: warehouse.id, destinationStoreId: showroom.id, status: "completed", createdBy: invMgr.id, createdAt: daysAgo(9) }).returning();
    const t1Items: [string, number][] = [["GPU-001", 2], ["RAM-001", 4], ["SSD-001", 3]];
    await tx.insert(S.stockTransferItems).values(t1Items.map(([sku, quantity]) => ({ transferId: t1.id, productId: P(sku).id, quantity })));
    const [t2] = await tx.insert(S.stockTransfers).values({ sourceStoreId: warehouse.id, destinationStoreId: showroom.id, status: "pending", createdBy: invMgr.id, createdAt: daysAgo(1) }).returning();
    await tx.insert(S.stockTransferItems).values([{ transferId: t2.id, productId: P("CASE-005").id, quantity: 2 }]);
    for (const [sku, quantity] of t1Items) {
      await tx.execute(sql`update inventory set quantity_on_hand = quantity_on_hand + ${quantity} where product_id=${P(sku).id}::uuid and store_id=${showroom.id}::uuid`);
      await tx.execute(sql`update inventory set quantity_on_hand = greatest(quantity_on_hand - ${quantity}, 0) where product_id=${P(sku).id}::uuid and store_id=${warehouse.id}::uuid`);
    }

    // ── Newsletter subscribers ──
    const nlNames = ["chamika", "nadeesha", "kasun", "ihshan", "madhawa", "thilini", "ranuka", "dinesh", "savini", "amila", "bimath", "chathura", "dilruk", "esandi", "gihan", "hashini", "isansa", "jayani", "kavindu", "lochana"];
    await tx.insert(S.newsletterSubscribers).values(nlNames.map((nm, i) => ({ email: `${nm}${i % 3 ? "" : i}@gmail.com`, createdAt: daysAgo(ri(1, 90)) })));

    // ── Notifications ──
    const notifDefs: [string, string, string, boolean][] = [
      ["New order received", "Order SG recent — card payment verified. Ready for processing.", "order", false],
      ["Low stock alert", "ASUS TUF RTX 4090 OC is down to 1 unit across stores.", "stock", false],
      ["New quotation request", "QT-DEMO-0001 — 10 office desktops from Jayawardena Associates.", "quote", false],
      ["New warranty claim", "A warranty claim was submitted and awaits review.", "claim", false],
      ["Payment received", "Bank transfer verified for a recent order.", "order", true],
      ["New support ticket", "Priority: urgent — faulty mouse scroll wheel.", "ticket", false],
      ["Stock transfer completed", "Warehouse → Showroom transfer #1 completed by inventory manager.", "stock", true],
      ["Weekly sales summary", "Revenue is up 18% compared to last week.", "info", true],
      ["New customer registered", "A new customer account was created and verified.", "info", true],
      ["Quotation converted", "An approved quotation was converted into an order.", "quote", false],
    ];
    const adminUser = (await tx.select().from(S.users).where(sql`email = 'admin@stravixgear.lk'`))[0];
    await tx.insert(S.notifications).values(notifDefs.map(([title, message, type, read]) => ({ userId: adminUser.id, title, message, notificationType: type, readAt: read ? daysAgo(1) : null, createdAt: daysAgo(ri(0, 3)) })));

    // ── Admin activity log ──
    const actions: [string, string][] = [
      ["product.update", "product"], ["inventory.adjust", "product"], ["order.status_update", "order"],
      ["quotation.quote", "quotation"], ["warranty.review", "warranty_claim"], ["coupon.create", "coupon"],
      ["content.update", "site_content"], ["user.role_update", "user"], ["report.export", "report"],
      ["pos.return", "pos_sale"], ["product.create", "product"], ["inventory.transfer", "stock_transfer"],
      ["support.reply", "support_ticket"], ["payment.verify", "payment"], ["settings.update", "settings"],
    ];
    await tx.insert(S.adminActivityLogs).values(actions.map(([action, entity], i) => ({ userId: adminUser.id, action, entityType: entity, entityId: String(ri(1, 999)), ipAddress: `127.0.0.1`, createdAt: daysAgo(i % 7) })));

    // ── Realistic sold counts from actual order/POS history ──
    await tx.execute(sql`
      update products p set sold_count =
        coalesce((select sum(oi.quantity) from order_items oi join orders o on o.id = oi.order_id
                  where oi.product_id = p.id and o.order_status in ('delivered','shipped','out_for_delivery','ready_for_pickup','processing','confirmed')), 0)
      + coalesce((select sum(i.quantity) from pos_sale_items i join pos_sales s on s.id = i.pos_sale_id
                  where i.product_id = p.id and s.sale_status = 'completed'), 0);`);

    console.log(`[seed] Done — ${PRODUCTS.length} products, images, orders, POS, quotes, claims, tickets.`);
  });
}

let started: Promise<void> | null = null;
export function ensureSeeded() {
  started ??= seedIfEmpty().catch((e) => { started = null; console.error("[seed] failed", e); });
  return started;
}
