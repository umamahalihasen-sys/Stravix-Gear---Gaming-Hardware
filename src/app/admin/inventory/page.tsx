import { sql } from "drizzle-orm";
import { guard } from "@/lib/admin-guard";
import { db } from "@/db";
import { stores, suppliers } from "@/db/schema";
import { q } from "@/lib/catalog";
import { fmtDate, label } from "@/lib/utils";
import { PageTitle, StatusBadge } from "@/components/common";
import { StockForms, ThresholdInput, SupplierForm, StoreEditor } from "@/components/admin";

export const metadata = { title: "Inventory" };

export default async function InventoryPage({ searchParams }: { searchParams: Promise<{ filter?: string; q?: string }> }) {
  const s = await guard("inventory");
  const sp = await searchParams;
  const like = `%${(sp.q ?? "").replace(/[%_]/g, "")}%`;
  const manage = s.roles.some((r) => ["administrator", "inventory_manager"].includes(r));
  const [st, sup, rows, products, moves, transfers] = await Promise.all([
    db.select().from(stores),
    db.select().from(suppliers),
    q<{ pid: string; sku: string; name: string; sid: string; store: string; on_hand: number; reserved: number; thr: number }>(
      sql`select p.id as pid, p.sku, p.name, s.id as sid, s.name as store, i.quantity_on_hand as on_hand, i.quantity_reserved as reserved, i.low_stock_threshold as thr from inventory i join products p on p.id=i.product_id join stores s on s.id=i.store_id where p.deleted_at is null and (p.name ilike ${like} or p.sku ilike ${like}) order by p.name, s.name`,
    ),
    q<{ id: string; name: string; sku: string }>(sql`select id, name, sku from products where deleted_at is null order by name`),
    q<{ created_at: Date; name: string; store: string; movement_type: string; quantity: number; note: string | null; reference_id: string | null; by: string | null }>(
      sql`select m.created_at, p.name, s.name as store, m.movement_type, m.quantity, m.note, m.reference_id, u.full_name as by from stock_movements m join products p on p.id=m.product_id join stores s on s.id=m.store_id left join users u on u.id=m.performed_by order by m.created_at desc limit 25`,
    ),
    q<{ created_at: Date; src: string; dst: string; status: string; items: string; by: string | null }>(
      sql`select t.created_at, a.name as src, b.name as dst, t.status, (select string_agg(p.name || ' ×' || ti.quantity, ', ') from stock_transfer_items ti join products p on p.id=ti.product_id where ti.transfer_id=t.id) as items, u.full_name as by from stock_transfers t join stores a on a.id=t.source_store_id join stores b on b.id=t.destination_store_id left join users u on u.id=t.created_by order by t.created_at desc limit 8`,
    ),
  ]);

  const agg = new Map<string, { sku: string; name: string; locs: typeof rows }>();
  for (const r of rows) {
    const e = agg.get(r.pid) ?? { sku: r.sku, name: r.name, locs: [] };
    e.locs.push(r);
    agg.set(r.pid, e);
  }
  let list = [...agg.entries()].map(([id, e]) => ({
    id,
    ...e,
    avail: e.locs.reduce((a, l) => a + l.on_hand - l.reserved, 0),
    thr: e.locs.length ? Math.max(...e.locs.map((l) => l.thr)) : 3,
  }));
  if (sp.filter === "low") list = list.filter((p) => p.avail > 0 && p.avail <= p.thr);
  if (sp.filter === "out") list = list.filter((p) => p.avail <= 0);

  return (
    <div className="grid grid-cols-1 gap-8 [&>*]:min-w-0">
      <section>
        <PageTitle title="Inventory" sub="Centralised stock across showroom and warehouse. Available = on hand − reserved." />
        <div className="flex flex-wrap gap-2 mb-4">
          <form className="flex gap-2">
            <input name="q" className="input w-64" placeholder="Search product" defaultValue={sp.q} />
            <button type="submit" className="btn btn-ghost">
              Search
            </button>
          </form>
          {[
            ["", "All"],
            ["low", "Low stock"],
            ["out", "Out of stock"],
          ].map(([k, l]) => (
            <a
              key={k}
              href={`/admin/inventory${k ? `?filter=${k}` : ""}`}
              className={`btn btn-sm self-center ${(sp.filter ?? "") === k ? "btn-primary" : "btn-ghost"}`}
            >
              {l}
            </a>
          ))}
        </div>
        <div className="card overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                <th className="th">Product</th>
                {st.map((x) => (
                  <th key={x.id} className="th text-center">
                    {x.storeType === "showroom" ? "Showroom" : "Warehouse"}
                    <br />
                    <span className="normal-case text-[10px]">on hand / reserved · min</span>
                  </th>
                ))}
                <th className="th text-right">Available</th>
                <th className="th text-center">Alert (all)</th>
                <th className="th">Status</th>
              </tr>
            </thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id}>
                  <td className="td max-w-xs">
                    <p className="truncate font-medium">{p.name}</p>
                    <p className="mono text-[11px] text-mute">{p.sku}</p>
                  </td>
                  {st.map((x) => {
                    const l = p.locs.find((y) => y.sid === x.id);
                    return (
                      <td key={x.id} className="td text-center mono">
                        {l ? (
                          <div className="flex flex-col items-center gap-1">
                            <span>
                              {l.on_hand} / {l.reserved}
                            </span>
                            {manage ? (
                              <ThresholdInput
                                productId={p.id}
                                storeId={l.sid}
                                value={l.thr}
                                labelText={`Low-stock threshold for ${l.store}`}
                              />
                            ) : (
                              <span className="text-[10px] text-mute">min {l.thr}</span>
                            )}
                          </div>
                        ) : (
                          "—"
                        )}
                      </td>
                    );
                  })}
                  <td className={`td text-right mono font-semibold ${p.avail <= 0 ? "text-bad" : p.avail <= p.thr ? "text-warn" : ""}`}>
                    {p.avail}
                  </td>
                  <td className="td text-center">
                    {manage ? (
                      <ThresholdInput
                        productId={p.id}
                        value={p.thr}
                        applyAll
                        labelText={`Set low-stock threshold across all locations for ${p.name}`}
                      />
                    ) : (
                      p.thr
                    )}
                  </td>
                  <td className="td">
                    <StatusBadge status={p.avail <= 0 ? "failed" : p.avail <= p.thr ? "warning" : "completed"} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      {manage && <StockForms products={products} stores={st.map((x) => ({ id: x.id, name: x.name }))} />}
      <div className="grid xl:grid-cols-2 gap-6">
        <section>
          <h2 className="font-semibold mb-3">Stock history</h2>
          <div className="card overflow-x-auto">
            <table className="w-full">
              <tbody>
                {moves.map((m, i) => (
                  <tr key={i}>
                    <td className="td text-xs text-mute whitespace-nowrap">{fmtDate(m.created_at, true)}</td>
                    <td className="td max-w-[200px]">
                      <p className="truncate text-sm">{m.name}</p>
                      <p className="text-[11px] text-mute">
                        {m.store}
                        {m.reference_id ? ` · ${m.reference_id}` : ""}
                      </p>
                    </td>
                    <td className="td text-xs">{label(m.movement_type)}</td>
                    <td className={`td mono text-right ${m.quantity < 0 ? "text-bad" : "text-ok"}`}>
                      {m.quantity > 0 ? "+" : ""}
                      {m.quantity}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section>
          <h2 className="font-semibold mb-3">Recent transfers</h2>
          <div className="card overflow-x-auto">
            <table className="w-full">
              <tbody>
                {transfers.map((t, i) => (
                  <tr key={i}>
                    <td className="td text-xs text-mute whitespace-nowrap">{fmtDate(t.created_at, true)}</td>
                    <td className="td text-sm">
                      {t.src} → {t.dst}
                      <p className="text-[11px] text-mute">
                        {t.items} · {t.by}
                      </p>
                    </td>
                    <td className="td">
                      <StatusBadge status={t.status} />
                    </td>
                  </tr>
                ))}
                {!transfers.length && (
                  <tr>
                    <td className="td text-mute text-center">No transfers yet</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
      <section className="grid lg:grid-cols-2 gap-6">
        <div>
          <h2 className="font-semibold mb-3">Stores &amp; locations</h2>
          <div className="grid gap-2">
            {st.map((x) => (
              <div key={x.id} className="card p-4 flex justify-between gap-3 text-sm">
                <div>
                  <p className="font-medium">
                    {x.name} <StatusBadge status={x.status} />
                  </p>
                  <p className="text-xs text-mute">
                    {x.address} · {x.openingHours}
                  </p>
                </div>
                {manage && (
                  <StoreEditor
                    s={{
                      id: x.id,
                      name: x.name,
                      address: x.address ?? "",
                      phone: x.phone ?? "",
                      openingHours: x.openingHours ?? "",
                      status: x.status,
                    }}
                  />
                )}
              </div>
            ))}
          </div>
        </div>
        <div>
          <div className="flex justify-between mb-3">
            <h2 className="font-semibold">Suppliers</h2>
            {manage && <SupplierForm />}
          </div>
          <div className="grid gap-2">
            {sup.map((x) => (
              <div key={x.id} className="card p-4 text-sm">
                <p className="font-medium">{x.supplierName}</p>
                <p className="text-xs text-mute">
                  {x.contactPerson} · {x.email} · {x.phone}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
