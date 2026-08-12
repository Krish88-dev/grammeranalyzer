import { useMemo, useState } from "react";
import { ArrowRight, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Grammar } from "@/lib/grammar";
import { eliminateLeftRecursion, leftFactor } from "@/lib/transforms";

export function TransformPanel({
  grammar,
  currentText,
  onApply,
}: {
  grammar: Grammar;
  currentText: string;
  onApply: (text: string) => void;
}) {
  const [kind, setKind] = useState<"recursion" | "factor">("recursion");
  const out = useMemo(
    () => (kind === "recursion" ? eliminateLeftRecursion(grammar) : leftFactor(grammar)),
    [grammar, kind],
  );

  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Grammar transformations</h2>
          <p className="text-sm text-muted-foreground">
            Rewrite the grammar into a form that an LL(1) parser can handle.
          </p>
        </div>
        <div className="inline-flex rounded-lg bg-secondary p-0.5">
          {(
            [
              ["recursion", "Remove left recursion"],
              ["factor", "Left factor"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              onClick={() => setKind(k)}
              className={
                "rounded-md px-3 py-1 text-xs font-medium transition-colors " +
                (kind === k ? "bg-background text-foreground shadow-sm" : "text-muted-foreground")
              }
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:items-center">
        <div>
          <h3 className="text-xs font-semibold tracking-wide uppercase text-muted-foreground">
            Before
          </h3>
          <pre className="mt-2 overflow-x-auto rounded-xl bg-secondary/50 p-3 font-mono text-xs leading-6">
            {currentText.trim()}
          </pre>
        </div>
        <ArrowRight className="mx-auto hidden h-5 w-5 text-muted-foreground md:block" />
        <div>
          <h3 className="text-xs font-semibold tracking-wide uppercase text-muted-foreground">
            After
          </h3>
          <pre className="mt-2 overflow-x-auto rounded-xl bg-primary/5 p-3 font-mono text-xs leading-6">
            {out.text}
          </pre>
        </div>
      </div>

      {out.notes.length > 0 && (
        <ul className="mt-3 space-y-1 text-xs text-muted-foreground">
          {out.notes.map((n, i) => (
            <li key={i}>• {n}</li>
          ))}
        </ul>
      )}

      <div className="mt-4">
        {out.changed ? (
          <Button onClick={() => onApply(out.text)}>
            <Wand2 className="h-4 w-4" /> Use transformed grammar
          </Button>
        ) : (
          <p className="text-sm text-muted-foreground">
            Nothing to change — the grammar is already in this form.
          </p>
        )}
      </div>
    </div>
  );
}
