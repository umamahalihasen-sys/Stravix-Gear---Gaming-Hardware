import { sql } from "drizzle-orm";
import { q } from "./catalog";
import { HttpError } from "./auth";

export const REPORTS: Record<string, string> = {
  daily: "Daily sales",
  weekly: "Weekly sales",
  monthly: "Monthly sales",
  annual: "Annual sales",
  products: "Product sales",
  inventory: "Inventory",
  customers: "Customers",
  orders: "Orders",
  payments: "Payments",
  profit: "Profit & margin",
};

const SALES = sql`select created_at, total_amount::float as amount, 'online' as channel from orders where payment_status='paid' and order_status not in ('cancelled','refunded') and deleted_at is null
  union all select created_at, total_amount::float, 'pos' from pos_sales where sale_status='completed'`;

export async function runReport(
  type: string,
  from?: string | null,
  to?: string | null,
): Promise<Record<string, unknown>[]> {
  const f = from ? new Date(from) : new Date(Date.now() - 365 * 86400_000);
  const t = to ? new Date(new Date(to).getTime() + 86400_000) : new Date(Date.now() + 86400_000);
  if (isNaN(f.getTime()) || isNaN(t.getTime())) throw new HttpError(400, "Invalid date range");
  const grain = { daily: "day", weekly: "week", monthly: "month", annual: "year" } as Record<string, string>;
  if (grain[type]) {
    return q(sql`with s as (${SALES}) select to_char(date_trunc(${grain[type]}, created_at), ${type === "annual" ? "YYYY" : type === "monthly" ? "YYYY-MM" : "YYYY-MM-DD"}) as period,
      count(*)::int as transactions, coalesce(sum(amount) filter (where channel='online'),0)::float as online_sales, coalesce(sum(amount) filter (where channel='pos'),0)::float as showroom_sales,
      coalesce(sum(amount),0)::float as total_sales from s where created_at >= ${f} and created_at < ${t} group by 1 order by 1 desc`);
  }
  switch (type) {
    case "products":
      return q(sql`select p.sku, p.name, coalesce(sum(x.qty),0)::int as units_sold, coalesce(sum(x.rev),0)::float as revenue from products p left join (
        select oi.product_id, oi.quantity as qty, oi.line_total as rev from order_items oi join orders o on o.id=oi.order_id where o.payment_status='paid' and o.order_status not in ('cancelled','refunded') and o.created_at >= ${f} and o.created_at < ${t}
        union all select pi.product_id, pi.quantity, pi.line_total from pos_sale_items pi join pos_sales ps on ps.id=pi.pos_sale_id where ps.sale_status='completed' and ps.created_at >= ${f} and ps.created_at < ${t}) x on x.product_id=p.id
        where p.deleted_at is null group by p.id order by revenue desc`);
    case "inventory":
      return q(sql`select p.sku, p.name, s.name as location, i.quantity_on_hand as on_hand, i.quantity_reserved as reserved, (i.quantity_on_hand-i.quantity_reserved) as available, i.low_stock_threshold as threshold,
        case when i.quantity_on_hand-i.quantity_reserved <= 0 then 'OUT' when i.quantity_on_hand-i.quantity_reserved <= i.low_stock_threshold then 'LOW' else 'OK' end as status,
        (i.quantity_on_hand * p.cost_price)::float as stock_value from inventory i join products p on p.id=i.product_id join stores s on s.id=i.store_id where p.deleted_at is null order by p.name, s.name`);
    case "customers":
      return q(sql`select u.full_name, u.email, u.phone, u.account_status as status, u.created_at, count(o.id)::int as orders, coalesce(sum(o.total_amount) filter (where o.payment_status='paid'),0)::float as lifetime_value
        from users u left join orders o on o.user_id=u.id where u.deleted_at is null group by u.id order by lifetime_value desc`);
    case "orders":
      return q(sql`select order_number, created_at, customer_name, customer_email, delivery_method, payment_method, payment_status, order_status, total_amount::float as total from orders where deleted_at is null and created_at >= ${f} and created_at < ${t} order by created_at desc`);
    case "payments":
      return q(sql`select o.order_number, p.payment_method, p.payment_status, p.amount::float as amount, p.gateway_reference, p.paid_at, p.created_at from payments p join orders o on o.id=p.order_id where p.created_at >= ${f} and p.created_at < ${t} order by p.created_at desc`);
    case "profit":
      // Uses historical cost_snapshot for both online orders and POS sales.
      return q(sql`with l as (
        select o.created_at, oi.line_total::float as rev, (oi.cost_snapshot * oi.quantity)::float as cost
        from order_items oi
        join orders o on o.id = oi.order_id
        where o.payment_status = 'paid' and o.order_status not in ('cancelled', 'refunded')
        union all
        select ps.created_at, pi.line_total::float as rev, (case when pi.cost_snapshot > 0 then pi.cost_snapshot else p.cost_price end * pi.quantity)::float as cost
        from pos_sale_items pi
        join pos_sales ps on ps.id = pi.pos_sale_id
        join products p on p.id = pi.product_id
        where ps.sale_status = 'completed')
        select to_char(date_trunc('month', created_at),'YYYY-MM') as month, sum(rev)::float as revenue, sum(cost)::float as cost, (sum(rev)-sum(cost))::float as profit,
        case when sum(rev)>0 then round(((sum(rev)-sum(cost))/sum(rev)*100)::numeric,1) else 0 end::float as margin_pct from l where created_at >= ${f} and created_at < ${t} group by 1 order by 1 desc`);
  }
  throw new HttpError(404, "Unknown report");
}

