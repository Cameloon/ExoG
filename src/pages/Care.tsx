import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { WorkspaceNavigate as Navigate } from "@/components/workspace/WorkspaceLink";
import { useAuth } from "@/hooks/auth-context";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { SentinelView } from "@/components/dashboard/SentinelView";
import { PageLoader } from "@/components/ui/loading-snake";

// Live care-log workspace (wards + persistent, hash-chained logs) for ward
// owners: sentinels and Einrichtungen. The demo twin lives at /demo.
const Care = () => {
  const { user, role, loading } = useAuth();
  const { pathname } = useLocation();

  useEffect(() => {
    document.title = "Pflege · ExoGuard";
  }, []);

  if (loading) {
    return pathname.startsWith("/workspace")
      ? <main id="main" tabIndex={-1}><PageLoader label="Lade Pflege" /></main>
      : <PageLoader label="Lade Pflege" />;
  }
  if (!user) return <Navigate to="/auth" state={{ from: "/care" }} replace />;
  if (role !== "sentinel" && role !== "einrichtung" && role !== "admin" && role !== "behoerde") {
    return <Navigate to="/sentinel" replace />;
  }

  return (
    <div className="min-h-screen bg-background text-foreground dashboard-bg">
      <SiteHeader />
      <main id={pathname.startsWith("/workspace") ? "main" : undefined} tabIndex={pathname.startsWith("/workspace") ? -1 : undefined} className={pathname.startsWith("/workspace") ? "workspace-home" : "container py-10"}>
        {!pathname.startsWith("/workspace") && <span className="eyebrow">§ Pflege & Beweiskette</span>}
        <h1 className={pathname.startsWith("/workspace") ? "text-3xl font-semibold tracking-tight" : "font-editorial mt-3 text-4xl leading-tight md:text-5xl"}>
          Pflege-Log.
        </h1>
        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          {pathname.startsWith("/workspace") ? "Wähle ein Tier, dokumentiere seine Versorgung und behalte Aufgaben, Dokumente und Haltung im Blick." : "Jeder Eintrag wird mit dem vorherigen verkettet und ist unveränderbar — der Verlauf bleibt nachvollziehbar."}
        </p>
        <div className="mt-8">
          <SentinelView live initialTab={pathname.startsWith("/workspace") ? "care" : "overview"} />
        </div>
      </main>
      <SiteFooter />
    </div>
  );
};

export default Care;
