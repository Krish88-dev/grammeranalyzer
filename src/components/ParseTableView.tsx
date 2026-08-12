import { EOI, type ParseTable } from "@/lib/grammar";

export function ParseTableView({
  table,
  onCell,
  selected,
}: {
  table: ParseTable;
  onCell?: (nt: string, term: string) => void;
  selected?: { nt: string; term: string } | null;
}) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">LL(1) parsing table</h2>
          <p className="text-sm text-muted-foreground">
            M[A, a] holds the production to apply when A is on the stack and a is the lookahead.
          </p>
        </div>
        <span
          className={
            "rounded-full px-3 py-1 text-xs font-semibold " +
            (table.isLL1
              ? "bg-primary/10 text-primary"
              : "bg-destructive/10 text-destructive")
          }
        >
          {table.isLL1 ? "Grammar is LL(1)" : `${table.conflicts.length} conflict(s) — not LL(1)`}
        </span>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr>
              <th className="sticky left-0 z-10 border border-border bg-secondary px-3 py-2 text-left font-semibold">
                
              </th>
              {table.columns.map((c) => (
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
            {table.rows.map((nt) => (
              <tr key={nt}>
                <th className="sticky left-0 z-10 border border-border bg-card px-3 py-2 text-left font-mono text-sm text-primary">
                  {nt}
                </th>
                {table.columns.map((c) => {
                  const cell = table.cells[nt]?.[c];
                  const count = cell?.productions.length ?? 0;
                  const isSel = selected?.nt === nt && selected?.term === c;
                  return (
                    <td
                      key={c}
                      onClick={() => count && onCell?.(nt, c)}
                      className={
                        "border border-border px-3 py-2 align-top font-mono text-xs transition-colors " +
                        (count === 0
                          ? "bg-background/40 text-muted-foreground/40"
                          : count > 1
                            ? "cursor-pointer bg-destructive/10 text-destructive"
                            : "cursor-pointer hover:bg-secondary/70 " +
                              (isSel ? "bg-primary/10 text-primary" : ""))
                      }
                    >
                      {count === 0
                        ? "—"
                        : cell!.productions.map((p) => (
                            <div key={p.raw} className="whitespace-nowrap">
                              {p.raw}
                            </div>
                          ))}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {table.conflicts.length > 0 && (
        <div className="mt-4 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm">
          <p className="font-semibold text-destructive">Conflicts</p>
          <ul className="mt-2 space-y-1 text-foreground/80">
            {table.conflicts.map((c) => (
              <li key={c.nt + c.terminal}>
                • M[<span className="font-mono">{c.nt}</span>,{" "}
                <span className="font-mono">{c.terminal}</span>] has{" "}
                {c.productions.length} productions:{" "}
                <span className="font-mono">{c.productions.map((p) => p.raw).join("  |  ")}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
