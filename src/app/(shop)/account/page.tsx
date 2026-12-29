import Link from "next/link";
import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { sql, eq, desc } from "drizzle-orm";
import { db } from "@/db";
import { addresses, orders, pcBuilds, quotations, supportTickets, notifications } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { q, listProducts } from "@/lib/catalog";
import { signFile } from "@/lib/services";
import { lkr, fmtDate, label } from "@/lib/utils";
import { PageTitle, StatusBadge, Empty, ProductGrid } from "@/components/common";
import { LogoutButton, ApiButton } from "@/components/client";
import { ProfileForm, PasswordForm, AddressForm, SupportForm, SupportTicketThread } from "@/components/forms";

export const metadata = { title: "My Account" };

const TABS: [string, string][] = [
  ["dashboard", "Dashboard"],
  ["profile", "Personal information"],
  ["password", "Change password"],
  ["orders", "Order history"],
  ["wishlist", "Wishlist"],
  ["addresses", "Saved addresses"],
  ["builds", "PC builds"],
  ["quotations", "Quotations"],
  ["warranty", "Warranty claims"],
  ["support", "Support requests"],
  ["invoices", "Invoices"],
];

function DataTable({ children }: { children: ReactNode }) {
  return (
    <div className="card overflow-x-auto">
      <table className="w-full">{children}</table>
    </div>
  );
}

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const s = await getSession();
  if (!s) redirect("/login?next=/account");
  const tab = (await searchParams).tab ?? "dashboard";
  let body: ReactNode = null;

  if (tab === "dashboard") {
    const [o, recent, n] = await Promise.all([
      q<{ orders: number; spent: number; open: number }>(
        sql`select count(*)::int as orders, coalesce(sum(total_amount) filter (where payment_status='paid'),0)::float as spent, count(*) filter (where order_status not in ('delivered','cancelled','refunded'))::int as open from orders where user_id=${s.id}::uuid`,
      ),
      db.select().from(orders).where(eq(orders.userId, s.id)).orderBy(desc(orders.createdAt)).limit(4),
      db.select().from(notifications).where(eq(notifications.userId, s.id)).orderBy(desc(notifications.createdAt)).limit(5),
    ]);
    body = (
      <div className="grid gap-5">
        <div className="grid sm:grid-cols-3 gap-4">
          {[
            ["Orders", o[0].orders],
            ["Active orders", o[0].open],
            ["Total spent", lkr(o[0].spent)],
          ].map(([l, v]) => (
            <div key={l as string} className="card p-5">
              <p className="label">{l}</p>
              <p className="text-2xl font-bold mono">{v}</p>
            </div>
          ))}
        </div>
        <div className="grid md:grid-cols-2 gap-5">
          <div className="card p-5">
            <h3 className="font-semibold mb-3">Recent orders</h3>
            {recent.length ? (
              <ul className="grid gap-2 text-sm">
                {recent.map((r) => (
                  <li key={r.id} className="flex justify-between gap-2">
                    <Link className="mono text-accent hover:underline" href={`/order-tracking?order=${r.orderNumber}`}>
                      {r.orderNumber}
                    </Link>
                    <StatusBadge status={r.orderStatus} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-mute">No orders yet.</p>
            )}
          </div>
          <div className="card p-5">
            <h3 className="font-semibold mb-3">Notifications</h3>
            {n.length ? (
              <ul className="grid gap-2 text-sm">
                {n.map((x) => (
                  <li key={x.id}>
                    <p className="font-medium">{x.title}</p>
                    <p className="text-xs text-mute">
                      {x.message} · {fmtDate(x.createdAt)}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-mute">Nothing new.</p>
            )}
          </div>
        </div>
      </div>
    );
  } else if (tab === "profile") {
    body = <ProfileForm name={s.fullName} phone={s.phone ?? ""} />;
  } else if (tab === "password") {
    body = <PasswordForm />;
  } else if (tab === "orders" || tab === "invoices") {
    const rows = await db.select().from(orders).where(eq(orders.userId, s.id)).orderBy(desc(orders.createdAt));
    body = rows.length ? (
      <DataTable>
        <thead>
          <tr>
            <th className="th">Order</th>
            <th className="th">Date</th>
            <th className="th">Status</th>
            <th className="th">Payment</th>
            <th className="th text-right">Total</th>
            <th className="th" />
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="td mono">{r.orderNumber}</td>
              <td className="td">{fmtDate(r.createdAt)}</td>
              <td className="td">
                <StatusBadge status={r.orderStatus} />
              </td>
              <td className="td">
                <StatusBadge status={r.paymentStatus} />
              </td>
              <td className="td text-right mono">{lkr(r.totalAmount)}</td>
              <td className="td text-right">
                <Link className="btn btn-ghost btn-sm" href={tab === "orders" ? `/order-tracking?order=${r.orderNumber}` : `/invoice/${r.orderNumber}`}>
                  {tab === "orders" ? "Track" : "Invoice"}
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </DataTable>
    ) : (
      <Empty title="No orders yet" action={<Link href="/products" className="btn btn-primary">Start shopping</Link>} />
    );
  } else if (tab === "wishlist") {
    const ids = (await q<{ id: string }>(sql`select product_id as id from wishlists where user_id=${s.id}::uuid`)).map((r) => r.id);
    body = ids.length ? (
      <ProductGrid items={(await listProducts({ ids, pageSize: 48 })).items} wished={ids} />
    ) : (
      <Empty title="Your wishlist is empty" text="Tap the heart on any product to save it here." />
    );
  } else if (tab === "addresses") {
    const rows = await db.select().from(addresses).where(eq(addresses.userId, s.id));
    body = (
      <div className="grid gap-4">
        <div className="grid md:grid-cols-2 gap-3">
          {rows.map((a) => (
            <div key={a.id} className="card p-4 text-sm flex justify-between gap-3">
              <div>
                <p className="font-medium">
                  {a.recipientName} {a.isDefault && <span className="badge !text-accent">Default</span>}
                </p>
                <p className="text-mute">
                  {a.addressLine1}, {a.city}, {a.district} {a.postalCode}
                  <br />
                  {a.phone}
                </p>
              </div>
              <ApiButton
                className="text-xs text-mute hover:text-bad h-fit"
                confirm="Delete this address?"
                path={`account/addresses/${a.id}`}
                method="DELETE"
              >
                Delete
              </ApiButton>
            </div>
          ))}
        </div>
        <AddressForm />
      </div>
    );
  } else if (tab === "builds") {
    const rows = await db.select().from(pcBuilds).where(eq(pcBuilds.userId, s.id)).orderBy(desc(pcBuilds.updatedAt));
    body = rows.length ? (
      <div className="grid md:grid-cols-2 gap-3">
        {rows.map((b) => (
          <div key={b.id} className="card p-4 grid gap-2">
            <div className="flex justify-between gap-2">
              <h3 className="font-semibold">{b.buildName}</h3>
              <StatusBadge status={b.compatibilityStatus} />
            </div>
            <p className="mono text-accent">{lkr(b.totalPrice)}</p>
            <div className="flex flex-wrap gap-2">
              <Link className="btn btn-ghost btn-sm" href={`/pc-builder?build=${b.id}`}>
                Edit
              </Link>
              <Link className="btn btn-ghost btn-sm" href={`/pc-builder?build=${b.shareCode}`}>
                Share view
              </Link>
              <ApiButton className="btn btn-danger btn-sm" confirm="Delete this build?" path={`pc-builder/builds/${b.id}`} method="DELETE">
                Delete
              </ApiButton>
            </div>
          </div>
        ))}
      </div>
    ) : (
      <Empty title="No saved builds" action={<Link href="/pc-builder" className="btn btn-primary">Open PC Builder</Link>} />
    );
  } else if (tab === "quotations") {
    const rows = await db.select().from(quotations).where(eq(quotations.userId, s.id)).orderBy(desc(quotations.createdAt));
    body = rows.length ? (
      <div className="grid gap-3">
        {rows.map((r) => (
          <div key={r.id} className="card p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="mono">{r.quotationNumber}</p>
              <p className="text-xs text-mute">
                {fmtDate(r.createdAt)} · {Number(r.totalAmount) > 0 ? lkr(r.totalAmount) : "Awaiting pricing"}
                {r.validUntil ? ` · valid until ${fmtDate(r.validUntil)}` : ""}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge status={r.status} />
              {["sent", "quoted"].includes(r.status) && (
                <>
                  <ApiButton
                    className="btn btn-primary btn-sm"
                    path={`quotations/${r.id}/respond`}
                    body={{ approve: true }}
                    success="Quotation approved"
                  >
                    Approve
                  </ApiButton>
                  <ApiButton
                    className="btn btn-ghost btn-sm"
                    confirm="Reject this quotation?"
                    path={`quotations/${r.id}/respond`}
                    body={{ approve: false }}
                  >
                    Reject
                  </ApiButton>
                </>
              )}
            </div>
          </div>
        ))}
        <Link href="/quotation" className="btn btn-ghost w-fit">
          New request
        </Link>
      </div>
    ) : (
      <Empty title="No quotations" action={<Link href="/quotation" className="btn btn-primary">Request a quotation</Link>} />
    );
  } else if (tab === "warranty") {
    const rows = await q<{
      id: string;
      claim_number: string;
      claim_status: string;
      product: string;
      submitted_at: Date;
      inspection_notes: string | null;
      resolution_notes: string | null;
    }>(
      sql`select c.id, c.claim_number, c.claim_status, oi.product_name_snapshot as product, c.submitted_at, c.inspection_notes, c.resolution_notes from warranty_claims c join order_items oi on oi.id=c.order_item_id where c.user_id=${s.id}::uuid order by c.submitted_at desc`,
    );
    const att = rows.length
      ? await q<{ warranty_claim_id: string; file_url: string; file_type: string }>(
          sql`select warranty_claim_id, file_url, file_type from warranty_claim_attachments where warranty_claim_id in (${sql.join(rows.map((r) => sql`${r.id}::uuid`), sql`, `)})`,
        )
      : [];
    body = (
      <div className="grid gap-3">
        <Link href="/warranty" className="btn btn-primary w-fit">
          New warranty claim
        </Link>
        {rows.map((r) => (
          <div key={r.id} className="card p-4 grid gap-1 text-sm">
            <div className="flex justify-between">
              <span className="mono">{r.claim_number}</span>
              <StatusBadge status={r.claim_status} />
            </div>
            <p className="font-medium">{r.product}</p>
            <p className="text-xs text-mute">Submitted {fmtDate(r.submitted_at)}</p>
            {r.inspection_notes && (
              <p className="text-xs">
                <b>Inspection:</b> {r.inspection_notes}
              </p>
            )}
            {r.resolution_notes && (
              <p className="text-xs">
                <b>Resolution:</b> {r.resolution_notes}
              </p>
            )}
            <div className="flex gap-2 flex-wrap">
              {att
                .filter((a) => a.warranty_claim_id === r.id)
                .map((a, i) => (
                  <a key={i} className="text-xs text-accent hover:underline" href={signFile(a.file_url)} target="_blank" rel="noopener noreferrer">
                    Attachment {i + 1}
                  </a>
                ))}
            </div>
          </div>
        ))}
        {!rows.length && <Empty title="No warranty claims" />}
      </div>
    );
  } else if (tab === "support") {
    const rows = await db
      .select()
      .from(supportTickets)
      .where(eq(supportTickets.userId, s.id))
      .orderBy(desc(supportTickets.createdAt));
    const msgs = rows.length
      ? await q<{
          id: string;
          ticket_id: string;
          sender_id: string | null;
          sender_name: string | null;
          message: string;
          created_at: Date;
        }>(sql`
          select m.id, m.ticket_id, m.sender_id, u.full_name as sender_name, m.message, m.created_at
          from support_messages m
          left join users u on u.id = m.sender_id
          where m.ticket_id in (${sql.join(rows.map((r) => sql`${r.id}::uuid`), sql`, `)})
          order by m.created_at asc
        `)
      : [];
    body = (
      <div className="grid gap-4">
        {rows.map((t) => {
          const tMsgs = msgs
            .filter((m) => m.ticket_id === t.id)
            .map((m) => ({
              id: m.id,
              message: m.message,
              createdAt: new Date(m.created_at).toISOString(),
              senderId: m.sender_id,
              senderName: m.sender_name,
              isOwn: m.sender_id === s.id,
            }));
          return (
            <div key={t.id} className="card p-4 text-sm">
              <div className="flex flex-wrap justify-between gap-2">
                <div>
                  <p className="font-semibold">{t.subject}</p>
                  <p className="text-xs text-mute">Opened {fmtDate(t.createdAt, true)}</p>
                </div>
                <StatusBadge status={t.status} />
              </div>
              <SupportTicketThread ticketId={t.id} status={t.status} description={t.description} initialMessages={tMsgs} />
            </div>
          );
        })}
        <h3 className="font-semibold mt-2">Open a new support request</h3>
        <SupportForm user={{ name: s.fullName, email: s.email }} />
      </div>
    );
  }

  return (
    <div className="container-x pb-14 pt-6">
      <PageTitle title={`Hello, ${s.fullName.split(" ")[0]}`} sub={s.email} right={<LogoutButton />} />
      <div className="grid lg:grid-cols-[220px_1fr] gap-6 items-start">
        <nav className="card p-2 flex lg:grid overflow-x-auto gap-1" aria-label="Account">
          {TABS.map(([k, l]) => (
            <Link
              key={k}
              href={`/account?tab=${k}`}
              className={`px-3 py-2 rounded-lg text-sm whitespace-nowrap transition ${
                tab === k ? "bg-accent/10 text-accent font-semibold" : "text-mute hover:bg-card2 hover:text-ink"
              }`}
            >
              {l}
            </Link>
          ))}
        </nav>
        <div className="min-w-0">
          <h2 className="font-semibold text-lg mb-4">{label(TABS.find(([k]) => k === tab)?.[1] ?? "")}</h2>
          {body}
        </div>
      </div>
    </div>
  );
}
