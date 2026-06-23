import { ReactNode } from "react";
import { NavLink, Navigate, Outlet } from "react-router-dom";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { Loader2, Users, Calendar, Briefcase, CreditCard, LayoutDashboard, ShieldCheck, FileLock2, Megaphone, Ticket } from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
  { to: "/admin", label: "Vue d'ensemble", icon: LayoutDashboard, end: true },
  { to: "/admin/users", label: "Utilisateurs", icon: Users },
  { to: "/admin/events", label: "Événements", icon: Calendar },
  { to: "/admin/providers", label: "Prestataires", icon: Briefcase },
  { to: "/admin/tickets", label: "Billetterie", icon: Ticket },
  { to: "/admin/ads", label: "Bannières pub", icon: Megaphone },
  { to: "/admin/moderation", label: "Modération", icon: ShieldCheck },
  { to: "/admin/payments", label: "Paiements", icon: CreditCard },
  { to: "/admin/audit", label: "Audit", icon: FileLock2 },
];

export default function AdminLayout({ children }: { children?: ReactNode }) {
  const { isAdmin, loading } = useIsAdmin();

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (!isAdmin) return <Navigate to="/" replace />;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="container mx-auto flex h-14 items-center px-4">
          <h1 className="text-lg font-semibold">Administration</h1>
        </div>
      </header>
      <div className="container mx-auto grid gap-6 px-4 py-6 md:grid-cols-[220px_1fr]">
        <aside>
          <nav className="flex flex-col gap-1">
            {navItems.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors",
                    isActive
                      ? "bg-primary text-primary-foreground"
                      : "hover:bg-muted text-foreground"
                  )
                }
              >
                <Icon className="h-4 w-4" />
                {label}
              </NavLink>
            ))}
          </nav>
        </aside>
        <main>{children ?? <Outlet />}</main>
      </div>
    </div>
  );
}
