import { sql } from "drizzle-orm";
import { guard } from "@/lib/admin-guard";
import { q } from "@/lib/catalog";
import { fmtDate } from "@/lib/utils";
import { PageTitle, StatusBadge } from "@/components/common";
import { TicketReply } from "@/components/admin";

export const metadata = { title: "Support tickets" };

export default async function SupportAdmin() {
  await guard("support");
  const rows = await q<{
    id: string;
    subject: string;
    description: string;
    priority: string;
    status: string;
    created_at: Date;
    who: string;
    email: string | null;
  }>(sql`
    select t.id, t.subject, t.description, t.priority, t.status, t.created_at,
      coalesce(u.full_name, t.guest_name) as who, coalesce(u.email, t.guest_email) as email
    from support_tickets t
    left join users u on u.id = t.user_id
    order by (t.status = 'open') desc, t.created_at desc
    limit 100
  `);

  const msgs = rows.length
    ? await q<{ ticket_id: string; message: string; created_at: Date; staff: string | null }>(sql`
        select m.ticket_id, m.message, m.created_at, u.full_name as staff
        from support_messages m
        left join users u on u.id = m.sender_id
        where m.ticket_id in (${sql.join(rows.map((r) => sql`${r.id}::uuid`), sql`, `)})
        order by m.created_at asc
      `)
    : [];

  return (
    <div>
      <PageTitle title="Support tickets" sub="Customer enquiries and technical assistance" />
      <div className="grid gap-3">
        {rows.map((t) => (
          <div key={t.id} className="card p-4 grid gap-3">
            <div className="flex flex-wrap justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <b className="text-sm">{t.subject}</b>
                <StatusBadge status={t.status} />
                <span className="badge">{t.priority}</span>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-xs text-mute">
                  {t.who} · {t.email} · {fmtDate(t.created_at, true)}
                </span>
                <TicketReply id={t.id} status={t.status} />
              </div>
            </div>
            <p className="text-sm text-mute whitespace-pre-line">{t.description}</p>
            <div className="grid gap-2">
              {msgs
                .filter((m) => m.ticket_id === t.id)
                .map((m, i) => (
                  <p key={i} className="text-sm border-l-2 border-accent pl-3 whitespace-pre-line">
                    <span className="text-xs text-mute">
                      {m.staff ?? "Customer"} · {fmtDate(m.created_at, true)}
                    </span>
                    <br />
                    {m.message}
                  </p>
                ))}
            </div>
          </div>
        ))}
        {!rows.length && <p className="card p-8 text-center text-mute">No tickets.</p>}
      </div>
    </div>
  );
}
