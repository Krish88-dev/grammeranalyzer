import { AlertTriangle, CheckCircle2 } from "lucide-react";
import type { Analysis } from "@/lib/grammar";

export function GrammarAnalysisView({ analysis }: { analysis: Analysis }) {
  const items: { label: string; detail: string }[] = [];
  analysis.leftRecursive.forEach((l) =>
    items.push({
      label: `${l.kind === "direct" ? "Direct" : "Indirect"} left recursion in ${l.nt}`,
      detail: "Left-recursive grammars are never LL(1) — eliminate the recursion first.",
    }),
  );
  analysis.needsLeftFactoring.forEach((l) =>
    items.push({
      label: `${l.nt} needs left factoring on "${l.prefix}"`,
      detail: l.productions.map((p) => p.raw).join("  |  "),
    }),
  );
  analysis.unreachable.forEach((n) =>
    items.push({ label: `${n} is unreachable`, detail: "No derivation from the start symbol reaches it." }),
  );
  analysis.nonProductive.forEach((n) =>
    items.push({ label: `${n} is non-productive`, detail: "It cannot derive any string of terminals." }),
  );

  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
      <h2 className="text-lg font-semibold">Grammar analysis</h2>
      {items.length === 0 ? (
        <p className="mt-3 flex items-center gap-2 text-sm text-primary">
          <CheckCircle2 className="h-4 w-4" /> No left recursion, no common prefixes, and every
          non-terminal is reachable and productive.
        </p>
      ) : (
        <ul className="mt-3 space-y-2">
          {items.map((it) => (
            <li key={it.label} className="flex gap-3 rounded-lg bg-secondary/60 px-3 py-2 text-sm">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
              <span className="min-w-0">
                <span className="font-medium">{it.label}</span>
                <span className="block font-mono text-xs text-muted-foreground">{it.detail}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
