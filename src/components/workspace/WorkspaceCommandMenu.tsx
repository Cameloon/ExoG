import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Search } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { WorkspaceNavigationGuardContext } from "./navigation-guard";

export type WorkspaceCommand = { href: string; label: string; description?: string; keywords?: string };

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  commands: WorkspaceCommand[];
};

export function WorkspaceCommandMenu({ open, onOpenChange, commands }: Props) {
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const resultRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const navigate = useNavigate();
  const guard = useContext(WorkspaceNavigationGuardContext);
  const results = useMemo(() => {
    const search = query.trim().toLocaleLowerCase("de");
    return commands.filter((command) => `${command.label} ${command.description ?? ""} ${command.keywords ?? ""}`.toLocaleLowerCase("de").includes(search));
  }, [commands, query]);

  useEffect(() => { if (!open) setQuery(""); }, [open]);

  const choose = (href: string) => {
    if (guard && !guard.canNavigate()) return;
    onOpenChange(false);
    navigate(href);
  };
  const focusResult = (index: number) => resultRefs.current[index]?.focus();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="top-[12%] max-w-xl translate-y-0 gap-0 overflow-hidden p-0" aria-describedby="workspace-command-description">
        <DialogTitle className="sr-only">Bereiche und Funktionen</DialogTitle>
        <DialogDescription id="workspace-command-description" className="sr-only">
          Suche nach einem Arbeitsbereich und öffne ihn mit Eingabe oder Pfeiltasten.
        </DialogDescription>
        <div className="border-b border-border p-4">
          <label className="relative block">
            <span className="sr-only">Funktionen suchen</span>
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" aria-hidden="true" />
            <Input
              ref={inputRef}
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Funktion oder Bereich suchen …"
              className="pl-9"
              onKeyDown={(event) => {
                if (event.key === "ArrowDown" && results.length) { event.preventDefault(); focusResult(0); }
                if (event.key === "Enter" && results[0]) { event.preventDefault(); choose(results[0].href); }
              }}
            />
          </label>
        </div>
        <p role="status" className="sr-only">{results.length} {results.length === 1 ? "Funktion" : "Funktionen"} gefunden</p>
        <nav aria-label="Alle Arbeitsbereiche und Funktionen" className="max-h-[55dvh] overflow-y-auto overscroll-contain p-2">
          {results.map((command, index) => (
            <button
              key={command.href}
              ref={(element) => { resultRefs.current[index] = element; }}
              type="button"
              className="group flex w-full items-center justify-between gap-4 border border-transparent px-3 py-3 text-left hover:border-border hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              onClick={() => choose(command.href)}
              onKeyDown={(event) => {
                if (event.key === "ArrowDown") { event.preventDefault(); focusResult(Math.min(index + 1, results.length - 1)); }
                if (event.key === "ArrowUp") { event.preventDefault(); if (index === 0) inputRef.current?.focus(); else focusResult(index - 1); }
              }}
            >
              <span className="min-w-0">
                <span className="block text-sm font-medium">{command.label}</span>
                {command.description && <span className="mt-1 block text-xs text-muted-foreground">{command.description}</span>}
              </span>
              <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            </button>
          ))}
          {!results.length && <p className="px-3 py-8 text-center text-sm text-muted-foreground">Keine passende Funktion. Suche z. B. nach Pflege, Dokumenten oder Kontakten.</p>}
        </nav>
        <div className="border-t border-border px-4 py-2 font-mono text-[10px] text-muted-foreground">↑↓ navigieren · Eingabe öffnen · Esc schließen</div>
      </DialogContent>
    </Dialog>
  );
}
