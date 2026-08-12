import { useState } from "react";
import { Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ParseTreeView } from "@/components/ParseTreeView";
import {
  parseWithTree,
  tokenize,
  type ParseTable,
  type Result,
  type TraceRow,
  type TreeNode,
} from "@/lib/grammar";

type Run = {
  trace: TraceRow[];
  accepted: boolean;
  error?: string;
  tree: TreeNode | null;
  derivation: string[];
  tokens: string[];
};

const TABS = ["trace", "tree", "derivation"] as const;

export function ParseSimulator({ result, table }: { result: Result; table: ParseTable }) {
  const [input, setInput] = useState("");
  const [run, setRun] = useState<Run | null>(null);
  const [tab, setTab] = useState<(typeof TABS)[number]>("trace");

  const go = () => {
    const tokens = tokenize(input, result.grammar);
    setRun({ ...parseWithTree(result, table, tokens), tokens });
    setTab("trace");
  };

  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
      <h2 className="text-lg font-semibold">Parse a string</h2>
      <p className="text-sm text-muted-foreground">
        Runs the table-driven LL(1) stack algorithm, then shows the parse tree and leftmost
        derivation.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && go()}
          placeholder="id + id * id"
          spellCheck={false}
          className="min-w-0 flex-1 rounded-xl border border-input bg-background px-4 py-2 font-mono text-sm outline-none focus:border-ring focus:ring-2 focus:ring-ring/25"
        />
        <Button onClick={go} disabled={!input.trim()}>
          <Play className="h-4 w-4" /> Parse
        </Button>
      </div>

      {run && (
        <div className="animate-rise mt-4">
          <div
            className={
              "rounded-xl p-3 text-sm font-medium " +
              (run.accepted ? "bg-primary/10 text-primary" : "bg-destructive/10 text-destructive")
            }
          >
            {run.accepted
              ? `Accepted — "${run.tokens.join(" ")}" is in the language.`
              : `Rejected — ${run.error}`}
          </div>

          <div className="mt-3 inline-flex rounded-lg bg-secondary p-0.5">
            {TABS.map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                disabled={t !== "trace" && !run.accepted}
                className={
                  "rounded-md px-3 py-1 text-xs font-medium capitalize transition-colors disabled:opacity-40 " +
                  (tab === t ? "bg-background text-foreground shadow-sm" : "text-muted-foreground")
                }
              >
                {t}
              </button>
            ))}
          </div>

          {tab === "trace" && (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-secondary">
                    <th className="border border-border px-3 py-2 text-left">Stack</th>
                    <th className="border border-border px-3 py-2 text-left">Input</th>
                    <th className="border border-border px-3 py-2 text-left">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {run.trace.map((r, i) => (
                    <tr key={i} className={r.ok ? "" : "bg-destructive/10 text-destructive"}>
                      <td className="border border-border px-3 py-1.5 font-mono">{r.stack}</td>
                      <td className="border border-border px-3 py-1.5 font-mono">{r.input}</td>
                      <td className="border border-border px-3 py-1.5">{r.action}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === "tree" && run.tree && (
            <div className="mt-3 overflow-x-auto rounded-xl bg-secondary/40 p-4">
              <ParseTreeView tree={run.tree} nonTerminals={result.grammar.nonTerminals} />
            </div>
          )}

          {tab === "derivation" && (
            <ol className="mt-3 space-y-1">
              {run.derivation.map((d, i) => (
                <li key={i} className="flex gap-3 font-mono text-xs">
                  <span className="shrink-0 text-muted-foreground">{i === 0 ? "  " : "⇒"}</span>
                  <span className="min-w-0 break-words">{d}</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </div>
  );
}
