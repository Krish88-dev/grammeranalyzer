import { useState } from "react";
import { EOI } from "@/lib/grammar";
import { formatAction, itemToString, type SLRTable } from "@/lib/slr";

export function SLRTableView({
  table,
  title = "SLR(1) parsing table",
  subtitle = "Built from the LR(0) item sets; reductions are placed on FOLLOW of the left-hand side.",
  kind = "SLR(1)",
  itemsLabel = "Canonical LR(0) item sets",
}: {
  table: SLRTable;
  title?: string;
  subtitle?: string;
  kind?: string;
  itemsLabel?: string;
}) {
  const [focus, setFocus] = useState<{ state: number; sym: string } | null>(null);
  const cellActions = focus ? (table.action[focus.state]?.[focus.sym] ?? []) : [];

  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">{title}</h2>
          <p className="text-sm text-muted-foreground">{subtitle}</p>
        </div>
        <span
          className={
            "rounded-full px-3 py-1 text-xs font-semibold " +
            (table.isSLR ? "bg-primary/10 text-primary" : "bg-destructive/10 text-destructive")
          }
        >
          {table.isSLR
            ? `Grammar is ${kind}`
            : `${table.conflicts.length} conflict(s) — not ${kind}`}
        </span>
      </div>

      <div className="mt-4 flex flex-wrap gap-2 text-xs">
        {table.productions.map((p, i) => (
          <span key={i} className="rounded-lg bg-secondary/60 px-2 py-1 font-mono">
            {i}: {p.raw}
          </span>
        ))}
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr>
              <th rowSpan={2} className="border border-border bg-secondary px-3 py-2 font-semibold">
                State
              </th>
              <th
                colSpan={table.terminals.length}
                className="border border-border bg-secondary px-3 py-1 text-xs font-semibold"
              >
                ACTION
              </th>
              <th
                colSpan={table.nonTerminals.length}
                className="border border-border bg-secondary px-3 py-1 text-xs font-semibold"
              >
                GOTO
              </th>
            </tr>
            <tr>
              {[...table.terminals, ...table.nonTerminals].map((c) => (
                <th
                  key={c}
                  className="border border-border bg-secondary px-3 py-2 text-left font-mono text-xs font-semibold"
                >
                  {c === EOI ? "$" : c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.states.map((st) => (
              <tr key={st.id}>
                <th className="border border-border bg-card px-3 py-2 font-mono text-sm text-primary">
                  I{st.id}
                </th>
                {table.terminals.map((t) => {
                  const acts = table.action[st.id]?.[t] ?? [];
                  const sel = focus?.state === st.id && focus?.sym === t;
                  return (
                    <td
                      key={t}
                      onClick={() => acts.length && setFocus({ state: st.id, sym: t })}
                      className={
                        "border border-border px-3 py-2 text-center font-mono text-xs " +
                        (acts.length === 0
                          ? "bg-background/40 text-muted-foreground/40"
                          : acts.length > 1
                            ? "cursor-pointer bg-destructive/10 text-destructive"
                            : "cursor-pointer hover:bg-secondary/70 " +
                              (sel ? "bg-primary/10 text-primary" : ""))
                      }
                    >
                      {acts.length === 0
                        ? "—"
                        : acts.map((a, i) => (
                            <span key={i} className="mx-0.5">
                              {formatAction(a, table)}
                            </span>
                          ))}
                    </td>
                  );
                })}
                {table.nonTerminals.map((n) => {
                  const g = table.goto[st.id]?.[n];
                  return (
                    <td
                      key={n}
                      className={
                        "border border-border px-3 py-2 text-center font-mono text-xs " +
                        (g === undefined ? "bg-background/40 text-muted-foreground/40" : "")
                      }
                    >
                      {g === undefined ? "—" : g}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {focus && cellActions.length > 0 && (
        <div className="mt-4 rounded-xl border border-border bg-secondary/40 p-4 text-sm">
          <p className="font-semibold">
            Why ACTION[I{focus.state}, {focus.sym}]
          </p>
          <ul className="mt-2 space-y-1 text-foreground/80">
            {cellActions.map((a, i) => (
              <li key={i}>• {a.reason}</li>
            ))}
          </ul>
        </div>
      )}

      <details className="mt-4 rounded-xl border border-border p-4">
        <summary className="cursor-pointer text-sm font-semibold">
          {itemsLabel} ({table.states.length} states)
        </summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {table.states.map((st) => (
            <div key={st.id} className="rounded-lg bg-secondary/50 p-3">
              <p className="font-mono text-xs font-semibold text-primary">I{st.id}</p>
              <ul className="mt-1 space-y-0.5 font-mono text-xs">
                {st.items.map((it, i) => (
                  <li key={i}>
                    {itemToString(it)}
                    {st.lookaheads?.[i] ? (
                      <span className="text-muted-foreground">, {st.lookaheads[i]}</span>
                    ) : null}
                  </li>
                ))}
              </ul>
              {Object.keys(st.transitions).length > 0 && (
                <p className="mt-2 font-mono text-[11px] text-muted-foreground">
                  {Object.entries(st.transitions)
                    .map(([s, t]) => `${s} → I${t}`)
                    .join(", ")}
                </p>
              )}
            </div>
          ))}
        </div>
      </details>

      {table.conflicts.length > 0 && (
        <div className="mt-4 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm">
          <p className="font-semibold text-destructive">Conflicts</p>
          <ul className="mt-2 space-y-1 text-foreground/80">
            {table.conflicts.map((c, i) => (
              <li key={i}>
                • <span className="font-mono">I{c.state}</span> on{" "}
                <span className="font-mono">{c.symbol}</span>: {c.kind} —{" "}
                <span className="font-mono">
                  {c.actions.map((a) => formatAction(a, table)).join(" / ")}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
