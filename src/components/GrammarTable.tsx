import { Trash2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EPS } from "@/lib/grammar";

export type Row = { lhs: string; rhs: string };

export function textToRows(text: string): Row[] {
  const rows: Row[] = [];
  for (const line of text.split("\n")) {
    const raw = line.trim();
    if (!raw || raw.startsWith("//") || raw.startsWith("#")) continue;
    const parts = raw.split(/->|::=|→/);
    const lhs = (parts[0] ?? "").trim();
    const body = (parts[1] ?? "").trim();
    if (parts.length < 2) {
      rows.push({ lhs: raw, rhs: "" });
      continue;
    }
    for (const alt of body.split("|")) rows.push({ lhs, rhs: alt.trim() });
  }
  return rows;
}

export function rowsToText(rows: Row[]): string {
  return rows
    .filter((r) => r.lhs.trim() || r.rhs.trim())
    .map((r) => `${r.lhs.trim()} -> ${r.rhs.trim()}`)
    .join("\n");
}

export function GrammarTable({
  rows,
  onChange,
}: {
  rows: Row[];
  onChange: (rows: Row[]) => void;
}) {
  const set = (i: number, patch: Partial<Row>) => {
    const next = rows.map((r, j) => (i === j ? { ...r, ...patch } : r));
    if (i === rows.length - 1 && (next[i]!.lhs.trim() || next[i]!.rhs.trim()))
      next.push({ lhs: "", rhs: "" });
    onChange(next);
  };

  return (
    <div className="mt-3 overflow-hidden rounded-xl border border-input">
      <div className="grid grid-cols-[minmax(0,7rem)_1.5rem_minmax(0,1fr)_2.5rem] items-center gap-2 border-b border-border bg-secondary/50 px-3 py-2 text-xs font-semibold tracking-wide uppercase text-muted-foreground">
        <span>Variable</span>
        <span />
        <span>Production</span>
        <span />
      </div>
      {rows.map((r, i) => (
        <div
          key={i}
          className="grid grid-cols-[minmax(0,7rem)_1.5rem_minmax(0,1fr)_2.5rem] items-center gap-2 border-b border-border/60 px-3 py-1.5 last:border-0"
        >
          <input
            value={r.lhs}
            onChange={(e) => set(i, { lhs: e.target.value })}
            spellCheck={false}
            aria-label={`Left-hand side of production ${i + 1}`}
            className="w-full rounded-md bg-transparent px-2 py-1.5 font-mono text-sm outline-none focus:bg-background focus:ring-2 focus:ring-ring/25"
          />
          <span className="text-center font-mono text-sm text-muted-foreground">→</span>
          <input
            value={r.rhs}
            onChange={(e) => set(i, { rhs: e.target.value })}
            spellCheck={false}
            aria-label={`Right-hand side of production ${i + 1}`}
            placeholder={i === rows.length - 1 ? "symbols separated by spaces" : ""}
            className="w-full rounded-md bg-transparent px-2 py-1.5 font-mono text-sm outline-none focus:bg-background focus:ring-2 focus:ring-ring/25"
          />
          <div className="flex justify-end">
            {i < rows.length - 1 ? (
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Delete production ${i + 1}`}
                onClick={() => onChange(rows.filter((_, j) => j !== i))}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            ) : (
              <Button
                variant="ghost"
                size="icon"
                aria-label="Insert ε"
                onClick={() => set(i, { rhs: EPS })}
              >
                <Plus className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}