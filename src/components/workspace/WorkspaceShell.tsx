import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, Outlet, useBlocker, useLocation } from "react-router-dom";
import {
  ArrowLeft, Building2, ClipboardList, FileText, LayoutDashboard,
  Menu, PawPrint, ShieldCheck, Users,
} from "lucide-react";
import { useAuth } from "@/hooks/auth-context";
import type { AppRole } from "@/hooks/auth-context";
import { roleHome } from "@/lib/app-navigation";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AccentThemeMenu } from "@/components/AccentThemeMenu";
import { WorkspaceLink } from "./WorkspaceLink";
import { WorkspaceNavigationGuardContext } from "./navigation-guard";

const roleLabel: Record<AppRole, string> = {
  admin: "Administration",
  behoerde: "Behörde",
  einrichtung: "Einrichtung",
  sentinel: "Sentinel",
  user: "Antragsteller",
};

const navIcon = (href: string) => {
  if (href === "/workspace") return LayoutDashboard;
  if (href.includes("ward")) return PawPrint;
  if (href.includes("shelter") || href.includes("housing")) return Building2;
  if (href.includes("documents")) return FileText;
  if (href.includes("authority")) return ShieldCheck;
  if (href.includes("care")) return PawPrint;
  if (href.includes("sentinel")) return Users;
  if (href.includes("admin")) return ShieldCheck;
  if (href.includes("account")) return FileText;
  return ClipboardList;
};

