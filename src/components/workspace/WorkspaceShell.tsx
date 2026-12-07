import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, Outlet, useBlocker, useLocation } from "react-router-dom";
import {
  ArrowLeft, Building2, ClipboardList, FileText, LayoutDashboard,
  Menu, MessageSquare, PawPrint, Search, ShieldCheck, Users,
} from "lucide-react";
import { useAuth } from "@/hooks/auth-context";
import type { AppRole } from "@/hooks/auth-context";
import { workspaceLandmark } from "@/lib/workspace-selection";
import { canCreateAnimal } from "@/lib/workspace-permissions";
import { roleHome } from "@/lib/app-navigation";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AccentThemeMenu } from "@/components/AccentThemeMenu";
import { WorkspaceLink } from "./WorkspaceLink";
import { WorkspaceSidebarBoard } from "./WorkspaceSidebarBoard";
import { WorkspaceNavigationGuardContext } from "./navigation-guard";
import { WorkspaceDataProvider } from "./useWorkspaceData";
import { WorkspaceCommandMenu, type WorkspaceCommand } from "./WorkspaceCommandMenu";

const roleLabel: Record<AppRole, string> = {
  admin: "Administration",
  behoerde: "Behörde",
  einrichtung: "Einrichtung",
  sentinel: "Sentinel",
  user: "Antragsteller",
};

const navIcon = (href: string) => {
  if (href === "/workspace") return LayoutDashboard;
  if (href.includes("placements")) return PawPrint;
  if (href.includes("ward")) return PawPrint;
  if (href.includes("shelter") || href.includes("housing")) return Building2;
  if (href.includes("documents")) return FileText;
  if (href.includes("messages")) return MessageSquare;
  if (href.includes("authority")) return ShieldCheck;
  if (href.includes("care")) return PawPrint;
  if (href.includes("sentinel") || href.includes("contacts")) return Users;
  if (href.includes("admin")) return ShieldCheck;
  if (href.includes("account")) return FileText;
  return ClipboardList;
};

