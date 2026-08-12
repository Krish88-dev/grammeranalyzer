import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Copy, Download, Eraser, FileText, Play, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { SetTable } from "@/components/SetTable";
import { GrammarTable, rowsToText, textToRows, type Row } from "@/components/GrammarTable";
import { ThemeToggle } from "@/components/ThemeToggle";
import { ParseTableView } from "@/components/ParseTableView";
import { SLRTableView } from "@/components/SLRTableView";
import { buildSLRTable } from "@/lib/slr";
import { buildLALRTable } from "@/lib/lalr";
import { ParseSimulator } from "@/components/ParseSimulator";
import { GrammarAnalysisView } from "@/components/GrammarAnalysisView";
import { TransformPanel } from "@/components/TransformPanel";
import { QuizMode } from "@/components/QuizMode";
import {
  EXAMPLE_GRAMMAR,
  GRAMMAR_LIBRARY,
  analyzeGrammar,
  buildParseTable,
  computeSets,
  parseGrammar,
  type Result,
} from "@/lib/grammar";
import {
  decodeGrammar,
  download,
  encodeGrammar,
  setsToCSV,
  tableToCSV,
  toMarkdown,
} from "@/lib/exports";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "FirstFollow Lab — FIRST & FOLLOW Set Calculator" },
      {
        name: "description",
        content:
          "Compute FIRST and FOLLOW sets for any context-free grammar with a step-by-step explanation of every rule applied.",
      },
      { property: "og:title", content: "FirstFollow Lab — FIRST & FOLLOW Set Calculator" },
      {
        property: "og:description",
        content:
          "Enter a context-free grammar and watch the fixed-point FIRST and FOLLOW algorithms run, step by step.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const [text, setText] = useState(EXAMPLE_GRAMMAR);
  const [mode, setMode] = useState<"table" | "text">("table");
  const [rows, setRows] = useState<Row[]>(() => [
    ...textToRows(EXAMPLE_GRAMMAR),
    { lhs: "", rhs: "" },
  ]);
  const [result, setResult] = useState<Result | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [showSteps, setShowSteps] = useState(false);
  const [focus, setFocus] = useState<{ kind: "FIRST" | "FOLLOW"; nt: string } | null>(null);
  const [cellFocus, setCellFocus] = useState<{ nt: string; term: string } | null>(null);
  const [showQuiz, setShowQuiz] = useState(false);

  const table = useMemo(() => (result ? buildParseTable(result) : null), [result]);
  const slrTable = useMemo(() => (result ? buildSLRTable(result) : null), [result]);
  const lalrTable = useMemo(() => (result ? buildLALRTable(result) : null), [result]);
  const analysis = useMemo(() => (result ? analyzeGrammar(result.grammar) : null), [result]);

  const loadText = (next: string) => {
    setText(next);
    setRows([...textToRows(next), { lhs: "", rhs: "" }]);
  };

  const updateRows = (next: Row[]) => {
    setRows(next);
    setText(rowsToText(next));
  };

  const calculate = (source?: string) => {
    const src = source ?? text;
    const { grammar, errors: errs } = parseGrammar(src);
    if (!grammar) {
      setErrors(errs);
      setResult(null);
      setFocus(null);
      return;
    }
    setErrors([]);
    setResult(computeSets(grammar));
    setFocus(null);
    setCellFocus(null);
  };

  const clear = () => {
    setText("");
    setRows([{ lhs: "", rhs: "" }]);
    setResult(null);
    setErrors([]);
    setFocus(null);
    setCellFocus(null);
  };

  // load a shared grammar from the URL
  useEffect(() => {
    const g = new URLSearchParams(window.location.search).get("g");
    if (!g) return;
    const decoded = decodeGrammar(g);
    if (decoded) {
      loadText(decoded);
      calculate(decoded);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Ctrl/Cmd + Enter calculates from anywhere
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault();
        calculate();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const applyTransform = (next: string) => {
    loadText(next);
    calculate(next);
    toast.success("Transformed grammar applied");
  };

  const share = async () => {
    const url = `${window.location.origin}${window.location.pathname}?g=${encodeGrammar(text)}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Share link copied to clipboard");
    } catch {
      toast.error("Could not copy the link");
    }
  };

  const focusSteps = useMemo(() => {
    if (!result || !focus) return [];
    return result.steps.filter((s) => s.set === focus.kind && s.symbol === focus.nt);
  }, [result, focus]);

  const focusProductions = useMemo(() => {
    if (!result || !focus) return [];
    return result.grammar.productions.filter((p) =>
      focus.kind === "FIRST" ? p.lhs === focus.nt : p.rhs.includes(focus.nt),
    );
  }, [result, focus]);

  return (
    <div className="relative min-h-screen">
      <div className="grid-paper pointer-events-none absolute inset-0" aria-hidden />
      <div className="relative mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-12">
        <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="min-w-0">
              <h1 className="truncate text-2xl font-bold sm:text-3xl">FirstFollow Lab</h1>
              <p className="truncate text-sm text-muted-foreground">
                FIRST &amp; FOLLOW sets for context-free grammars
              </p>
            </div>
          </div>
          <ThemeToggle />
        </header>

        <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
          <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-lg font-semibold">Grammar</h2>
              <div className="inline-flex rounded-lg bg-secondary p-0.5">
                {(["table", "text"] as const).map((m) => (
                  <button
                    key={m}
                    onClick={() => {
                      if (m === "table") setRows([...textToRows(text), { lhs: "", rhs: "" }]);
                      setMode(m);
                    }}
                    className={
                      "rounded-md px-3 py-1 text-xs font-medium capitalize transition-colors " +
                      (mode === m
                        ? "bg-background text-foreground shadow-sm"
                        : "text-muted-foreground")
                    }
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
            {mode === "table" ? (
              <GrammarTable rows={rows} onChange={updateRows} />
            ) : (
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              spellCheck={false}
              rows={10}
              placeholder={"E -> T E'\nE' -> + T E' | ε"}
              className="mt-3 w-full resize-y rounded-xl border border-input bg-background p-4 font-mono text-sm leading-7 outline-none focus:border-ring focus:ring-2 focus:ring-ring/25"
            />
            )}
            <p className="mt-2 text-xs text-muted-foreground">
              {mode === "table"
                ? "One production per row, JFLAP style · separate symbols with spaces · use the + button for ε"
                : "One production per line · use | for alternatives and ε for empty"}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button onClick={() => calculate()}>
                <Play className="h-4 w-4" /> Calculate
              </Button>
              <Button variant="outline" onClick={clear}>
                <Eraser className="h-4 w-4" /> Clear
              </Button>
              <Button variant="outline" onClick={share}>
                <Copy className="h-4 w-4" /> Share link
              </Button>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Tip: press <kbd className="rounded bg-secondary px-1 font-mono">Ctrl</kbd> +{" "}
              <kbd className="rounded bg-secondary px-1 font-mono">Enter</kbd> to calculate.
            </p>

            <div className="mt-4">
              <h3 className="flex items-center gap-2 text-xs font-semibold tracking-wide uppercase text-muted-foreground">
                <Sparkles className="h-3.5 w-3.5" /> Grammar library
              </h3>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {GRAMMAR_LIBRARY.map((g) => (
                  <button
                    key={g.name}
                    onClick={() => loadText(g.text)}
                    className="rounded-xl border border-border p-3 text-left transition-colors hover:border-ring hover:bg-secondary/60"
                  >
                    <span className="block text-sm font-medium">{g.name}</span>
                    <span className="block text-xs text-muted-foreground">{g.description}</span>
                  </button>
                ))}
              </div>
            </div>

            {errors.length > 0 && (
              <div className="animate-rise mt-4 rounded-xl border border-destructive/40 bg-destructive/10 p-4">
                <p className="text-sm font-semibold text-destructive">
                  {errors.length} problem{errors.length > 1 ? "s" : ""} in the grammar
                </p>
                <ul className="mt-2 space-y-1 text-sm text-foreground/80">
                  {errors.map((e) => (
                    <li key={e}>• {e}</li>
                  ))}
                </ul>
              </div>
            )}

            {result && (
              <div className="animate-rise mt-4 space-y-3 rounded-xl bg-secondary/50 p-4 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <Label htmlFor="steps" className="cursor-pointer font-medium">
                    Show Steps
                  </Label>
                  <Switch id="steps" checked={showSteps} onCheckedChange={setShowSteps} />
                </div>
                <p className="text-xs text-muted-foreground">
                  Start symbol{" "}
                  <span className="font-mono text-primary">{result.grammar.start}</span> ·{" "}
                  {result.grammar.nonTerminals.length} non-terminals ·{" "}
                  {result.grammar.terminals.length} terminals · fixed point reached after{" "}
                  {result.passes} passes
                </p>
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-semibold text-muted-foreground">Non-terminals</span>
                    {result.grammar.nonTerminals.map((n) => (
                      <span
                        key={n}
                        className="rounded-md bg-primary/10 px-2 py-0.5 font-mono text-xs text-primary"
                      >
                        {n}
                      </span>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-semibold text-muted-foreground">Terminals</span>
                    {result.grammar.terminals.map((t) => (
                      <span
                        key={t}
                        className="rounded-md bg-background px-2 py-0.5 font-mono text-xs text-muted-foreground"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </section>

          <section className="space-y-6">
            {!result && errors.length === 0 && (
              <div className="rounded-2xl border border-dashed border-border p-10 text-center">
                <p className="text-sm text-muted-foreground">
                  Enter a grammar and press Calculate to see FIRST and FOLLOW sets.
                </p>
              </div>
            )}
            {result && (
              <>
                <SetTable
                  title="FIRST sets"
                  subtitle="Terminals that can begin a string derived from each non-terminal"
                  sets={result.first}
                  order={result.grammar.nonTerminals}
                  selected={focus?.kind === "FIRST" ? focus.nt : null}
                  onSelect={(nt) => setFocus({ kind: "FIRST", nt })}
                />
                <SetTable
                  title="FOLLOW sets"
                  subtitle="Terminals that can appear immediately after each non-terminal"
                  sets={result.follow}
                  order={result.grammar.nonTerminals}
                  selected={focus?.kind === "FOLLOW" ? focus.nt : null}
                  onSelect={(nt) => setFocus({ kind: "FOLLOW", nt })}
                />
              </>
            )}
          </section>
        </div>

        {result && focus && (
          <section className="animate-rise mt-6 rounded-2xl border border-border bg-card p-5 shadow-sm">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
              <h2 className="min-w-0 text-lg font-semibold">
                Why {focus.kind}(<span className="font-mono text-primary">{focus.nt}</span>) ={" "}
                <span className="font-mono text-sm">
                  {"{ "}
                  {(focus.kind === "FIRST" ? result.first : result.follow)[focus.nt]?.join(", ")}
                  {" }"}
                </span>
              </h2>
              <Button variant="ghost" size="icon" aria-label="Close" onClick={() => setFocus(null)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="mt-4 grid gap-6 md:grid-cols-2">
              <div>
                <h3 className="text-xs font-semibold tracking-wide uppercase text-muted-foreground">
                  Relevant productions
                </h3>
                <ul className="mt-2 space-y-1.5">
                  {focusProductions.map((p) => (
                    <li key={p.raw} className="rounded-lg bg-secondary/60 px-3 py-2 font-mono text-sm">
                      {p.raw}
                    </li>
                  ))}
                  {focus.kind === "FOLLOW" && focus.nt === result.grammar.start && (
                    <li className="rounded-lg bg-accent/20 px-3 py-2 text-sm">
                      {focus.nt} is the start symbol, so $ is in its FOLLOW set by definition.
                    </li>
                  )}
                </ul>
              </div>
              <div>
                <h3 className="text-xs font-semibold tracking-wide uppercase text-muted-foreground">
                  Rules applied
                </h3>
                <ol className="mt-2 space-y-2">
                  {focusSteps.map((s, i) => (
                    <li key={i} className="flex gap-3 text-sm">
                      <span className="mt-0.5 shrink-0 rounded-md bg-primary/10 px-2 py-0.5 font-mono text-xs text-primary">
                        + {s.added}
                      </span>
                      <span className="min-w-0 text-foreground/80">{s.reason}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </section>
        )}

        {result && table && analysis && (
          <div className="mt-6 space-y-6">
            <GrammarAnalysisView analysis={analysis} />
            <ParseTableView
              table={table}
              selected={cellFocus}
              onCell={(nt, term) => setCellFocus({ nt, term })}
            />
            {cellFocus && (
              <section className="animate-rise rounded-2xl border border-border bg-card p-5 shadow-sm">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                  <h2 className="min-w-0 text-lg font-semibold">
                    Why M[<span className="font-mono text-primary">{cellFocus.nt}</span>,{" "}
                    <span className="font-mono text-primary">{cellFocus.term}</span>]
                  </h2>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Close"
                    onClick={() => setCellFocus(null)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
                <ul className="mt-3 space-y-2 text-sm">
                  {(table.cells[cellFocus.nt]?.[cellFocus.term]?.reasons ?? []).map((r, i) => (
                    <li key={i} className="rounded-lg bg-secondary/60 px-3 py-2">
                      {r}
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {slrTable && <SLRTableView table={slrTable} />}
            {lalrTable && (
              <SLRTableView
                table={lalrTable}
                title="LALR(1) parsing table"
                subtitle="Canonical LR(1) states merged by core; reductions use the merged lookahead sets."
                kind="LALR(1)"
                itemsLabel="Merged LR(1) item sets"
              />
            )}
            <ParseSimulator result={result} table={table} />
            <TransformPanel
              grammar={result.grammar}
              currentText={text}
              onApply={applyTransform}
            />

            <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold">Practice</h2>
                  <p className="text-sm text-muted-foreground">
                    Test yourself on the FIRST and FOLLOW sets of this grammar.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Label htmlFor="quiz" className="cursor-pointer text-sm font-medium">
                    Quiz mode
                  </Label>
                  <Switch id="quiz" checked={showQuiz} onCheckedChange={setShowQuiz} />
                </div>
              </div>
            </div>
            {showQuiz && <QuizMode result={result} />}

            <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
              <h2 className="text-lg font-semibold">Export</h2>
              <p className="text-sm text-muted-foreground">
                Download the results or copy a full Markdown report for your notes.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  onClick={() => download("first-follow.csv", setsToCSV(result), "text/csv")}
                >
                  <Download className="h-4 w-4" /> FIRST/FOLLOW CSV
                </Button>
                <Button
                  variant="outline"
                  onClick={() => download("parse-table.csv", tableToCSV(table), "text/csv")}
                >
                  <Download className="h-4 w-4" /> Parse table CSV
                </Button>
                <Button
                  variant="outline"
                  onClick={() =>
                    download("report.md", toMarkdown(result, table), "text/markdown")
                  }
                >
                  <FileText className="h-4 w-4" /> Markdown report
                </Button>
                <Button
                  variant="secondary"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(toMarkdown(result, table));
                      toast.success("Markdown report copied");
                    } catch {
                      toast.error("Could not copy the report");
                    }
                  }}
                >
                  <Copy className="h-4 w-4" /> Copy report
                </Button>
              </div>
            </div>
          </div>
        )}

        {result && showSteps && (
          <section className="animate-rise mt-6 rounded-2xl border border-border bg-card p-5 shadow-sm">
            <h2 className="text-lg font-semibold">Step-by-step derivation</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Every addition made by the iterative fixed-point algorithm, in order.
            </p>
            <ol className="mt-4 space-y-2">
              {result.steps.map((s, i) => (
                <li
                  key={i}
                  className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 rounded-lg border border-border/60 px-3 py-2 text-sm"
                >
                  <span className="shrink-0 rounded-md bg-secondary px-2 py-0.5 font-mono text-xs">
                    {s.set}({s.symbol}) += {s.added}
                  </span>
                  <span className="min-w-0 text-foreground/80">{s.reason}</span>
                </li>
              ))}
            </ol>
          </section>
        )}

        <footer className="mt-10 text-center text-xs text-muted-foreground">
          Built for compiler design students · FIRST, FOLLOW, LL(1) table & parser
        </footer>
      </div>
    </div>
  );
}
