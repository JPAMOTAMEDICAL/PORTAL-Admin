"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ReactNode, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  Brain,
  Building2,
  ClipboardList,
  FileSpreadsheet,
  FileText,
  LayoutDashboard,
  LogOut,
  MapPinned,
  Megaphone,
  Menu,
  Palette,
  Receipt,
  RefreshCw,
  Route,
  Scale,
  Settings2,
  ShieldCheck,
  Truck,
  UserCircle2,
  Users2,
  Wallet,
} from "lucide-react";
import {
  PERMISSIONS,
  applyThemeMode,
  hasAnyPermission,
  loadBranding,
  loadSession,
} from "@/lib/portal";

const SIDEBAR_COLLAPSED_KEY = "jpmwoms_admin_sidebar_collapsed";

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    if (typeof window === "undefined") {
      return false;
    }

    return window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === "1";
  });
  const [branding, setBranding] = useState(() => loadBranding());
  const session = useMemo(() => loadSession(), []);

  useEffect(() => {
    applyThemeMode("light");
    if (typeof window !== "undefined") {
      const syncBranding = () => setBranding(loadBranding());
      window.addEventListener("storage", syncBranding);
      window.addEventListener("jpmwoms-branding-update", syncBranding);
      return () => {
        window.removeEventListener("storage", syncBranding);
        window.removeEventListener("jpmwoms-branding-update", syncBranding);
      };
    }
  }, []);

  function toggleCollapsed() {
    const next = !collapsed;
    setCollapsed(next);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, next ? "1" : "0");
    }
  }

  const groups = [
    {
      title: "Dashboard",
      items: [{ label: "Executive Overview", href: "/admin/dashboard", icon: LayoutDashboard, permissions: [] }],
    },
    {
      title: "Facilities",
      items: [
        {
          label: "All Facilities",
          href: "/admin/facilities",
          icon: Building2,
          permissions: [PERMISSIONS.FACILITIES_VIEW],
        },
        {
          label: "Onboarding Requests",
          href: "/admin/onboarding",
          icon: ClipboardList,
          permissions: [PERMISSIONS.FACILITIES_VIEW],
        },
      ],
    },
    {
      title: "Operations",
      items: [
        { label: "Collections", href: "/admin/collections", icon: Truck, permissions: [PERMISSIONS.COLLECTIONS_VIEW] },
        { label: "Visits", href: "/admin/visits", icon: MapPinned, permissions: [PERMISSIONS.VISITS_VIEW] },
        { label: "Routes", href: "/admin/routes", icon: Route, permissions: [PERMISSIONS.ROUTES_VIEW] },
        { label: "Drivers", href: "/admin/drivers", icon: Users2, permissions: [PERMISSIONS.DRIVERS_VIEW] },
        { label: "Manifests", href: "/admin/manifests", icon: FileText, permissions: [PERMISSIONS.MANIFESTS_VIEW] },
      ],
    },
    {
      title: "Finance",
      items: [
        { label: "Invoices", href: "/admin/invoices", icon: Receipt, permissions: [PERMISSIONS.INVOICES_VIEW] },
        { label: "Payments", href: "/admin/payments", icon: Wallet, permissions: [PERMISSIONS.PAYMENTS_VIEW] },
        { label: "Receipts", href: "/admin/receipts", icon: FileSpreadsheet, permissions: [PERMISSIONS.RECEIPTS_VIEW] },
        {
          label: "Outstanding Balances",
          href: "/admin/outstanding-balances",
          icon: AlertTriangle,
          permissions: [PERMISSIONS.INVOICES_VIEW, PERMISSIONS.PAYMENTS_VIEW],
        },
      ],
    },
    {
      title: "Compliance",
      items: [
        {
          label: "Service Monitoring",
          href: "/admin/service-monitoring",
          icon: ShieldCheck,
          permissions: [PERMISSIONS.REPORTS_OPERATIONAL],
        },
        { label: "Approvals", href: "/admin/approvals", icon: ShieldCheck, permissions: [PERMISSIONS.APPROVALS_VIEW] },
        { label: "Complaints", href: "/admin/complaints", icon: Megaphone, permissions: [PERMISSIONS.COMPLAINTS_VIEW] },
      ],
    },
    {
      title: "Reports",
      items: [
        {
          label: "Reports Home",
          href: "/admin/reports",
          icon: FileSpreadsheet,
          permissions: [PERMISSIONS.REPORTS_DASHBOARD_SUMMARY],
        },
        {
          label: "Daily Reports",
          href: "/admin/reports/daily",
          icon: Activity,
          permissions: [PERMISSIONS.REPORTS_OPERATIONAL],
        },
        {
          label: "Weekly Reports",
          href: "/admin/reports/weekly",
          icon: BarChart3,
          permissions: [PERMISSIONS.REPORTS_OPERATIONAL],
        },
        {
          label: "Monthly Reports",
          href: "/admin/reports/monthly",
          icon: ClipboardList,
          permissions: [PERMISSIONS.REPORTS_OPERATIONAL],
        },
      ],
    },
    {
      title: "AI Center",
      items: [
        {
          label: "AI Intelligence",
          href: "/admin/ai-center",
          icon: Brain,
          permissions: [
            PERMISSIONS.AI_OPTIMIZE_ROUTE,
            PERMISSIONS.AI_PREDICT_WASTE,
            PERMISSIONS.AI_MISSING_COLLECTIONS,
            PERMISSIONS.AI_INVOICE_MONITORING,
            PERMISSIONS.AI_PAYMENT_MONITORING,
            PERMISSIONS.AI_RISK_DETECTION,
            PERMISSIONS.AI_ASSISTANT_DAILY,
            PERMISSIONS.AI_ASSISTANT_WEEKLY,
            PERMISSIONS.AI_ASSISTANT_MONTHLY,
          ],
        },
      ],
    },
    {
      title: "Administration",
      items: [
        { label: "Staff", href: "/admin/staff", icon: Users2, permissions: [PERMISSIONS.USERS_VIEW] },
        {
          label: "Roles",
          href: "/admin/roles",
          icon: UserCircle2,
          permissions: [PERMISSIONS.ACCESS_ROLES_VIEW, PERMISSIONS.ACCESS_PERMISSIONS_VIEW],
        },
        { label: "Settings", href: "/admin/settings", icon: Settings2, permissions: [PERMISSIONS.SETTINGS_VIEW] },
        { label: "Branding", href: "/admin/branding", icon: Palette, permissions: [PERMISSIONS.SETTINGS_VIEW] },
      ],
    },
  ];

  function isActive(href: string) {
    return pathname?.startsWith(href);
  }

  function logout() {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem("jpmwoms_admin_session");
      window.location.href = "/login";
    }
  }

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      <div
        className={`fixed inset-0 z-40 bg-black/40 transition lg:hidden ${
          sidebarOpen ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
        }`}
        onClick={() => setSidebarOpen(false)}
      />

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex h-full flex-col border-r border-white/10 bg-[var(--sidebar)] text-white shadow-2xl transition-all duration-300 ${
          collapsed ? "w-[96px]" : "w-[288px]"
        } ${sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-5">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{branding.systemName}</p>
            {!collapsed ? <p className="truncate text-xs text-slate-400">{branding.companyName}</p> : null}
          </div>
          <button
            className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-white/10 text-slate-300 transition hover:bg-white/5 lg:hidden"
            onClick={() => setSidebarOpen(false)}
            type="button"
            title="Close navigation menu"
            aria-label="Close navigation menu"
          >
            <Menu className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4">
          {groups.map((group) => (
            <div key={group.title} className="mb-5">
              {!collapsed ? (
                <div className="mb-2 px-3 text-xs font-semibold uppercase tracking-[0.22em] text-slate-400">
                  {group.title}
                </div>
              ) : null}
              <div className="space-y-1">
                {group.items.map((item) => (
                  (() => {
                    const allowed = hasAnyPermission(session, item.permissions);
                    return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={`${item.label}: open this section`}
                    aria-label={`${item.label}: open this section`}
                    className={`flex items-center gap-3 rounded-2xl px-3 py-3 text-sm transition ${
                      isActive(item.href) ? "bg-white/12 text-white" : "text-slate-200 hover:bg-white/8 hover:text-white"
                    } ${collapsed ? "justify-center" : ""} ${allowed ? "" : "opacity-70"}`}
                    onClick={() => setSidebarOpen(false)}
                  >
                    <item.icon className="h-4 w-4 shrink-0" />
                    {!collapsed ? <span>{item.label}</span> : null}
                  </Link>
                    );
                  })()
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="border-t border-white/10 px-3 py-4">
          <button
            className={`mb-2 flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left text-sm text-slate-200 transition hover:bg-white/8 hover:text-white ${
              collapsed ? "justify-center" : ""
            }`}
            onClick={logout}
            type="button"
            title="Sign out of the admin portal"
            aria-label="Sign out of the admin portal"
          >
            <LogOut className="h-4 w-4" />
            {!collapsed ? <span>Logout</span> : null}
          </button>
          <button
            className={`hidden w-full items-center gap-3 rounded-2xl border border-white/10 px-3 py-3 text-left text-sm text-slate-300 transition hover:bg-white/5 lg:flex ${
              collapsed ? "justify-center" : ""
            }`}
            onClick={toggleCollapsed}
            type="button"
            title={collapsed ? "Expand sidebar navigation" : "Collapse sidebar navigation"}
            aria-label={collapsed ? "Expand sidebar navigation" : "Collapse sidebar navigation"}
          >
            <RefreshCw className="h-4 w-4" />
            {!collapsed ? <span>Collapse sidebar</span> : null}
          </button>
        </div>
      </aside>

      <div className={`${collapsed ? "lg:pl-[96px]" : "lg:pl-[288px]"} transition-all duration-300`}>
        <div className="mx-auto min-h-screen w-full max-w-[1720px] px-4 py-4 sm:px-6 lg:px-8">
          <div className="mb-4 flex items-center justify-between gap-3">
            <button
              className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-card)] lg:hidden"
              onClick={() => setSidebarOpen(true)}
              type="button"
              title="Open navigation menu"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex-1" />
            <Link className="inline-flex items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--foreground)] transition hover:bg-[var(--surface-muted)]" href="/admin/dashboard" title="Open the admin dashboard overview">
              <LayoutDashboard className="h-4 w-4" />
              <span>Dashboard</span>
            </Link>
            <Link className="inline-flex items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--foreground)] transition hover:bg-[var(--surface-muted)]" href="/" title="Return to the public home page">
              <Activity className="h-4 w-4" />
              <span>Home</span>
            </Link>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
