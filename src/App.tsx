import { lazy, Suspense } from "react";
import { createBrowserRouter, RouterProvider } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/ThemeProvider";
import { isConfigured } from "@/config/external";
import { PageLoader } from "@/components/ui/loading-snake";
import { V2Scope } from "@/components/V2Scope";
import "@/i18n";

// Route-level code splitting: the public landing stays separate from the auth
// shell; the v2 design is the canonical landing page.
// AppShell (Clerk + Supabase, ~90 kB gz) is its own lazy chunk — public pages
// never fetch the auth runtime.
const LandingV2 = lazy(() => import("./pages/LandingV2.tsx"));
const Werte = lazy(() => import("./pages/Werte.tsx"));
const Impressum = lazy(() => import("./pages/Legal.tsx").then((m) => ({ default: m.Impressum })));
const Datenschutz = lazy(() => import("./pages/Legal.tsx").then((m) => ({ default: m.Datenschutz })));
const AppShell = lazy(() => import("./AppShell.tsx"));

const RouteFallback = () => <PageLoader label="Lade Seite" />;
const router = createBrowserRouter([
  { path: "/", element: <LandingV2 /> },
  { path: "/start", element: <LandingV2 /> },
  { path: "/v2", element: <LandingV2 /> },
  { path: "/werte", element: <V2Scope><Werte /></V2Scope> },
  { path: "/impressum", element: <V2Scope><Impressum /></V2Scope> },
  { path: "/datenschutz", element: <V2Scope><Datenschutz /></V2Scope> },
  { path: "/*", element: <AppShell /> },
]);

const ConfigMissing = () => (
  <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-8">
    <div className="max-w-xl border border-destructive/40 bg-surface p-8">
      <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-destructive">
        § Konfiguration fehlt
      </p>
      <h1 className="font-editorial mt-3 text-3xl">External backend not configured</h1>
      <p className="mt-4 text-sm text-muted-foreground">
        Open <code className="text-foreground">src/config/external.ts</code> and fill in
        your Supabase URL, Supabase anon key, and Clerk publishable key.
        See <code className="text-foreground">SETUP.md</code> for full instructions.
      </p>
    </div>
  </div>
);

const App = () => {
  if (!isConfigured()) return <ConfigMissing />;

  return (
    <ThemeProvider>
      <TooltipProvider>
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-background focus:px-4 focus:py-2 focus:text-foreground focus:ring-2 focus:ring-ring">
          Zum Inhalt springen
        </a>
        <Toaster />
        <Sonner />
        <Suspense fallback={<RouteFallback />}>
          <RouterProvider router={router} />
        </Suspense>
      </TooltipProvider>
    </ThemeProvider>
  );
};

export default App;
