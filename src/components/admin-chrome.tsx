"use client";
import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  Boxes,
  ShoppingBag,
  Users,
  CreditCard,
  FileText,
  ShieldCheck,
  LifeBuoy,
  ScanLine,
  Globe,
  Tag,
  BarChart3,
  UserCog,
  Layers,
  Images,
  Cpu,
  Menu,
  X,
  ExternalLink,
} from "lucide-react";
import { LogoutButton } from "./client";

type NavItem = [href: string, section: string, label: string, icon: typeof Package];
type NavGroup = { title: string; items: NavItem[] };

const GROUPS: NavGroup[] = [
  {
    title: "Overview",
    items: [["/admin", "dashboard", "Dashboard", LayoutDashboard]],
  },
  {
    title: "Catalogue",
    items: [
      ["/admin/products", "products", "Products", Package],
      ["/admin/images", "products", "Product images", Images],
      ["/admin/catalog", "catalog", "Categories & brands", Layers],
      ["/admin/inventory", "inventory", "Inventory", Boxes],
    ],
  },
  {
    title: "Sales",
    items: [
      ["/admin/orders", "orders", "Orders", ShoppingBag],
      ["/admin/payments", "payments", "Payments", CreditCard],
      ["/admin/quotations", "quotations", "Quotations", FileText],
      ["/admin/pos", "pos", "POS (showroom)", ScanLine],
    ],
  },
  {
    title: "Customers & support",
    items: [
      ["/admin/customers", "customers", "Customers", Users],
      ["/admin/warranty", "warranty", "Warranty", ShieldCheck],
      ["/admin/support", "support", "Support tickets", LifeBuoy],
    ],
  },
  {
    title: "Marketing & website",
    items: [
      ["/admin/promotions", "promotions", "Promotions", Tag],
      ["/admin/content", "content", "Website content", Globe],
    ],
  },
  {
    title: "Insights & team",
    items: [
      ["/admin/reports", "reports", "Reports", BarChart3],
      ["/admin/staff", "staff", "Staff & logs", UserCog],
    ],
  },
];

function Brand() {
  return (
    <Link href="/admin" className="flex items-center gap-2.5 min-w-0">
      <span className="grid place-items-center w-8 h-8 rounded-lg bg-accent text-white shrink-0">
        <Cpu size={17} />
      </span>
      <span className="font-display font-bold tracking-tight text-ink text-[15px] truncate">
        Stravix <span className="text-mute font-medium text-[11px] ml-0.5">Admin</span>
      </span>
    </Link>
  );
}

export function AdminChrome({
  allowed,
  userName,
  roles,
  children,
}: {
  allowed: string[];
  userName: string;
  roles: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const allow = new Set(allowed);
  const groups = GROUPS.map((g) => ({ ...g, items: g.items.filter(([, sec]) => allow.has(sec)) })).filter((g) => g.items.length > 0);

  const isActive = (href: string) => (href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(`${href}/`));

  const [prevPath, setPrevPath] = useState(pathname);
  if (prevPath !== pathname) {
    setPrevPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const nav = (
    <nav aria-label="Admin" className="space-y-4">
      {groups.map((g) => (
        <div key={g.title}>
          <p className="px-3 mb-1.5 text-[11px] font-semibold tracking-wide text-mute/80">{g.title}</p>
          <ul className="grid gap-0.5">
            {g.items.map(([href, , lbl, Icon]) => {
              const active = isActive(href);
              return (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors ${
                      active
                        ? "bg-accent/15 text-white font-semibold"
                        : "text-mute hover:bg-card2 hover:text-ink"
                    }`}
                  >
                    <Icon size={16} className={active ? "text-blue-300" : ""} />
                    <span className="truncate">{lbl}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="admin-shell min-h-screen lg:grid lg:grid-cols-[260px_1fr]">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex flex-col bg-surface border-r border-line sticky top-0 h-screen overflow-y-auto no-print">
        <div className="p-4 border-b border-line">
          <Brand />
          <div className="mt-3 rounded-lg bg-card2 px-3 py-2">
            <p className="text-sm font-medium text-ink truncate">{userName}</p>
            <p className="text-xs text-mute truncate">{roles}</p>
          </div>
        </div>
        <div className="flex-1 p-3">{nav}</div>
        <div className="p-3 flex gap-2 border-t border-line">
          <Link href="/" className="btn btn-ghost btn-sm flex-1">
            <ExternalLink size={13} /> View store
          </Link>
          <LogoutButton className="btn btn-ghost btn-sm" />
        </div>
      </aside>

      {/* Mobile top bar */}
      <div className="lg:hidden sticky top-0 z-40 bg-surface/95 backdrop-blur border-b border-line no-print">
        <div className="flex items-center justify-between gap-3 px-4 h-14">
          <Brand />
          <button
            type="button"
            className="p-2 rounded-lg text-ink hover:bg-card2 transition"
            aria-label="Open admin menu"
            aria-expanded={open}
            aria-controls="admin-mobile-nav"
            onClick={() => setOpen(true)}
          >
            <Menu size={20} />
          </button>
        </div>
      </div>

      {open && (
        <div className="lg:hidden fixed inset-0 z-50" id="admin-mobile-nav" role="dialog" aria-modal="true" aria-label="Admin menu">
          <button type="button" aria-label="Close menu" className="absolute inset-0 bg-black/60" onClick={() => setOpen(false)} />
          <div
            className="absolute left-0 top-0 h-full w-[min(88vw,310px)] bg-surface border-r border-line shadow-2xl flex flex-col slide-in-right"
            onClick={(e) => {
              if ((e.target as HTMLElement).closest("a")) setOpen(false);
            }}
          >
            <div className="flex items-center justify-between gap-3 px-4 h-14 border-b border-line shrink-0">
              <Brand />
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-2 rounded-lg text-mute hover:text-ink hover:bg-card2 transition"
                aria-label="Close menu"
              >
                <X size={20} />
              </button>
            </div>
            <div className="px-4 py-3 border-b border-line text-xs text-mute shrink-0">
              Signed in as <span className="text-ink font-medium">{userName}</span> · {roles}
            </div>
            <div className="flex-1 overflow-y-auto p-3">{nav}</div>
            <div className="p-3 flex gap-2 border-t border-line shrink-0">
              <Link href="/" className="btn btn-ghost btn-sm flex-1">
                <ExternalLink size={13} /> View store
              </Link>
              <LogoutButton className="btn btn-ghost btn-sm" />
            </div>
          </div>
        </div>
      )}

      <main id="main" className="p-4 sm:p-6 lg:p-8 min-w-0">{children}</main>
    </div>
  );
}
