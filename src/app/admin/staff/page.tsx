import { sql } from "drizzle-orm";
import { guard } from "@/lib/admin-guard";
import { q } from "@/lib/catalog";
import { fmtDate } from "@/lib/utils";
import { PageTitle, StatusBadge } from "@/components/common";
import { StaffForm, RoleEditor } from "@/components/admin";
import { ApiButton } from "@/components/client";

export const metadata = { title: "Staff & activity" };
export default async function StaffPage() {
  const me = await guard("staff");
  const [staff, logs, notes] = await Promise.all([
    q<{ id: string; full_name: string; email: string; account_status: string; roles: string[] }>(sql`select u.id, u.full_name, u.email, u.account_status, array_agg(r.name) as roles from users u join user_roles ur on ur.user_id=u.id join roles r on r.id=ur.role_id where u.deleted_at is null group by u.id having bool_or(r.name <> 'customer') order by u.full_name`),
    q<{ action: string; entity_type: string | null; entity_id: string | null; ip_address: string | null; created_at: Date; full_name: string | null }>(sql`select l.action, l.entity_type, l.entity_id, l.ip_address, l.created_at, u.full_name from admin_activity_logs l left join users u on u.id=l.user_id order by l.created_at desc limit 40`),
    q<{ title: string; message: string; created_at: Date }>(sql`select title, message, created_at from notifications where user_id is null order by created_at desc limit 8`),
  ]);
  return (
    <div className="grid gap-6"><PageTitle title="Employees, roles & activity" sub="Role-based access is enforced on every API request, not just in the menu." />
      <StaffForm />
      <div className="card overflow-x-auto"><table className="w-full"><thead><tr><th className="th">Employee</th><th className="th">Role</th><th className="th">Status</th><th className="th" /></tr></thead><tbody>{staff.map((u) => <tr key={u.id}><td className="td">{u.full_name}<p className="text-xs text-mute">{u.email}</p></td><td className="td"><RoleEditor id={u.id} roles={u.roles} self={u.id === me.id} /></td><td className="td"><StatusBadge status={u.account_status} /></td><td className="td text-right">{u.id !== me.id && <ApiButton className="btn btn-ghost btn-sm" path={`admin/users/${u.id}`} method="PATCH" body={{ accountStatus: u.account_status === "active" ? "suspended" : "active" }} confirm="Change this account's status?">{u.account_status === "active" ? "Suspend" : "Reactivate"}</ApiButton>}</td></tr>)}</tbody></table></div>
      <div className="grid xl:grid-cols-2 gap-6"><section><h2 className="font-semibold mb-2">Admin notifications</h2><div className="card p-4 grid gap-2 text-sm">{notes.map((n, i) => <p key={i}><b>{n.title}</b> <span className="text-mute">— {n.message} · {fmtDate(n.created_at, true)}</span></p>)}{!notes.length && <p className="text-mute">None</p>}</div></section>
        <section><h2 className="font-semibold mb-2">Activity log</h2><div className="card overflow-x-auto"><table className="w-full"><tbody>{logs.map((l, i) => <tr key={i}><td className="td text-xs text-mute whitespace-nowrap">{fmtDate(l.created_at, true)}</td><td className="td text-sm">{l.full_name ?? "System"}</td><td className="td mono text-xs">{l.action}</td><td className="td mono text-[11px] text-mute">{l.ip_address}</td></tr>)}</tbody></table></div></section></div></div>
  );
}
