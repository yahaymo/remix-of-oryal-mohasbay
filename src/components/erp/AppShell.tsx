import { ConnectionStatus } from "@/components/erp/ConnectionStatus";
import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronDown, KeyRound, LogOut, Menu, Clock, ShieldOff, LayoutDashboard, Zap, Users as UsersIcon, Boxes, Plus, ShoppingCart, Wallet, FileText, CalendarClock, PackagePlus, HandCoins, Factory, CalendarDays, Banknote, type LucideIcon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useMe, useSettings } from "@/hooks/use-me";
import { ROLE_LABELS } from "@/lib/erp/permissions";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { HOME, HOME_ICON, NAV, findNav } from "./nav";
import { NotificationsBell } from "./NotificationsBell";
import { canSeeNotifications } from "@/lib/erp/permissions";
import { usePresenceHeartbeat } from "@/hooks/use-presence";
import { GlobalSearch } from "./GlobalSearch";
import { ProgramLogo } from "./ProgramLogo";
import { InstallProgram } from "./InstallProgram";
import { ChangePasswordDialog } from "./ChangePassword";
import { DataLoadNotice } from "./DataLoadNotice";

function SidebarContent({ onNavigate, onSignOut, onChangePassword }: { onNavigate?: () => void; onSignOut: () => void; onChangePassword: () => void }) {
  const { pathname } = useLocation();
  const settings = useSettings();
  const { canSee } = useMe();
  const active = findNav(pathname);
  const [open, setOpen] = useState<string | null>(active.group?.id ?? null);

  useEffect(() => {
    if (active.group?.id) setOpen(active.group.id);
  }, [active.group?.id]);

  const HomeIcon = HOME_ICON;
  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className="border-b border-sidebar-border px-5 pb-4 pt-5">
        <div className="flex items-center gap-3">
          <ProgramLogo image={settings.logo_data} name={settings.company_name} />
          <div className="min-w-0">
            <div className="truncate font-display text-lg font-extrabold">{settings.company_name}</div>
            <div className="text-xs text-sidebar-muted">نظام إدارة المصنع والحسابات</div>
          </div>
        </div>
      </div>
      <nav className="flex-1 overflow-y-auto px-3 py-3">
        <Link
          to={HOME.to}
          onClick={onNavigate}
          className={cn(
            "mb-1 flex items-center gap-3 rounded-lg px-3 py-2.5 text-[15px] font-semibold transition-colors hover:bg-sidebar-accent",
            pathname === HOME.to && "bg-sidebar-accent shadow-[inset_-3px_0_0_var(--sidebar-primary)]",
          )}
        >
          <HomeIcon className="size-[18px] text-sidebar-primary" />
          {HOME.label}
        </Link>
        {NAV.map((g) => ({ ...g, items: g.items.filter((i) => canSee(i.to)) }))
          .filter((g) => g.items.length > 0)
          .map((g) => {
          const Icon = g.icon;
          const isOpen = open === g.id;
          const hasActive = active.group?.id === g.id;
          return (
            <div key={g.id} className="mb-0.5">
              <button
                type="button"
                onClick={() => setOpen(isOpen ? null : g.id)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-right text-[15px] font-semibold transition-colors hover:bg-sidebar-accent",
                  hasActive && "text-sidebar-primary",
                )}
                aria-expanded={isOpen}
              >
                <Icon className="size-[18px] text-sidebar-primary" />
                <span className="flex-1">{g.label}</span>
                <ChevronDown className={cn("size-4 opacity-70 transition-transform", isOpen && "rotate-180")} />
              </button>
              {isOpen && (
                <div className="mb-2 mr-4 border-r border-sidebar-border pr-2">
                  {g.items.map((i) => (
                    <Link
                      key={i.to}
                      to={i.to}
                      onClick={onNavigate}
                      className={cn(
                        "block rounded-md px-3 py-2 text-sm text-sidebar-foreground/85 transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground",
                        pathname === i.to && "bg-sidebar-accent font-semibold text-sidebar-primary",
                      )}
                    >
                      {i.label}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </nav>
      <div className="space-y-2 border-t border-sidebar-border p-3">
        <InstallProgram />
        <button type="button" onClick={onChangePassword} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-right text-[15px] font-semibold transition-colors hover:bg-sidebar-accent">
          <KeyRound className="size-[18px] text-sidebar-primary" /> تغيير كلمة المرور
        </button>
        <button type="button" onClick={onSignOut} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-right text-[15px] font-semibold transition-colors hover:bg-sidebar-accent sm:hidden">
          <LogOut className="size-[18px] text-sidebar-primary" /> تسجيل الخروج
        </button>
      </div>
    </div>
  );
}

function PendingAccess({ email, onSignOut }: { email: string; onSignOut: () => void }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6">
      <div className="max-w-md rounded-2xl border bg-card p-8 text-center shadow-[var(--shadow-card)]">
        <div className="mx-auto mb-4 grid size-14 place-items-center rounded-full bg-warning-soft text-warning">
          <Clock className="size-7" />
        </div>
        <h1 className="text-xl font-bold">حسابك بانتظار الموافقة</h1>
        <p className="mt-2 text-sm leading-7 text-muted-foreground">
          تم إنشاء حسابك ({email}) بنجاح. اطلب من مدير النظام منحك صلاحية من شاشة «المستخدمون والصلاحيات»، ثم حدّث الصفحة.
        </p>
        <div className="mt-6 flex justify-center gap-2">
          <Button onClick={() => window.location.reload()}>تحديث</Button>
          <Button variant="outline" onClick={onSignOut}>
            تسجيل الخروج
          </Button>
        </div>
      </div>
    </div>
  );
}

type BarItem = { to: string; label: string; icon: LucideIcon };

// Bottom-bar side buttons, in priority order; the first four the user may open are shown.
const BAR_ITEMS: BarItem[] = [
  { to: "/dashboard", label: "الرئيسية", icon: LayoutDashboard },
  { to: "/sales/invoices", label: "فاتورة بيع", icon: ShoppingCart },
  { to: "/expenses", label: "مصروف جديد", icon: Wallet },
  { to: "/customer-receipts", label: "سند قبض", icon: FileText },
  { to: "/workers/weekly", label: "تسجيل أسبوعي", icon: CalendarClock },
  { to: "/sales/quick", label: "بيع سريع", icon: Zap },
  { to: "/customers", label: "العملاء", icon: UsersIcon },
  { to: "/inventory", label: "المخزون", icon: Boxes },
];

// Everything the gold "+" can start.
const QUICK_ADD: BarItem[] = [
  { to: "/sales/invoices", label: "فاتورة بيع", icon: ShoppingCart },
  { to: "/sales/quick", label: "بيع سريع", icon: Zap },
  { to: "/customer-receipts", label: "سند قبض من عميل", icon: HandCoins },
  { to: "/supplier-payments", label: "سند صرف لمورد", icon: Banknote },
  { to: "/purchases/invoices", label: "فاتورة شراء", icon: PackagePlus },
  { to: "/expenses", label: "مصروف جديد", icon: Wallet },
  { to: "/workers/weekly", label: "تسجيل أسبوعي", icon: CalendarClock },
  { to: "/production/orders", label: "أمر إنتاج", icon: Factory },
  { to: "/sales/appointments", label: "موعد عميل", icon: CalendarDays },
];

function BarLink({ item, active }: { item: BarItem; active: boolean }) {
  const Icon = item.icon;
  return (
    <Link
      to={item.to}
      className={cn(
        "flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-1 text-center text-[11px] font-semibold leading-tight",
        active ? "text-sidebar-primary" : "text-sidebar-foreground/85",
      )}
    >
      <Icon className="size-[22px] text-sidebar-primary" strokeWidth={1.8} />
      <span className="truncate">{item.label}</span>
    </Link>
  );
}

/** Thumb-reachable navy bar on phones with a gold "+" for new entries; only shows pages the user may open. */
function MobileTabBar() {
  const { pathname } = useLocation();
  const { canSee } = useMe();
  const [open, setOpen] = useState(false);
  const side = BAR_ITEMS.filter((t) => canSee(t.to)).slice(0, 4);
  const quick = QUICK_ADD.filter((t) => canSee(t.to));
  const half = Math.ceil(side.length / 2);
  return (
    <>
      <nav
        aria-label="التنقل السريع"
        className="no-print fixed inset-x-2 bottom-[calc(0.5rem+env(safe-area-inset-bottom))] z-30 rounded-2xl navy-panel shadow-[var(--shadow-lift)] lg:hidden"
      >
        <div className="flex items-stretch px-1">
          {side.slice(0, half).map((t) => <BarLink key={t.to} item={t} active={pathname === t.to} />)}
          {quick.length > 0 && (
            <div className="flex w-[72px] shrink-0 justify-center">
              <button
                type="button"
                onClick={() => setOpen(true)}
                aria-label="إضافة جديد"
                className="gold-bar -mt-5 grid size-16 place-items-center rounded-full border-4 border-background text-gold-foreground shadow-[var(--shadow-gold)] transition-transform active:scale-95"
              >
                <Plus className="size-8" strokeWidth={2.5} />
              </button>
            </div>
          )}
          {side.slice(half).map((t) => <BarLink key={t.to} item={t} active={pathname === t.to} />)}
        </div>
      </nav>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" dir="rtl" className="rounded-t-3xl pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
          <SheetTitle className="mb-3 text-center font-display text-base font-extrabold">إضافة جديد</SheetTitle>
          <div className="grid grid-cols-3 gap-2">
            {quick.map((q) => {
              const Icon = q.icon;
              return (
                <Link
                  key={q.to}
                  to={q.to}
                  onClick={() => setOpen(false)}
                  className="cream-card flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-xl border border-gold/40 p-2 text-center text-xs font-bold"
                >
                  <Icon className="size-6 text-primary" strokeWidth={1.8} />
                  {q.label}
                </Link>
              );
            })}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

function NoAccess() {
  return (
    <div className="mx-auto mt-10 max-w-md rounded-2xl border bg-card p-8 text-center shadow-[var(--shadow-card)]">
      <div className="mx-auto mb-4 grid size-14 place-items-center rounded-full bg-muted text-muted-foreground">
        <ShieldOff className="size-7" />
      </div>
      <h2 className="text-lg font-bold">هذه الشاشة خارج صلاحياتك</h2>
      <p className="mt-2 text-sm leading-7 text-muted-foreground">
        صلاحيتك تسمح فقط بالشاشات الظاهرة في القائمة. اطلب من مدير النظام تعديل دورك إذا احتجت لهذه الشاشة.
      </p>
      <Button asChild className="mt-6">
        <Link to="/dashboard">العودة للرئيسية</Link>
      </Button>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { me, isLoading, isError, canSee } = useMe();
  const settings = useSettings();
  usePresenceHeartbeat(me?.id);
  useEffect(() => {
    const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    const touch = document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]');
    if (icon) icon.href = settings.logo_data ?? "/favicon.png";
    if (touch) touch.href = settings.logo_data ?? "/apple-touch-icon.png";
    const title = document.querySelector<HTMLMetaElement>('meta[name="apple-mobile-web-app-title"]');
    if (title) title.content = settings.company_name;
  }, [settings.logo_data, settings.company_name]);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [pwOpen, setPwOpen] = useState(false);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const title = findNav(pathname).item?.label ?? "";

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-muted-foreground">جارٍ التحميل…</div>
    );
  }
  if (isError || !me) return (
    <div dir="rtl" className="flex min-h-screen items-center justify-center bg-background p-6">
      <div className="max-w-md space-y-4 text-center">
        <h1 className="text-xl font-bold">تعذّر التحقق من صلاحيات الحساب</h1>
        <p className="text-sm text-muted-foreground">تحقق من الاتصال ثم أعد المحاولة، أو سجّل الدخول من جديد.</p>
        <div className="flex justify-center gap-2">
          <Button onClick={() => qc.invalidateQueries({ queryKey: ["me"] })}>إعادة المحاولة</Button>
          <Button variant="outline" onClick={signOut}>تسجيل الخروج</Button>
        </div>
      </div>
    </div>
  );
  if (me.roles.length === 0) return <PendingAccess email={me.email} onSignOut={signOut} />;

  return (
    <div dir="rtl" className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 right-0 z-30 hidden w-[264px] lg:block">
        <SidebarContent onSignOut={signOut} onChangePassword={() => setPwOpen(true)} />
      </aside>
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="right" className="w-[290px] border-0 p-0 [&>button]:text-sidebar-foreground">
          <SheetTitle className="sr-only">القائمة</SheetTitle>
          <SidebarContent onNavigate={() => setMobileOpen(false)} onSignOut={signOut} onChangePassword={() => { setMobileOpen(false); setPwOpen(true); }} />
        </SheetContent>
      </Sheet>
      <div className="lg:mr-[264px]">
        <header className="no-print sticky top-0 z-20 navy-panel">
          <div className="flex h-14 items-center gap-2 px-3 sm:gap-3 sm:px-5">
            <Button
              variant="ghost"
              size="icon"
              className="text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="فتح القائمة"
            >
              <Menu className="size-6" />
            </Button>
            {pathname === "/dashboard" ? (
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <ProgramLogo image={settings.logo_data} name={settings.company_name} />
                <div className="min-w-0 leading-tight">
                  <h1 className="truncate font-display text-base font-extrabold sm:text-lg">{settings.company_name}</h1>
                  <div className="truncate text-[11px] font-semibold text-sidebar-primary">نظام إدارة المصنع والحسابات</div>
                </div>
              </div>
            ) : (
              <h1 className="min-w-0 flex-1 truncate text-base font-bold sm:text-lg">{title}</h1>
            )}
            {me && (
              <div className="flex items-center gap-1 sm:gap-2 [&>button]:text-sidebar-foreground [&>button:hover]:bg-sidebar-accent [&>button:hover]:text-sidebar-foreground [&_button_svg]:text-sidebar-primary">
                <GlobalSearch />
                {canSeeNotifications(me.roles) && <NotificationsBell />}
                <div className="hidden text-left leading-tight sm:block">
                  <div className="text-sm font-semibold">{me.fullName}</div>
                  <div className="text-[11px] text-sidebar-muted">
                    {me.roles.map((r) => ROLE_LABELS[r]).join("، ")}
                  </div>
                </div>
                <div className="gold-bar hidden size-9 place-items-center rounded-full text-sm font-bold text-gold-foreground sm:grid">
                  {me.fullName.slice(0, 1)}
                </div>
                <Button variant="ghost" size="icon" className="hidden sm:inline-flex" onClick={signOut} aria-label="تسجيل الخروج" title="تسجيل الخروج">
                  <LogOut className="size-4" />
                </Button>
              </div>
            )}
          </div>
          <div aria-hidden className="header-swoosh" />
          <ConnectionStatus userId={me?.id} />
        </header>
        <main className="mx-auto max-w-7xl px-3 pb-32 pt-4 sm:px-5 sm:py-6 sm:pb-32 lg:pb-6">
          <DataLoadNotice />
          {canSee(pathname) ? children : <NoAccess />}
        </main>
      </div>
      <MobileTabBar />
      {me && <ChangePasswordDialog open={pwOpen} onClose={() => setPwOpen(false)} email={me.email} />}
    </div>
  );
}