export const WorkspaceShell = () => {
  const auth = useAuth();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const mobileSheetRef = useRef<HTMLDivElement>(null);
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
      { href: "/workspace", label: auth.isAdmin ? "Prüfung & Freigaben" : "Heute" },
      {
        href: "/workspace/wards",
        label: "Tiere & Fälle",
        children: [
          ...((auth.isSentinel || auth.isEinrichtung) ? [{ href: "/workspace/placements", label: "Vermittlung & Übernahme" }] : []),
          { href: "/workspace/wards/advanced", label: "Weitere Tiere & Spezialverwaltung" },
        ],
      },
      { href: "/workspace/care", label: "Pflege & Medizin" },
      { href: "/workspace/housing", label: "Plätze & Stationen" },
      { href: "/workspace/contacts", label: "Kontakte & Organisation" },
      ...(auth.isAdmin || auth.isBehoerde || auth.isSentinel ? [{ href: "/workspace/messages", label: "Nachrichten" }] : []),
      { href: auth.isBehoerde ? "/workspace/authority" : "/workspace/documents", label: auth.isBehoerde ? "Behördenvorgänge" : "Verwaltung & Berichte" },
      ...(auth.isBehoerde ? [{ href: "/workspace/behoerde/verwaltung", label: "Behördenverwaltung", description: "Behördenspezifische Verwaltung öffnen", keywords: "Amt Verwaltung" }] : []),
      { href: "/workspace/account", label: "Konto & Einstellungen", description: "Profil, Darstellung und Kontoverwaltung", keywords: "Konto Profil Akzent" },
    ];
  }, [auth.role, auth.isBehoerde, auth.isAdmin, auth.isSentinel, auth.isEinrichtung]);

  const navItems = useMemo(() => links.flatMap((item) => [item, ...("children" in item ? item.children : [])]), [links]);
  const oldHome = roleHome(auth.role);
  const commands = useMemo(() => {
    const extra: WorkspaceCommand[] = [
      ...(canCreateAnimal(auth) ? [{ href: "/workspace/wards/manage?new=1", label: "Tier aufnehmen", description: "Neue Tierakte und Aufnahme direkt anlegen", keywords: "Intake neu Aufnahme" }] : []),
      ...(auth.isSentinel ? [{ href: "/workspace/authority", label: "Aufnahmeanfragen", description: "Tieranfragen von Behörden prüfen und beantworten", keywords: "Aufnahme Behörde Annahme" }] : []),
      ...(auth.role !== "user" ? [{ href: "/workspace/documents", label: "Dokumente & Berichte", description: "Vorlagen, Register, Nachweise und Exporte", keywords: "PDF Bericht Dokument" }] : []),
      ...(auth.role !== "user" ? [{ href: "/workspace/wards/advanced", label: "Spezialverwaltung & Nachweise", description: "Laborbefunde, Transport und erweiterte Tierverwaltung", keywords: "Labor Foto Transport Ward" }] : []),
      ...(auth.isExpert ? [{ href: "/workspace/identification", label: "Bestimmungshilfe", description: "Offene Artbestimmungen und Gutachten", keywords: "Spezies CITES Experte" }] : []),
      ...(auth.isSentinel ? [{ href: "/workspace/sentinel/network", label: "Meine Einrichtungen", description: "Verbindungen und Zusammenarbeit verwalten", keywords: "Netzwerk Shelter" }] : []),
      { href: oldHome, label: "Bisherige Oberfläche", description: "Zurück zur bisherigen Arbeitsansicht", keywords: "alt App" },
    ];
    return Array.from(new Map([...navItems, ...extra].map((command) => [command.href, command])).values());
  }, [navItems, auth, oldHome]);
  const activePath = location.pathname === "/workspace/admin" ? "/workspace" : location.pathname === "/workspace/identification" ? "/workspace/wards"
    : ["/workspace/sentinels", "/workspace/shelters", "/workspace/behoerde/network"].includes(location.pathname) ? "/workspace/contacts"
    : location.pathname;
  const activeHref = navItems
    .filter((item) => item.href === activePath || (item.href !== "/workspace" && activePath.startsWith(`${item.href}/`)))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
  const activeParentHref = links.find((item) => "children" in item && item.children.some((child) => child.href === activeHref))?.href;
  const landmark = workspaceLandmark(location.pathname);
  useEffect(() => {
    if (blocker.state === "blocked") blocker.reset();
  }, [blocker]);
  useEffect(() => { setMobileOpen(false); setCommandOpen(false); }, [location.pathname, location.search]);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) setCommandOpen(false);
      if (event.key.toLocaleLowerCase() === "k" && (event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        setCommandOpen((current) => !current);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
  useEffect(() => {
    const title = navItems.find((item) => item.href === activeHref)?.label ?? "Arbeitsbereich";
    document.title = `${title} · ExoGuard`;
  }, [activeHref, navItems, location.pathname]);

  const navigation = (
    <nav aria-label="Arbeitsbereiche" className="workspace-nav">
      {links.map((item) => {
        const Icon = navIcon(item.href);
        const children = "children" in item ? item.children : undefined;
        return (
          <div key={item.href} className="workspace-nav-group">
            <WorkspaceLink
              to={item.href}
              aria-current={activeHref === item.href ? "page" : undefined}
              onClick={() => { if (activeHref === item.href) setMobileOpen(false); }}
              className={`workspace-nav-link ${activeHref === item.href ? "is-active" : activeParentHref === item.href ? "is-section" : ""}`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
            </WorkspaceLink>
            {children && (
              <div className="workspace-nav-sub">
                {children.map((child) => (
                  <WorkspaceLink
                    key={child.href}
                    to={child.href}
                    aria-current={activeHref === child.href ? "page" : undefined}
                    onClick={() => { if (activeHref === child.href) setMobileOpen(false); }}
                    className={`workspace-nav-sublink ${activeHref === child.href ? "is-active" : ""}`}
                  >
                    <span>{child.label}</span>
                  </WorkspaceLink>
                ))}
              </div>
            )}
          </div>
        );
      })}
      <Link to={oldHome} className="workspace-nav-link workspace-old-link">
        <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>Bisherige Oberfläche</span>
      </Link>
    </nav>
  );

  return (
    <WorkspaceDataProvider>
    <WorkspaceNavigationGuardContext.Provider value={navigationGuard}>
    <div className="workspace-shell min-h-screen bg-background text-foreground" data-workspace>
      <style>{`
        .workspace-shell{--ws-border:hsl(var(--border));--ws-surface:hsl(var(--card));}
        .workspace-shell select{min-height:36px}
        .workspace-topbar{position:sticky;top:0;z-index:40;display:flex;min-height:64px;align-items:center;justify-content:space-between;gap:16px;border-bottom:1px solid var(--ws-border);background:hsl(var(--background));padding:0 24px;}
        .workspace-topbar-right{display:flex;align-items:center;gap:10px;}
        .workspace-layout{display:grid;grid-template-columns:232px minmax(0,1fr);align-items:start;}
        .workspace-sidebar{position:sticky;top:64px;display:flex;height:calc(100dvh - 64px);flex-direction:column;overflow-y:auto;border-right:1px solid var(--ws-border);padding:22px 12px;}
        .workspace-nav{display:grid;gap:4px;}
        .workspace-nav-group{display:grid;gap:4px;}
        .workspace-nav-link{display:flex;min-height:42px;align-items:center;gap:11px;border:1px solid transparent;padding:9px 11px;color:hsl(var(--muted-foreground));font-size:13px;transition:background-color 160ms ease,color 160ms ease,border-color 160ms ease;}
        .workspace-nav-link:hover{background:hsl(var(--muted));color:hsl(var(--foreground));}
        .workspace-nav-link:focus-visible{outline:2px solid hsl(var(--ring));outline-offset:2px;}
        .workspace-nav-link.is-active{border-color:var(--ws-border);background:hsl(var(--secondary));color:hsl(var(--foreground));box-shadow:inset 3px 0 0 hsl(var(--foreground));}
        .workspace-nav-link.is-active svg{color:hsl(var(--v2ai));}
        .workspace-nav-link.is-section{color:hsl(var(--foreground));}
        .workspace-nav-link.is-section svg{color:hsl(var(--v2ai));}
        .workspace-nav-sub{display:grid;gap:1px;margin:-1px 0 0 19px;border-left:1px solid var(--ws-border);padding-left:8px;}
        .workspace-nav-sublink{display:flex;min-height:30px;align-items:center;padding:6px 9px;color:hsl(var(--muted-foreground));font-size:12px;line-height:1.35;overflow-wrap:anywhere;transition:background-color 160ms ease,color 160ms ease;}
        .workspace-nav-sublink:hover{background:hsl(var(--muted));color:hsl(var(--foreground));}
        .workspace-nav-sublink:focus-visible{outline:2px solid hsl(var(--ring));outline-offset:1px;}
        .workspace-nav-sublink.is-active{background:hsl(var(--secondary));color:hsl(var(--foreground));box-shadow:inset 2px 0 0 hsl(var(--v2ai));}
        .workspace-view-switcher{display:flex;align-items:center;gap:1px;border:1px solid var(--ws-border);background:var(--ws-border);}
        .workspace-view-link{display:flex;min-height:36px;align-items:center;padding:0 12px;background:var(--ws-surface);color:hsl(var(--muted-foreground));font:10px 'Geist Mono',monospace;letter-spacing:.12em;text-transform:uppercase;white-space:nowrap;}
        .workspace-view-link:hover{color:hsl(var(--foreground));background:hsl(var(--secondary));}
        .workspace-view-link.is-active{color:hsl(var(--v2ai));background:hsl(var(--secondary));}
        .workspace-view-link:focus-visible{outline:2px solid hsl(var(--ring));outline-offset:2px;position:relative;z-index:1;}
        .workspace-view-switcher.is-mobile{margin-bottom:20px;width:100%;}
        .workspace-view-switcher.is-mobile .workspace-view-link{flex:1;justify-content:center;}
        .workspace-old-link{margin-top:20px;border-top:1px solid var(--ws-border);padding-top:17px;}
        .workspace-sidebar .workspace-old-link{display:none;}
        .workspace-board{margin-top:auto;padding-top:18px;border-top:1px solid var(--ws-border);}
        .workspace-mobile-board{display:none;}
        .workspace-board-title{margin:0 0 7px;padding:0 9px;font:10px 'Geist Mono',monospace;letter-spacing:.16em;text-transform:uppercase;color:hsl(var(--muted-foreground));}
        .workspace-board-list{display:grid;gap:2px;}
        .workspace-board-link{display:flex;min-height:32px;align-items:center;gap:8px;padding:6px 9px;color:hsl(var(--muted-foreground));font-size:12px;}
        .workspace-board-link:is(a,button):hover{background:hsl(var(--muted));color:hsl(var(--foreground));}
        .workspace-board-link:is(a,button):focus-visible{outline:2px solid hsl(var(--ring));outline-offset:1px;}
        .workspace-board-link svg{width:14px;height:14px;flex-shrink:0;}
        .workspace-board-link strong{margin-left:auto;color:hsl(var(--foreground));font-size:11px;font-variant-numeric:tabular-nums;}
        .workspace-board-link strong.is-alert{color:hsl(var(--destructive-text));}
        .workspace-mini{margin-top:13px;border:1px solid var(--ws-border);padding:10px 9px;}
        .workspace-mini-head{display:flex;align-items:center;gap:2px;font:10px 'Geist Mono',monospace;letter-spacing:.08em;text-transform:uppercase;color:hsl(var(--muted-foreground));}
        .workspace-mini-month{flex:1;text-align:center;white-space:nowrap;}
        .workspace-mini-year{flex:none;padding:2px 3px;border:1px solid transparent;background:transparent;color:inherit;font:inherit;font-size:10px;font-variant-numeric:tabular-nums;}
        .workspace-mini-year:hover,.workspace-mini-year[aria-expanded="true"]{border-color:hsl(var(--border));background:hsl(var(--secondary));color:hsl(var(--foreground));}
        .workspace-mini-year:focus-visible{outline:2px solid hsl(var(--ring));outline-offset:1px;}
        .workspace-mini-year-select{width:62px;height:22px;flex:none;padding:0 3px;font-size:9px;}
        .workspace-mini-arrow{display:grid;width:20px;height:20px;flex:none;place-items:center;border:1px solid transparent;background:transparent;color:inherit;}
        .workspace-mini-arrow:hover{background:hsl(var(--secondary));color:hsl(var(--foreground));}
        .workspace-mini-arrow:focus-visible{outline:2px solid hsl(var(--ring));outline-offset:1px;}
        .workspace-mini-overdue{margin:5px 0 0;text-align:right;font:10px 'Geist Mono',monospace;letter-spacing:.08em;text-transform:uppercase;color:hsl(var(--destructive-text));}
        .workspace-mini-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:2px;margin-top:8px;}
        .workspace-mini-weekday{text-align:center;font:10px 'Geist Mono',monospace;color:hsl(var(--muted-foreground));}
        .workspace-mini-day{position:relative;display:grid;width:100%;min-width:24px;min-height:24px;place-items:center;border:0;font-size:10px;color:hsl(var(--muted-foreground));font-variant-numeric:tabular-nums;cursor:pointer;transition:background-color 140ms ease,box-shadow 140ms ease;}
        .workspace-mini-day.is-clear:hover,.workspace-mini-day.is-clear[aria-expanded="true"]{background:hsl(var(--secondary));}
        .workspace-mini-day.has-due{cursor:pointer;color:hsl(var(--foreground));font-weight:600;transition:filter 140ms ease,box-shadow 140ms ease;}
        .workspace-mini-day.has-due.is-normal{background:color-mix(in srgb,hsl(var(--success)) 18%,hsl(var(--card)));}
        .workspace-mini-day.has-due.is-high{background:color-mix(in srgb,hsl(var(--warning)) 22%,hsl(var(--card)));}
        .workspace-mini-day.has-due.is-critical{background:color-mix(in srgb,hsl(var(--destructive)) 18%,hsl(var(--card)));}
        .workspace-mini-day.has-due:hover,.workspace-mini-day.has-due[aria-expanded="true"]{box-shadow:inset 0 0 0 1px hsl(var(--foreground) / .55);filter:saturate(1.2);}
        .workspace-mini-day.is-today{box-shadow:inset 0 0 0 1px hsl(var(--foreground));color:hsl(var(--foreground));font-weight:700;}
        .workspace-mini-day:focus-visible{z-index:2;outline:2px solid hsl(var(--ring));outline-offset:2px;}
        .workspace-calendar-preview{position:fixed;z-index:80;width:282px;max-width:calc(100vw - 24px);max-height:min(280px,calc(100dvh - 80px));overflow:auto;overscroll-behavior:contain;border:1px solid hsl(var(--border));background:hsl(var(--card));color:hsl(var(--foreground));box-shadow:0 8px 24px hsl(var(--foreground) / .13);padding:12px 14px;animation:workspace-calendar-open 160ms cubic-bezier(.16,1,.3,1) both;}
        .workspace-calendar-preview[data-pinned="true"]{border-color:hsl(var(--ring));}
        .workspace-calendar-leader{position:fixed;inset:0;z-index:79;width:100vw;height:100dvh;pointer-events:none;overflow:visible;}.workspace-calendar-leader path{fill:none;stroke:hsl(var(--foreground) / .7);stroke-width:1.5;vector-effect:non-scaling-stroke;}
        .workspace-calendar-preview-head{display:flex;justify-content:space-between;gap:8px;align-items:flex-start;padding-bottom:9px;border-bottom:1px solid hsl(var(--border));}
        .workspace-calendar-preview-head strong{display:block;font-size:12px;font-weight:600;}.workspace-calendar-preview-head span{display:block;margin-top:2px;font-size:10px;color:hsl(var(--muted-foreground));white-space:nowrap;}
        .workspace-calendar-add{display:grid;width:22px;height:22px;flex:none;place-items:center;border:1px solid hsl(var(--border));background:hsl(var(--surface));color:hsl(var(--foreground));}
        .workspace-calendar-add:hover{border-color:hsl(var(--ring));color:hsl(var(--ring));}
        .workspace-calendar-add:focus-visible{outline:2px solid hsl(var(--ring));outline-offset:1px;}
        .workspace-calendar-preview ul{display:grid;gap:0;}.workspace-calendar-preview li{padding:0;border-bottom:1px solid hsl(var(--border));}.workspace-calendar-preview li:last-child{border-bottom:0;}
        .workspace-calendar-item{display:grid;width:100%;grid-template-columns:6px minmax(0,1fr);gap:9px;padding:9px 0;background:transparent;text-align:left;color:inherit;}
        .workspace-calendar-item:hover strong{text-decoration:underline;text-underline-offset:2px;}
        .workspace-calendar-item:focus-visible{outline:2px solid hsl(var(--ring));outline-offset:-1px;}
        .workspace-calendar-preview li strong{display:block;font-size:11px;font-weight:600;line-height:1.35;overflow-wrap:anywhere;}.workspace-calendar-preview li small{display:block;margin-top:3px;color:hsl(var(--muted-foreground));font-size:10px;line-height:1.4;}
        .workspace-calendar-preview p{font-size:10px;color:hsl(var(--muted-foreground));padding-top:7px;}.workspace-calendar-priority{height:100%;min-height:23px;}.workspace-calendar-priority.is-normal{background:hsl(var(--success));}.workspace-calendar-priority.is-high{background:hsl(var(--warning));}.workspace-calendar-priority.is-critical{background:hsl(var(--destructive));}
        .workspace-calendar-preview .workspace-calendar-empty{padding:15px 0 4px;color:hsl(var(--muted-foreground));font-size:11px;}
        @keyframes workspace-calendar-open{from{opacity:.55;}to{opacity:1;}}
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
        .workspace-next .workspace-next-label{font:10px 'Geist Mono',monospace;letter-spacing:.14em;text-transform:uppercase;color:hsl(var(--v2ai));}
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
        .workspace-task-priority.critical{color:hsl(var(--destructive-text));}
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
        .workspace-phase-card .workspace-case-code{font:10px 'Geist Mono',monospace;letter-spacing:.08em;color:hsl(var(--v2ai));}
        .workspace-context{display:grid;gap:16px;padding-top:63px;}
        .workspace-context section{border:1px solid var(--ws-border);background:var(--ws-surface);padding:17px;}
        .workspace-context dl{display:grid;gap:13px;margin:16px 0 0;}
        .workspace-context dt{font:10px 'Geist Mono',monospace;letter-spacing:.12em;text-transform:uppercase;color:hsl(var(--muted-foreground));}
        .workspace-context dd{margin:4px 0 0;font-size:13px;}
        .workspace-context p{margin:11px 0 0;color:hsl(var(--muted-foreground));font-size:12px;line-height:1.55;}
        .workspace-mobile-trigger{display:none;}
        @media(max-width:1199px){.workspace-phase-board{grid-template-columns:repeat(2,minmax(0,1fr));}}
        @media(max-width:1023px){.workspace-layout{grid-template-columns:minmax(0,1fr);}.workspace-sidebar{display:none;}.workspace-mobile-trigger{display:inline-flex;}.workspace-content{padding:22px 20px 36px;}.workspace-home-grid{grid-template-columns:minmax(0,1fr) 240px;gap:20px;}.workspace-mobile-board{display:block;margin-top:20px;padding-top:16px;border-top:1px solid var(--ws-border);}.workspace-mobile-board .workspace-board{margin-top:0;padding-top:0;border-top:0;}.workspace-mobile-board .workspace-mini{max-width:300px;}}
        @media(max-width:700px){.workspace-topbar{min-height:58px;padding:0 12px;gap:8px;}.workspace-topbar-right{gap:4px;}.workspace-desktop-only{display:none!important;}.workspace-layout{display:block;}.workspace-content{padding:22px 16px 32px;}.workspace-home-grid{grid-template-columns:minmax(0,1fr);gap:20px;}.workspace-context{grid-row:2;padding-top:0;}.workspace-home h1{font-size:26px;}.workspace-next{align-items:flex-start;flex-direction:column;padding:17px;}.workspace-work-row{grid-template-columns:20px minmax(0,1fr) 16px;min-height:72px;padding:12px;}.workspace-work-row .workspace-row-arrow{grid-column:3;grid-row:1 / span 2;}.workspace-phase-board{grid-template-columns:minmax(0,1fr);}.workspace-phase-column{min-height:0;}.workspace-content main.container{padding-top:1.5rem;padding-bottom:2rem;}}
        @media(prefers-reduced-motion:reduce){.workspace-nav-link,.workspace-mini-day{transition:none;}.workspace-calendar-preview{animation:none;}}
      `}</style>
      <header className="workspace-topbar">
        <div className="flex min-w-0 items-center gap-3">
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button type="button" variant="ghost" size="icon" className="workspace-mobile-trigger" aria-label="Arbeitsbereiche öffnen">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent
              ref={mobileSheetRef}
              side="left"
              className="w-[min(88vw,320px)] p-4"
              onOpenAutoFocus={(event) => {
                // Radix skips links when choosing the initial focus target, so
                // the first button in the drawer was the calendar's first day.
                // That opened its preview every time the drawer was shown.
                event.preventDefault();
                const sheet = mobileSheetRef.current;
                (sheet?.querySelector<HTMLElement>(".workspace-nav-link") ?? sheet?.querySelector<HTMLElement>("a[href], button"))?.focus();
              }}
            >
              <SheetTitle className="sr-only">Arbeitsbereiche</SheetTitle>
              <Logo to="/workspace" className="mb-7" />
              <Button type="button" variant="outline" className="mb-5 w-full md:hidden" onClick={() => setCommandOpen(true)}>
                <Search className="mr-2 h-4 w-4" aria-hidden="true" />Suchen & Springen
              </Button>
              {navigation}
              <div className="workspace-mobile-board"><WorkspaceSidebarBoard /></div>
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
        <div className="workspace-topbar-right">
          <Button type="button" variant="outline" size="sm" className="hidden md:inline-flex" aria-label="Suchen & Springen" aria-keyshortcuts="Control+K Meta+K" onClick={() => setCommandOpen(true)}>
            <Search className="h-4 w-4" aria-hidden="true" /><span>Suchen & Springen</span><kbd className="hidden font-mono text-[10px] text-muted-foreground 2xl:inline">{/Mac|iPhone|iPad/.test(navigator.platform) ? "⌘K" : "Strg K"}</kbd>
          </Button>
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
          {navigation}
          <WorkspaceSidebarBoard />
        </aside>
        <div id={landmark !== "content" ? undefined : "main"} tabIndex={landmark !== "content" ? undefined : -1} className="workspace-content">
          {landmark === "shell-main" ? <main id="main" tabIndex={-1}><Outlet /></main> : <Outlet />}
        </div>
      </div>
      <WorkspaceCommandMenu open={commandOpen} onOpenChange={setCommandOpen} commands={commands} />
    </div>
    </WorkspaceNavigationGuardContext.Provider>
    </WorkspaceDataProvider>
  );
};