export async function dashboardStats() {
  const [k] = await q<Record<string, number>>(sql`select
    coalesce((select sum(amount) from (${SALES}) s),0)::float as revenue,
    coalesce((select sum(amount) from (${SALES}) s where created_at >= date_trunc('day', now())),0)::float as today,
    coalesce((select sum(amount) from (${SALES}) s where created_at >= date_trunc('month', now())),0)::float as month,
    (select count(*) from orders where deleted_at is null)::int as orders,
    (select count(*) from orders where order_status='pending' and deleted_at is null)::int as pending,
    (select count(*) from orders where order_status='delivered')::int as completed,
    (select count(*) from users u join user_roles ur on ur.user_id=u.id join roles r on r.id=ur.role_id where r.name='customer' and u.deleted_at is null)::int as customers,
    (select count(*) from products where deleted_at is null)::int as products,
    (select count(*) from quotations where status='requested')::int as quotations,
    (select count(*) from warranty_claims where claim_status in ('submitted','under_review'))::int as claims,
    (select count(*) from support_tickets where status='open')::int as tickets`);
  const stock = await q<{ low: number; out: number }>(sql`select count(*) filter (where avail > 0 and avail <= thr)::int as low, count(*) filter (where avail <= 0)::int as out from (
    select p.id, coalesce(sum(i.quantity_on_hand - i.quantity_reserved),0) as avail, coalesce(max(i.low_stock_threshold),3) as thr from products p left join inventory i on i.product_id=p.id where p.deleted_at is null group by p.id) x`);
  const [monthly, recent, best, alerts, logs, daily] = await Promise.all([
    q<{ m: string; total: number }>(sql`with s as (${SALES}) select to_char(date_trunc('month', created_at),'Mon') as m, sum(amount)::float as total from s where created_at >= date_trunc('month', now()) - interval '5 months' group by date_trunc('month', created_at) order by date_trunc('month', created_at)`),
    q<{ id: string; order_number: string; customer_name: string; total_amount: number; order_status: string; created_at: Date }>(sql`select id, order_number, customer_name, total_amount::float, order_status, created_at from orders where deleted_at is null order by created_at desc limit 6`),
    q<{ name: string; sold_count: number }>(sql`select name, sold_count from products where deleted_at is null order by sold_count desc limit 5`),
    q<{ name: string; store: string; avail: number }>(sql`select p.name, s.name as store, (i.quantity_on_hand-i.quantity_reserved)::int as avail from inventory i join products p on p.id=i.product_id join stores s on s.id=i.store_id where p.deleted_at is null and (i.quantity_on_hand-i.quantity_reserved) <= i.low_stock_threshold order by avail asc limit 6`),
    q<{ action: string; entity_type: string | null; created_at: Date; full_name: string | null }>(sql`select l.action, l.entity_type, l.created_at, u.full_name from admin_activity_logs l left join users u on u.id=l.user_id order by l.created_at desc limit 6`),
    q<{ d: string; total: number }>(sql`with s as (${SALES}) select to_char(date_trunc('day', created_at),'DD Mon') as d, sum(amount)::float as total from s where created_at >= now() - interval '13 days' group by date_trunc('day', created_at) order by date_trunc('day', created_at)`),
  ]);
  return { k, stock: stock[0], monthly, recent, best, alerts, logs, daily };
}
