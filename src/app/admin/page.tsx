import Link from "next/link";
import { guard } from "@/lib/admin-guard";
import { dashboardStats } from "@/lib/reports";
import { lkr, fmtDate } from "@/lib/utils";
import { PageTitle, StatusBadge } from "@/components/common";

function RevenueBars({ data, labelKey }: { data: { total: number; [x: string]: string | number }[]; labelKey: string }) {
  if (!data.length) return <p className="text-sm text-mute py-10 text-center">No sales data yet.</p>;
  const max = Math.max(1, ...data.map((d) => d.total));
  return (
    <div className="flex items-stretch gap-2 h-44" role="img" aria-label="Bar chart of sales totals">
      {data.map((d) => {
        const label = String(d[labelKey]);
        const pct = Math.max(4, Math.round((d.total / max) * 100));
        return (
          <div key={label} className="flex-1 h-full flex flex-col items-center gap-1 min-w-0">
            <span className="text-[10px] mono text-mute truncate w-full text-center">
              {d.total >= 1000 ? `${Math.round(d.total / 1000)}k` : d.total}
            </span>
            {/* Percentage heights need a parent with a resolved height; the relative
                flex track provides one so bars no longer collapse to 0px. */}
            <div className="relative w-full flex-1 min-h-0">
              <div
                className="absolute inset-x-0 bottom-0 rounded-t bg-accent/80 hover:bg-accent transition-colors"
                style={{ height: `${pct}%` }}
                title={`${label}: ${lkr(d.total)}`}
              />
            </div>
            <span className="text-[10px] text-mute truncate w-full text-center">{label}</span>
          </div>
        );
      })}
    </div>
  );
}

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  await guard("dashboard");
  const sp = await searchParams;
  const { k, stock, monthly, daily, recent, best, alerts, logs } = await dashboardStats();
  const primary: [string, string | number, string?][] = [
    ["Total revenue", lkr(k.revenue)],
    ["This month", lkr(k.month)],
    ["Total orders", k.orders, "/admin/orders"],
    ["Customers", k.customers, "/admin/customers"],
  ];
  const secondary: [string, string | number, string?][] = [
    ["Today's revenue", lkr(k.today)],
    ["Pending orders", k.pending, "/admin/orders?status=pending"],
    ["Completed orders", k.completed, "/admin/orders?status=delivered"],
    ["Products", k.products, "/admin/products"],
    ["Low stock", stock.low, "/admin/inventory?filter=low"],
    ["Out of stock", stock.out, "/admin/inventory?filter=out"],
    ["Pending quotations", k.quotations, "/admin/quotations"],
    ["Pending claims", k.claims, "/admin/warranty"],
  ];

  return (
    <div>
      <PageTitle title="Dashboard" sub="Business overview — online and showroom sales combined" />
      {sp.denied && (
        <p className="card !border-warn/40 p-3 text-sm text-warn mb-4">Your role does not have access to that section.</p>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {primary.map(([lbl, v, href]) => {
          const inner = (
            <div className="card p-5 h-full">
              <p className="text-xs font-medium text-mute">{lbl}</p>
              <p className="text-2xl font-bold tracking-tight text-ink tabular-nums mt-1.5">{v}</p>
            </div>
          );
          return href ? (
            <Link key={lbl} href={href} className="card-hover rounded-xl block">
              {inner}
            </Link>
          ) : (
            <div key={lbl}>{inner}</div>
          );
        })}
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-3">
        {secondary.map(([lbl, v, href]) => {
          const inner = (
            <div className="card p-4 h-full">
              <p className="text-xs text-mute">{lbl}</p>
              <p className="text-lg font-semibold text-ink tabular-nums mt-1">{v}</p>
            </div>
          );
          return href ? (
            <Link key={lbl} href={href} className="card-hover rounded-xl block">
              {inner}
            </Link>
          ) : (
            <div key={lbl}>{inner}</div>
          );
        })}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-4 [&>*]:min-w-0">
        <section className="card p-5">
          <h2 className="font-semibold mb-4">Monthly revenue (LKR)</h2>
          <RevenueBars data={monthly} labelKey="m" />
        </section>
        <section className="card p-5">
          <h2 className="font-semibold mb-4">Daily sales — last 14 days</h2>
          <RevenueBars data={daily} labelKey="d" />
        </section>
        <section className="card p-5 overflow-x-auto">
          <div className="flex justify-between mb-3">
            <h2 className="font-semibold">Recent orders</h2>
            <Link className="text-xs text-accent hover:underline" href="/admin/orders">
              All orders
            </Link>
          </div>
          <table className="w-full">
            <tbody>
              {recent.map((o) => (
                <tr key={o.id}>
                  <td className="td">
                    <Link className="mono text-accent hover:underline" href={`/admin/orders/${o.id}`}>
                      {o.order_number}
                    </Link>
                    <p className="text-xs text-mute">{o.customer_name}</p>
                  </td>
                  <td className="td">
                    <StatusBadge status={o.order_status} />
                  </td>
                  <td className="td text-right mono">{lkr(o.total_amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <section className="card p-5">
          <h2 className="font-semibold mb-3">Best-selling products</h2>
          <ol className="grid grid-cols-1 gap-2 text-sm">
            {best.map((b, i) => (
              <li key={b.name} className="flex justify-between gap-3">
                <span className="truncate min-w-0">
                  <span className="text-mute mono mr-2">{i + 1}</span>
                  {b.name}
                </span>
                <span className="mono text-accent shrink-0">{b.sold_count}</span>
              </li>
            ))}
          </ol>
        </section>
        <section className="card p-5">
          <div className="flex justify-between mb-3">
            <h2 className="font-semibold">Inventory alerts</h2>
            <Link className="text-xs text-accent hover:underline" href="/admin/inventory">
              Manage stock
            </Link>
          </div>
          {alerts.length ? (
            <ul className="grid grid-cols-1 gap-2 text-sm">
              {alerts.map((a, i) => (
                <li key={i} className="flex justify-between gap-3">
                  <span className="truncate min-w-0">
                    {a.name} <span className="text-mute text-xs">· {a.store}</span>
                  </span>
                  <span className={`badge shrink-0 ${a.avail <= 0 ? "!text-bad !border-bad/40" : "!text-warn !border-warn/40"}`}>
                    {a.avail <= 0 ? "Out" : `${a.avail} left`}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-mute">All stock levels healthy.</p>
          )}
        </section>
        <section className="card p-5">
          <h2 className="font-semibold mb-3">Recent administrative activity</h2>
          <ul className="grid grid-cols-1 gap-2 text-sm">
            {logs.map((l, i) => (
              <li key={i} className="flex justify-between gap-3">
                <span className="truncate min-w-0">
                  {l.full_name ?? "System"} · <span className="mono text-xs">{l.action}</span>
                </span>
                <span className="text-xs text-mute shrink-0 whitespace-nowrap">{fmtDate(l.created_at, true)}</span>
              </li>
            ))}
            {!logs.length && <li className="text-mute">No activity yet.</li>}
          </ul>
        </section>
      </div>
      <p className="text-xs text-mute mt-4">
        Revenue counts paid, non-cancelled online orders plus completed showroom (POS) sales. Expired unpaid reservations are
        released via <span className="mono">POST /api/cron/release-reservations</span>.
      </p>
    </div>
  );
}