export const WorkspaceShell = () => {
  const auth = useAuth();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigationGuardRef = useRef(new Set<() => boolean>());
  const registerGuard = useCallback((guard: () => boolean) => {
    navigationGuardRef.current.add(guard);
    return () => { navigationGuardRef.current.delete(guard); };
  }, []);
  const canNavigate = useCallback(() => Array.from(navigationGuardRef.current).every(guard => guard()), []);
  const navigationGuard = useMemo(() => ({ register: registerGuard, canNavigate }), [registerGuard, canNavigate]);
  const blocker = useBlocker(() => !canNavigate());
  const links = useMemo(() => {
    if (auth.role === "user") return [{ href: "/workspace", label: "Mein Zugang" }, { href: "/workspace/access", label: "Antragsstatus" }, { href: "/workspace/sentinel/apply", label: "Sentinel-Antrag" }, { href: "/workspace/shelters", label: "Einrichtung anmelden" }, { href: "/workspace/account", label: "Konto" }];
    return [
      { href: "/workspace", label: "Heute im Blick" },
      { href: "/workspace/wards", label: "Tierbestand" },
      { href: "/workspace/care", label: "Versorgung" },
      { href: "/workspace/housing", label: "Unterbringung" },
      { href: "/workspace/documents", label: "Dokumente & Nachweise" },
      { href: "/workspace/authority", label: "Behördenvorgänge" },
      { href: "/workspace/shelters", label: "Einrichtungen" },
      ...(auth.canBrowseSentinels ? [{ href: "/workspace/sentinels", label: "Pflegenetzwerk" }] : []),
      ...(auth.isSentinel ? [{ href: "/workspace/sentinel/network", label: "Meine Verbindungen" }] : []),
      ...(auth.isAdmin ? [{ href: "/workspace/admin", label: "Administration" }] : []),
      ...(auth.isBehoerde ? [{ href: "/workspace/behoerde/verwaltung", label: "Behördenverwaltung" }] : []),
      { href: "/workspace/account", label: "Konto & Einstellungen" },
    ];
  }, [auth.role, auth.canBrowseSentinels, auth.isSentinel, auth.isAdmin, auth.isBehoerde]);

  const oldHome = roleHome(auth.role);
  const activePath = location.pathname === "/workspace/behoerde/network"
    ? "/workspace/sentinels"
    : location.pathname;
  const activeHref = links
    .filter((item) => item.href === activePath || (item.href !== "/workspace" && activePath.startsWith(`${item.href}/`)))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
  const nativeDesk = /^\/workspace(?:\/(?:dashboard|care|housing|documents|authority|identification|account|admin|shelters|sentinels|wards(?:\/(?!advanced)[^/]+)?))?$/.test(location.pathname) || location.pathname === "/workspace/behoerde";
  const childMainTarget = nativeDesk || location.pathname === "/workspace/behoerde/vorgang";
  useEffect(() => {
    if (blocker.state === "blocked") blocker.reset();
  }, [blocker]);
  useEffect(() => { setMobileOpen(false); }, [location.pathname, location.search]);
  useEffect(() => {
    const title = links.find((item) => item.href === activeHref)?.label ?? "Arbeitsbereich";
    document.title = `${title} · ExoGuard`;
  }, [activeHref, links, location.pathname]);

  const navigation = (
    <nav aria-label="Arbeitsbereiche" className="workspace-nav">
      {links.map((item) => {
        const Icon = navIcon(item.href);
        return (
          <WorkspaceLink
            key={item.href}
            to={item.href}
            aria-current={activeHref === item.href ? "page" : undefined}
            onClick={() => { if (activeHref === item.href) setMobileOpen(false); }}
            className={`workspace-nav-link ${activeHref === item.href ? "is-active" : ""}`}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{item.label}</span>
          </WorkspaceLink>
        );
      })}
      <Link to={oldHome} className="workspace-nav-link workspace-old-link">
        <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>Bisherige Oberfläche</span>
      </Link>
    </nav>
  );

  return (
    <WorkspaceNavigationGuardContext.Provider value={navigationGuard}>
    <div className="workspace-shell min-h-screen bg-background text-foreground" data-workspace>
      <style>{`
        .workspace-shell{--ws-border:hsl(var(--border));--ws-surface:hsl(var(--card));}
        .workspace-topbar{position:sticky;top:0;z-index:40;display:flex;min-height:64px;align-items:center;justify-content:space-between;gap:16px;border-bottom:1px solid var(--ws-border);background:hsl(var(--background));padding:0 24px;}
        .workspace-topbar-right{display:flex;align-items:center;gap:10px;}
        .workspace-layout{display:grid;grid-template-columns:232px minmax(0,1fr);align-items:start;}
        .workspace-sidebar{position:sticky;top:64px;height:calc(100dvh - 64px);overflow-y:auto;border-right:1px solid var(--ws-border);padding:22px 12px;}
        .workspace-nav{display:grid;gap:4px;}
        .workspace-nav-link{display:flex;min-height:42px;align-items:center;gap:11px;border:1px solid transparent;padding:9px 11px;color:hsl(var(--muted-foreground));font-size:13px;transition:background-color 160ms ease,color 160ms ease,border-color 160ms ease;}
        .workspace-nav-link:hover{background:hsl(var(--muted));color:hsl(var(--foreground));}
        .workspace-nav-link:focus-visible{outline:2px solid hsl(var(--ring));outline-offset:2px;}
        .workspace-nav-link.is-active{border-color:var(--ws-border);background:hsl(var(--secondary));color:hsl(var(--foreground));}
        .workspace-nav-link.is-active svg{color:hsl(var(--primary));}
        .workspace-view-switcher{display:flex;align-items:center;gap:1px;border:1px solid var(--ws-border);background:var(--ws-border);}
        .workspace-view-link{display:flex;min-height:36px;align-items:center;padding:0 12px;background:var(--ws-surface);color:hsl(var(--muted-foreground));font:10px 'Geist Mono',monospace;letter-spacing:.12em;text-transform:uppercase;white-space:nowrap;}
        .workspace-view-link:hover{color:hsl(var(--foreground));background:hsl(var(--secondary));}
        .workspace-view-link.is-active{color:hsl(var(--primary));background:hsl(var(--secondary));}
        .workspace-view-link:focus-visible{outline:2px solid hsl(var(--ring));outline-offset:2px;position:relative;z-index:1;}
        .workspace-view-switcher.is-mobile{margin-bottom:20px;width:100%;}
        .workspace-view-switcher.is-mobile .workspace-view-link{flex:1;justify-content:center;}
        .workspace-old-link{margin-top:20px;border-top:1px solid var(--ws-border);padding-top:17px;}
        .workspace-sidebar .workspace-old-link{display:none;}
        .workspace-content{min-width:0;padding:30px clamp(18px,2.6vw,38px) 44px;}
        .workspace-content>div.min-h-screen{min-height:0!important;background:transparent!important;}
        .workspace-content main{min-width:0;}
        .workspace-content .flex.flex-wrap.gap-px.bg-border{width:fit-content;max-width:100%;}
        .workspace-home{max-width:1380px;margin:0 auto;}
        .workspace-home-grid{display:grid;grid-template-columns:minmax(0,1fr) 280px;gap:30px;align-items:start;}
        .workspace-home h1{margin:0;font-size:30px;line-height:1.2;letter-spacing:-.035em;font-weight:600;}
        .workspace-home-lede{margin:9px 0 0;max-width:62ch;color:hsl(var(--muted-foreground));font-size:14px;line-height:1.6;}
        .workspace-next{display:flex;align-items:center;justify-content:space-between;gap:20px;margin-top:26px;border:1px solid var(--ws-border);background:var(--ws-surface);padding:20px 22px;}
        .workspace-next h2{margin:7px 0 0;font-size:17px;font-weight:500;letter-spacing:-.015em;}
        .workspace-next p{margin:5px 0 0;color:hsl(var(--muted-foreground));font-size:13px;line-height:1.5;}
        .workspace-next .workspace-next-label{font:10px 'Geist Mono',monospace;letter-spacing:.14em;text-transform:uppercase;color:hsl(var(--primary));}
        .workspace-work-list{margin-top:30px;border:1px solid var(--ws-border);background:var(--ws-surface);}
        .workspace-work-list-header{display:flex;align-items:center;justify-content:space-between;gap:12px;border-bottom:1px solid var(--ws-border);padding:14px 17px;}
        .workspace-work-list-header h2,.workspace-context h2{margin:0;font-size:14px;font-weight:500;}
        .workspace-work-row{display:grid;grid-template-columns:22px minmax(0,1fr) auto;align-items:center;gap:14px;min-height:78px;border-bottom:1px solid var(--ws-border);padding:13px 17px;color:hsl(var(--foreground));}
        .workspace-work-row:last-child{border-bottom:0;}
        .workspace-work-row:hover{background:hsl(var(--secondary));}
        .workspace-work-row:focus-visible{position:relative;z-index:1;outline:2px solid hsl(var(--ring));outline-offset:-2px;}
        .workspace-work-row h3{margin:0;font-size:14px;font-weight:500;}
        .workspace-work-row p{margin:4px 0 0;color:hsl(var(--muted-foreground));font-size:12px;line-height:1.45;}
        .workspace-work-row .workspace-row-arrow{color:hsl(var(--muted-foreground));}
        .workspace-task-dot{width:8px;height:8px;background:hsl(var(--primary));}
        .workspace-task-dot.critical{background:hsl(var(--destructive));}
        .workspace-task-dot.high{background:hsl(var(--warning));}
        .workspace-task-priority{font-family:'Geist Mono',monospace;font-size:10px;text-transform:uppercase;letter-spacing:.08em;}
        .workspace-task-priority.critical{color:hsl(var(--destructive));}
        .workspace-task-priority.high{color:hsl(var(--warning));}
        .workspace-phase-board{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:1px;border:1px solid var(--ws-border);background:var(--ws-border);}
        .workspace-phase-column{min-width:0;min-height:300px;background:var(--ws-surface);}
        .workspace-phase-heading{display:flex;align-items:center;justify-content:space-between;gap:8px;border-bottom:1px solid var(--ws-border);padding:14px;}
        .workspace-phase-heading h2{margin:0;font-size:13px;font-weight:500;}
        .workspace-phase-card{display:block;margin:10px;padding:13px;border:1px solid var(--ws-border);background:hsl(var(--background));color:hsl(var(--foreground));}
        .workspace-phase-card:hover{background:hsl(var(--secondary));}
        .workspace-phase-card:focus-visible{outline:2px solid hsl(var(--ring));outline-offset:2px;}
        .workspace-phase-card strong{display:block;margin-top:7px;font-size:13px;font-weight:500;}
        .workspace-phase-card small{display:block;margin-top:5px;color:hsl(var(--muted-foreground));font-size:11px;line-height:1.4;}
        .workspace-phase-card .workspace-case-code{font:10px 'Geist Mono',monospace;letter-spacing:.08em;color:hsl(var(--primary));}
        .workspace-context{display:grid;gap:16px;padding-top:63px;}
        .workspace-context section{border:1px solid var(--ws-border);background:var(--ws-surface);padding:17px;}
        .workspace-context dl{display:grid;gap:13px;margin:16px 0 0;}
        .workspace-context dt{font:10px 'Geist Mono',monospace;letter-spacing:.12em;text-transform:uppercase;color:hsl(var(--muted-foreground));}
        .workspace-context dd{margin:4px 0 0;font-size:13px;}
        .workspace-context p{margin:11px 0 0;color:hsl(var(--muted-foreground));font-size:12px;line-height:1.55;}
        .workspace-mobile-trigger{display:none;}
        @media(max-width:1199px){.workspace-phase-board{grid-template-columns:repeat(2,minmax(0,1fr));}}
        @media(max-width:1023px){.workspace-layout{grid-template-columns:minmax(0,1fr);}.workspace-sidebar{display:none;}.workspace-mobile-trigger{display:inline-flex;}.workspace-view-switcher:not(.is-mobile){display:none;}.workspace-content{padding:22px 20px 36px;}.workspace-home-grid{grid-template-columns:minmax(0,1fr) 240px;gap:20px;}}
        @media(max-width:700px){.workspace-topbar{min-height:58px;padding:0 12px;gap:8px;}.workspace-topbar-right{gap:4px;}.workspace-desktop-only{display:none!important;}.workspace-layout{display:block;}.workspace-content{padding:22px 16px 32px;}.workspace-home-grid{grid-template-columns:minmax(0,1fr);gap:20px;}.workspace-context{grid-row:2;padding-top:0;}.workspace-home h1{font-size:26px;}.workspace-next{align-items:flex-start;flex-direction:column;padding:17px;}.workspace-work-row{grid-template-columns:20px minmax(0,1fr) 16px;min-height:72px;padding:12px;}.workspace-work-row .workspace-row-arrow{grid-column:3;grid-row:1 / span 2;}.workspace-phase-board{grid-template-columns:minmax(0,1fr);}.workspace-phase-column{min-height:0;}.workspace-content main.container{padding-top:1.5rem;padding-bottom:2rem;}}
        @media(prefers-reduced-motion:reduce){.workspace-nav-link{transition:none;}}
      `}</style>
      <header className="workspace-topbar">
        <div className="flex min-w-0 items-center gap-3">
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button type="button" variant="ghost" size="icon" className="workspace-mobile-trigger" aria-label="Arbeitsbereiche öffnen">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-[min(88vw,320px)] p-4">
              <SheetTitle className="sr-only">Arbeitsbereiche</SheetTitle>
              <Logo to="/workspace" className="mb-7" />
              
              {navigation}
              <Button type="button" variant="outline" className="mt-6 w-full" onClick={() => void auth.signOut()}>
                Abmelden
              </Button>
            </SheetContent>
          </Sheet>
          <Logo to="/workspace" />
          <span className="workspace-desktop-only hidden border-l border-border pl-3 font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground md:inline-block">
            {roleLabel[auth.role]}{auth.region ? ` · ${auth.region}` : ""}
          </span>
        </div>
        <span className="hidden text-sm text-muted-foreground xl:inline">Tieraufnahme · Versorgung · Zusammenarbeit</span>
        <div className="workspace-topbar-right">
          <span className="workspace-desktop-only hidden text-sm text-muted-foreground lg:inline">
            {auth.user?.displayName ?? auth.user?.email}
          </span>
          <ThemeToggle />
          <AccentThemeMenu />
          <Button asChild type="button" variant="ghost" size="sm" className="workspace-desktop-only hidden lg:inline-flex">
            <Link to={oldHome}>Zur alten App</Link>
          </Button>
          <Button type="button" variant="ghost" size="sm" className="workspace-desktop-only hidden lg:inline-flex" onClick={() => void auth.signOut()}>
            Abmelden
          </Button>
        </div>
      </header>
      <div className="workspace-layout">
        <aside className="workspace-sidebar">
          <p className="mb-4 px-3 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Arbeitsbereiche</p>
          {navigation}
        </aside>
        <div id={childMainTarget ? undefined : "main"} tabIndex={childMainTarget ? undefined : -1} className="workspace-content">
          {nativeDesk ? <main id="main" tabIndex={-1}><Outlet /></main> : <Outlet />}
        </div>
      </div>
    </div>
    </WorkspaceNavigationGuardContext.Provider>
  );
};
