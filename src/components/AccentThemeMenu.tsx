import { useState } from "react";
import { Palette } from "lucide-react";
import { ACCENT_OPTIONS, useAccentTheme, type AccentTheme } from "@/hooks/useAccentTheme";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

const labels: Record<AccentTheme, string> = {
  orange: "Orange",
  lila: "Lila",
  mono: "Graphit",
  forest: "Forest",
  lagoon: "Lagoon",
};

const titles: Record<AccentTheme, string> = {
  orange: "Orange",
  lila: "Lila",
  mono: "Graphit — bklit chart tokens",
  forest: "Forest — bklit teal",
  lagoon: "Lagoon — bklit cyan",
};

const swatches: Record<AccentTheme, string> = {
  orange: "#eab308",
  lila: "#818cf8",
  mono: "#a1a1aa",
  forest: "#14b8a6",
  lagoon: "#06b6d4",
};

export const AccentThemeMenu = () => {
  const { accent, setAccent } = useAccentTheme();
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="ghost" size="icon" aria-label="Akzentfarbe wählen" title="Akzentfarbe wählen">
          <Palette className="h-4 w-4" aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="center"
        sideOffset={8}
        className="w-auto max-w-[calc(100vw-1.5rem)] border-0 bg-transparent p-0 text-foreground shadow-none"
      >
        <div
          role="group"
          aria-label="Akzentfarbe wählen"
          className="flex flex-wrap items-center gap-1 border border-border bg-surface p-0.5 font-mono text-[10px] uppercase tracking-[0.15em]"
        >
          {ACCENT_OPTIONS.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => {
                setAccent(option);
                setOpen(false);
              }}
              aria-pressed={accent === option}
              title={titles[option]}
              className={`flex items-center gap-1.5 px-2.5 py-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                accent === option
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <span className="h-2 w-2" style={{ backgroundColor: swatches[option] }} aria-hidden="true" />
              {labels[option]}
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
};
