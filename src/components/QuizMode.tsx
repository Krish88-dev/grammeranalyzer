import { useMemo, useState } from "react";
import { Check, RefreshCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EOI, type Result } from "@/lib/grammar";

type Question = { kind: "FIRST" | "FOLLOW"; nt: string; answer: string[] };

const norm = (s: string) =>
  s
    .replace(/[{},]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map((t) => (["eps", "epsilon", "e"].includes(t.toLowerCase()) ? "ε" : t));

export function QuizMode({ result }: { result: Result }) {
  const pool = useMemo<Question[]>(() => {
    const qs: Question[] = [];
    for (const n of result.grammar.nonTerminals) {
      qs.push({ kind: "FIRST", nt: n, answer: result.first[n] ?? [] });
      qs.push({ kind: "FOLLOW", nt: n, answer: result.follow[n] ?? [] });
    }
    return qs;
  }, [result]);

  const [idx, setIdx] = useState(() => Math.floor(Math.random() * Math.max(pool.length, 1)));
  const [value, setValue] = useState("");
  const [checked, setChecked] = useState<null | { correct: boolean; missing: string[]; extra: string[] }>(
    null,
  );
  const [score, setScore] = useState({ right: 0, total: 0 });

  const q = pool[idx % Math.max(pool.length, 1)];
  if (!q) return null;

  const check = () => {
    const given = new Set(norm(value));
    const expected = new Set(q.answer);
    const missing = [...expected].filter((t) => !given.has(t));
    const extra = [...given].filter((t) => !expected.has(t));
    const correct = missing.length === 0 && extra.length === 0;
    setChecked({ correct, missing, extra });
    setScore((s) => ({ right: s.right + (correct ? 1 : 0), total: s.total + 1 }));
  };

  const next = () => {
    setIdx(Math.floor(Math.random() * pool.length));
    setValue("");
    setChecked(null);
  };

  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">Quiz mode</h2>
          <p className="text-sm text-muted-foreground">
            Type the set yourself — separate symbols with spaces (use ε and {EOI}).
          </p>
        </div>
        <span className="rounded-full bg-secondary px-3 py-1 text-xs font-semibold">
          Score {score.right}/{score.total}
        </span>
      </div>

      <p className="mt-4 font-mono text-base">
        {q.kind}(<span className="text-primary">{q.nt}</span>) = ?
      </p>

      <div className="mt-3 flex flex-wrap gap-2">
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && (checked ? next() : check())}
          placeholder="( id"
          spellCheck={false}
          className="min-w-0 flex-1 rounded-xl border border-input bg-background px-4 py-2 font-mono text-sm outline-none focus:border-ring focus:ring-2 focus:ring-ring/25"
        />
        {checked ? (
          <Button variant="secondary" onClick={next}>
            <RefreshCw className="h-4 w-4" /> Next
          </Button>
        ) : (
          <Button onClick={check} disabled={!value.trim()}>
            Check
          </Button>
        )}
      </div>

      {checked && (
        <div
          className={
            "animate-rise mt-3 rounded-xl p-3 text-sm " +
            (checked.correct ? "bg-primary/10 text-primary" : "bg-destructive/10 text-destructive")
          }
        >
          <p className="flex items-center gap-2 font-medium">
            {checked.correct ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" />}
            {checked.correct ? "Correct!" : "Not quite."}
          </p>
          {!checked.correct && (
            <p className="mt-1 font-mono text-xs text-foreground/80">
              Answer: {"{ "}
              {q.answer.join(", ")}
              {" }"}
              {checked.missing.length > 0 && ` · missing: ${checked.missing.join(", ")}`}
              {checked.extra.length > 0 && ` · extra: ${checked.extra.join(", ")}`}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
