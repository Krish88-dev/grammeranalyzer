export const EPS = "ε";
export const EOI = "$";

export type Production = { lhs: string; rhs: string[]; raw: string };
export type Grammar = {
  productions: Production[];
  nonTerminals: string[];
  terminals: string[];
  start: string;
};
export type Step = {
  set: "FIRST" | "FOLLOW";
  symbol: string;
  added: string;
  reason: string;
  pass: number;
};
export type Result = {
  grammar: Grammar;
  first: Record<string, string[]>;
  follow: Record<string, string[]>;
  nullable: Record<string, boolean>;
  steps: Step[];
  passes: number;
};

const EPS_ALIASES = new Set([EPS, "eps", "epsilon", "&", "#", "''", '""', "lambda", "λ"]);

export function parseGrammar(text: string): { grammar?: Grammar; errors: string[] } {
  const errors: string[] = [];
  const productions: Production[] = [];
  const nonTerminals: string[] = [];
  const lines = text.split("\n");

  lines.forEach((line, i) => {
    const raw = line.trim();
    if (!raw || raw.startsWith("//") || raw.startsWith("#")) return;
    const parts = raw.split(/->|::=|→/);
    if (parts.length < 2) {
      errors.push(`Line ${i + 1}: missing "->" separator in "${raw}".`);
      return;
    }
    if (parts.length > 2) {
      errors.push(`Line ${i + 1}: more than one "->" found in "${raw}".`);
      return;
    }
    const lhs = (parts[0] ?? "").trim();
    if (!lhs) {
      errors.push(`Line ${i + 1}: left-hand side is empty.`);
      return;
    }
    if (/\s/.test(lhs)) {
      errors.push(`Line ${i + 1}: left-hand side "${lhs}" must be a single non-terminal.`);
      return;
    }
    if (!nonTerminals.includes(lhs)) nonTerminals.push(lhs);
    const alts = (parts[1] ?? "").split("|");
    alts.forEach((alt) => {
      const toks = alt.trim().split(/\s+/).filter(Boolean);
      if (toks.length === 0) {
        errors.push(`Line ${i + 1}: empty alternative in "${raw}". Use ε for an empty production.`);
        return;
      }
      const norm = toks.map((t) => (EPS_ALIASES.has(t.toLowerCase()) ? EPS : t));
      if (norm.includes(EPS) && norm.length > 1) {
        errors.push(`Line ${i + 1}: ε cannot be combined with other symbols in "${alt.trim()}".`);
        return;
      }
      productions.push({ lhs, rhs: norm, raw: `${lhs} -> ${norm.join(" ")}` });
    });
  });

  if (productions.length === 0) {
    if (errors.length === 0) errors.push("Grammar is empty. Enter at least one production.");
    return { errors };
  }

  const terminals: string[] = [];
  // JFLAP convention: a symbol is a non-terminal if it has a production OR
  // starts with an uppercase letter (e.g. E', T2). Everything else is a terminal.
  const isNonTerminalSymbol = (s: string) => nonTerminals.includes(s) || /^[A-Z]/.test(s);
  const undefinedNonTerminals: string[] = [];
  for (const p of productions)
    for (const s of p.rhs) {
      if (s === EPS) continue;
      if (isNonTerminalSymbol(s)) {
        if (!nonTerminals.includes(s) && !undefinedNonTerminals.includes(s))
          undefinedNonTerminals.push(s);
      } else if (!terminals.includes(s)) terminals.push(s);
    }
  for (const s of undefinedNonTerminals)
    errors.push(
      `"${s}" is used as a non-terminal but has no production. Add a rule "${s} -> ..." or rename it to a lowercase terminal.`,
    );

  if (errors.length) return { errors };
  return {
    grammar: { productions, nonTerminals, terminals, start: nonTerminals[0]! },
    errors,
  };
}

export function computeSets(grammar: Grammar): Result {
  const { productions, nonTerminals, start } = grammar;
  const steps: Step[] = [];
  const first: Record<string, string[]> = {};
  const follow: Record<string, string[]> = {};
  nonTerminals.forEach((n) => {
    first[n] = [];
    follow[n] = [];
  });

  const isNT = (s: string) => nonTerminals.includes(s);
  let pass = 0;

  const add = (
    target: Record<string, string[]>,
    kind: "FIRST" | "FOLLOW",
    sym: string,
    val: string,
    reason: string,
  ) => {
    const bucket = target[sym]!;
    if (bucket.includes(val)) return false;
    bucket.push(val);
    steps.push({ set: kind, symbol: sym, added: val, reason, pass });
    return true;
  };

  // FIRST fixed point
  let changed = true;
  while (changed) {
    changed = false;
    pass++;
    for (const p of productions) {
      if (p.rhs.length === 1 && p.rhs[0] === EPS) {
        if (add(first, "FIRST", p.lhs, EPS, `${p.raw} is an ε-production, so ε ∈ FIRST(${p.lhs}).`))
          changed = true;
        continue;
      }
      let allNullable = true;
      for (let i = 0; i < p.rhs.length; i++) {
        const X = p.rhs[i]!;
        const prefix = p.rhs.slice(0, i).join(" ");
        if (!isNT(X)) {
          if (
            add(
              first,
              "FIRST",
              p.lhs,
              X,
              i === 0
                ? `${p.raw} starts with terminal "${X}".`
                : `In ${p.raw}, the prefix ${prefix} is nullable, so terminal "${X}" is reachable first.`,
            )
          )
            changed = true;
          allNullable = false;
          break;
        }
        for (const t of first[X]!) {
          if (t === EPS) continue;
          if (
            add(
              first,
              "FIRST",
              p.lhs,
              t,
              i === 0
                ? `${p.raw}: "${t}" ∈ FIRST(${X}), the first symbol of the body.`
                : `${p.raw}: prefix ${prefix} is nullable and "${t}" ∈ FIRST(${X}).`,
            )
          )
            changed = true;
        }
        if (!first[X]!.includes(EPS)) {
          allNullable = false;
          break;
        }
      }
      if (allNullable) {
        if (
          add(
            first,
            "FIRST",
            p.lhs,
            EPS,
            `In ${p.raw}, every symbol of the body is nullable, so ε ∈ FIRST(${p.lhs}).`,
          )
        )
          changed = true;
      }
    }
  }
  const firstPasses = pass;

  const nullable: Record<string, boolean> = {};
  nonTerminals.forEach((n) => (nullable[n] = first[n]!.includes(EPS)));

  const firstOfSeq = (seq: string[]): { set: string[]; nullable: boolean } => {
    const out: string[] = [];
    for (const X of seq) {
      if (X === EPS) continue;
      if (!isNT(X)) {
        if (!out.includes(X)) out.push(X);
        return { set: out, nullable: false };
      }
      for (const t of first[X]!) if (t !== EPS && !out.includes(t)) out.push(t);
      if (!first[X]!.includes(EPS)) return { set: out, nullable: false };
    }
    return { set: out, nullable: true };
  };

  add(follow, "FOLLOW", start, EOI, `${start} is the start symbol, so ${EOI} ∈ FOLLOW(${start}).`);

  changed = true;
  while (changed) {
    changed = false;
    pass++;
    for (const p of productions) {
      for (let i = 0; i < p.rhs.length; i++) {
        const B = p.rhs[i]!;
        if (!isNT(B)) continue;
        const beta = p.rhs.slice(i + 1);
        const betaStr = beta.length ? beta.join(" ") : "ε (nothing)";
        const { set, nullable: betaNullable } = firstOfSeq(beta);
        for (const t of set) {
          if (
            add(
              follow,
              "FOLLOW",
              B,
              t,
              `In ${p.raw}, ${B} is followed by ${betaStr}, and "${t}" ∈ FIRST(${betaStr}).`,
            )
          )
            changed = true;
        }
        if (betaNullable) {
          for (const t of follow[p.lhs]!) {
            if (
              add(
                follow,
                "FOLLOW",
                B,
                t,
                beta.length === 0
                  ? `In ${p.raw}, ${B} is at the end, so FOLLOW(${p.lhs}) ⊆ FOLLOW(${B}); "${t}" comes from FOLLOW(${p.lhs}).`
                  : `In ${p.raw}, the suffix ${betaStr} is nullable, so FOLLOW(${p.lhs}) ⊆ FOLLOW(${B}); "${t}" comes from FOLLOW(${p.lhs}).`,
              )
            )
              changed = true;
          }
        }
      }
    }
  }

  const order = (arr: string[]) =>
    [...arr].sort((a, b) => (a === EPS ? 1 : b === EPS ? -1 : a.localeCompare(b)));
  nonTerminals.forEach((n) => {
    first[n] = order(first[n]!);
    follow[n] = order(follow[n]!);
  });

  return { grammar, first, follow, nullable, steps, passes: firstPasses + (pass - firstPasses) };
}

export const EXAMPLE_GRAMMAR = `E -> T E'
E' -> + T E' | ε
T -> F T'
T' -> * F T' | ε
F -> ( E ) | id`;

// ---------------- LL(1) parsing table ----------------

export type Cell = { productions: Production[]; reasons: string[] };
export type ParseTable = {
  columns: string[]; // terminals + $
  rows: string[]; // non-terminals
  cells: Record<string, Record<string, Cell>>;
  conflicts: { nt: string; terminal: string; productions: Production[] }[];
  isLL1: boolean;
};

export function firstOfSequence(
  seq: string[],
  first: Record<string, string[]>,
  nonTerminals: string[],
): { set: string[]; nullable: boolean } {
  const out: string[] = [];
  for (const X of seq) {
    if (X === EPS) continue;
    if (!nonTerminals.includes(X)) {
      if (!out.includes(X)) out.push(X);
      return { set: out, nullable: false };
    }
    for (const t of first[X] ?? []) if (t !== EPS && !out.includes(t)) out.push(t);
    if (!(first[X] ?? []).includes(EPS)) return { set: out, nullable: false };
  }
  return { set: out, nullable: true };
}

export function buildParseTable(result: Result): ParseTable {
  const { grammar, first, follow } = result;
  const { nonTerminals, terminals, productions } = grammar;
  const columns = [...terminals].sort((a, b) => a.localeCompare(b)).concat(EOI);
  const cells: Record<string, Record<string, Cell>> = {};
  nonTerminals.forEach((n) => {
    cells[n] = {};
    columns.forEach((c) => (cells[n]![c] = { productions: [], reasons: [] }));
  });

  const put = (nt: string, term: string, p: Production, reason: string) => {
    const cell = cells[nt]?.[term];
    if (!cell) return;
    if (!cell.productions.includes(p)) {
      cell.productions.push(p);
      cell.reasons.push(reason);
    }
  };

  for (const p of productions) {
    const { set, nullable } = firstOfSequence(p.rhs, first, nonTerminals);
    for (const t of set)
      put(p.lhs, t, p, `"${t}" ∈ FIRST(${p.rhs.join(" ")}), so use ${p.raw} on lookahead "${t}".`);
    if (nullable)
      for (const t of follow[p.lhs] ?? [])
        put(
          p.lhs,
          t,
          p,
          `${p.raw} can derive ε and "${t}" ∈ FOLLOW(${p.lhs}), so use it on lookahead "${t}".`,
        );
  }

  const conflicts: ParseTable["conflicts"] = [];
  for (const nt of nonTerminals)
    for (const c of columns) {
      const cell = cells[nt]![c]!;
      if (cell.productions.length > 1)
        conflicts.push({ nt, terminal: c, productions: cell.productions });
    }

  return { columns, rows: nonTerminals, cells, conflicts, isLL1: conflicts.length === 0 };
}

// ---------------- LL(1) string parsing simulation ----------------

export type TraceRow = {
  stack: string;
  input: string;
  action: string;
  ok: boolean;
};

export function tokenize(input: string, grammar: Grammar): string[] {
  const spaced = input.trim().split(/\s+/).filter(Boolean);
  if (spaced.length > 1) return spaced;
  if (spaced.length === 0) return [];
  // single chunk: try to split greedily by known terminals
  const single = spaced[0]!;
  const terms = [...grammar.terminals].sort((a, b) => b.length - a.length);
  const out: string[] = [];
  let i = 0;
  while (i < single.length) {
    const match = terms.find((t) => single.startsWith(t, i));
    if (!match) {
      out.push(single[i]!);
      i += 1;
    } else {
      out.push(match);
      i += match.length;
    }
  }
  return out;
}

export function parseString(
  result: Result,
  table: ParseTable,
  tokens: string[],
): { trace: TraceRow[]; accepted: boolean; error?: string } {
  const { grammar } = result;
  const stack: string[] = [EOI, grammar.start];
  const input = [...tokens, EOI];
  const trace: TraceRow[] = [];
  let pos = 0;
  let guard = 0;

  const snap = (action: string, ok = true) =>
    trace.push({
      stack: [...stack].reverse().join(" "),
      input: input.slice(pos).join(" "),
      action,
      ok,
    });

  while (guard++ < 2000) {
    const top = stack[stack.length - 1]!;
    const look = input[pos]!;
    if (top === EOI && look === EOI) {
      snap("Accept");
      return { trace, accepted: true };
    }
    if (!grammar.nonTerminals.includes(top)) {
      if (top === look) {
        snap(`Match "${look}"`);
        stack.pop();
        pos++;
        continue;
      }
      snap(`Error: expected "${top}" but saw "${look}"`, false);
      return { trace, accepted: false, error: `Expected "${top}" but found "${look}".` };
    }
    const cell = table.cells[top]?.[look];
    if (!cell || cell.productions.length === 0) {
      snap(`Error: M[${top}, ${look}] is empty`, false);
      return {
        trace,
        accepted: false,
        error: `No table entry for M[${top}, ${look}] — the string is not in the language.`,
      };
    }
    const p = cell.productions[0]!;
    snap(`Output ${p.raw}`);
    stack.pop();
    if (!(p.rhs.length === 1 && p.rhs[0] === EPS))
      for (let i = p.rhs.length - 1; i >= 0; i--) stack.push(p.rhs[i]!);
  }
  return { trace, accepted: false, error: "Parsing aborted: too many steps (possible loop)." };
}

// ---------------- Grammar analysis ----------------

export type Analysis = {
  leftRecursive: { nt: string; kind: "direct" | "indirect" }[];
  needsLeftFactoring: { nt: string; prefix: string; productions: Production[] }[];
  unreachable: string[];
  nonProductive: string[];
};

export function analyzeGrammar(grammar: Grammar): Analysis {
  const { productions, nonTerminals, start } = grammar;
  const isNT = (s: string) => nonTerminals.includes(s);

  // direct + indirect left recursion via begins-with relation
  const begins: Record<string, Set<string>> = {};
  nonTerminals.forEach((n) => (begins[n] = new Set()));
  const nullable = new Set<string>();
  let changed = true;
  while (changed) {
    changed = false;
    for (const p of productions) {
      if (p.rhs.length === 1 && p.rhs[0] === EPS) {
        if (!nullable.has(p.lhs)) {
          nullable.add(p.lhs);
          changed = true;
        }
        continue;
      }
      if (p.rhs.every((s) => isNT(s) && nullable.has(s)) && !nullable.has(p.lhs)) {
        nullable.add(p.lhs);
        changed = true;
      }
    }
  }
  for (const p of productions)
    for (const s of p.rhs) {
      if (!isNT(s)) break;
      begins[p.lhs]!.add(s);
      if (!nullable.has(s)) break;
    }
  changed = true;
  while (changed) {
    changed = false;
    for (const n of nonTerminals)
      for (const m of [...begins[n]!])
        for (const k of begins[m] ?? [])
          if (!begins[n]!.has(k)) {
            begins[n]!.add(k);
            changed = true;
          }
  }
  const directLR = new Set(productions.filter((p) => p.rhs[0] === p.lhs).map((p) => p.lhs));
  const leftRecursive = nonTerminals
    .filter((n) => begins[n]!.has(n))
    .map((n) => ({ nt: n, kind: directLR.has(n) ? ("direct" as const) : ("indirect" as const) }));

  // left factoring: two alternatives sharing a first symbol
  const needsLeftFactoring: Analysis["needsLeftFactoring"] = [];
  for (const n of nonTerminals) {
    const alts = productions.filter((p) => p.lhs === n);
    const groups: Record<string, Production[]> = {};
    for (const p of alts) {
      const head = p.rhs[0]!;
      if (head === EPS) continue;
      (groups[head] ??= []).push(p);
    }
    for (const [head, ps] of Object.entries(groups))
      if (ps.length > 1) needsLeftFactoring.push({ nt: n, prefix: head, productions: ps });
  }

  // reachability
  const reachable = new Set([start]);
  changed = true;
  while (changed) {
    changed = false;
    for (const p of productions)
      if (reachable.has(p.lhs))
        for (const s of p.rhs)
          if (isNT(s) && !reachable.has(s)) {
            reachable.add(s);
            changed = true;
          }
  }
  const unreachable = nonTerminals.filter((n) => !reachable.has(n));

  // productivity
  const productive = new Set<string>();
  changed = true;
  while (changed) {
    changed = false;
    for (const p of productions)
      if (!productive.has(p.lhs) && p.rhs.every((s) => !isNT(s) || productive.has(s))) {
        productive.add(p.lhs);
        changed = true;
      }
  }
  const nonProductive = nonTerminals.filter((n) => !productive.has(n));

  return { leftRecursive, needsLeftFactoring, unreachable, nonProductive };
}

// ---------------- Parse tree & leftmost derivation ----------------

export type TreeNode = { symbol: string; children: TreeNode[] };

export function parseWithTree(
  result: Result,
  table: ParseTable,
  tokens: string[],
): {
  trace: TraceRow[];
  accepted: boolean;
  error?: string;
  tree: TreeNode | null;
  derivation: string[];
} {
  const { grammar } = result;
  const root: TreeNode = { symbol: grammar.start, children: [] };
  const stack: { sym: string; node: TreeNode | null }[] = [
    { sym: EOI, node: null },
    { sym: grammar.start, node: root },
  ];
  const input = [...tokens, EOI];
  const trace: TraceRow[] = [];
  const derivation: string[] = [grammar.start];
  const sentential: string[] = [grammar.start];
  let pos = 0;
  let guard = 0;

  const snap = (action: string, ok = true) =>
    trace.push({
      stack: [...stack].reverse().map((s) => s.sym).join(" "),
      input: input.slice(pos).join(" "),
      action,
      ok,
    });

  while (guard++ < 5000) {
    const top = stack[stack.length - 1]!;
    const look = input[pos]!;
    if (top.sym === EOI && look === EOI) {
      snap("Accept");
      return { trace, accepted: true, tree: root, derivation };
    }
    if (!grammar.nonTerminals.includes(top.sym)) {
      if (top.sym === look) {
        snap(`Match "${look}"`);
        stack.pop();
        pos++;
        continue;
      }
      snap(`Error: expected "${top.sym}" but saw "${look}"`, false);
      return {
        trace,
        accepted: false,
        error: `Expected "${top.sym}" but found "${look}".`,
        tree: null,
        derivation,
      };
    }
    const cell = table.cells[top.sym]?.[look];
    if (!cell || cell.productions.length === 0) {
      snap(`Error: M[${top.sym}, ${look}] is empty`, false);
      return {
        trace,
        accepted: false,
        error: `No table entry for M[${top.sym}, ${look}] — the string is not in the language.`,
        tree: null,
        derivation,
      };
    }
    const p = cell.productions[0]!;
    snap(`Output ${p.raw}`);

    // leftmost derivation bookkeeping
    const idx = sentential.findIndex((s) => grammar.nonTerminals.includes(s));
    if (idx !== -1) {
      const body = p.rhs.length === 1 && p.rhs[0] === EPS ? [] : p.rhs;
      sentential.splice(idx, 1, ...body);
      derivation.push(sentential.length ? sentential.join(" ") : EPS);
    }

    stack.pop();
    const kids = p.rhs.map((s) => ({ symbol: s, children: [] as TreeNode[] }));
    if (top.node) top.node.children = kids;
    if (!(p.rhs.length === 1 && p.rhs[0] === EPS))
      for (let i = p.rhs.length - 1; i >= 0; i--)
        stack.push({ sym: p.rhs[i]!, node: kids[i]! });
  }
  return {
    trace,
    accepted: false,
    error: "Parsing aborted: too many steps (possible loop).",
    tree: null,
    derivation,
  };
}

export const GRAMMAR_LIBRARY: { name: string; description: string; text: string }[] = [
  {
    name: "Expressions (LL(1))",
    description: "Classic arithmetic expression grammar, already factored",
    text: EXAMPLE_GRAMMAR,
  },
  {
    name: "Left-recursive expressions",
    description: "Needs left-recursion elimination before it is LL(1)",
    text: `E -> E + T | T\nT -> T * F | F\nF -> ( E ) | id`,
  },
  {
    name: "Dangling else",
    description: "Ambiguous if/else — produces a table conflict",
    text: `S -> i E t S S' | a\nS' -> e S | ε\nE -> b`,
  },
  {
    name: "Common prefixes",
    description: "Needs left factoring",
    text: `S -> i E t S | i E t S e S | a\nE -> b`,
  },
  {
    name: "Balanced parentheses",
    description: "Simple nullable recursive grammar",
    text: `S -> ( S ) S | ε`,
  },
  {
    name: "Statement list",
    description: "Nullable tail recursion, mini language",
    text: `P -> S L\nL -> ; S L | ε\nS -> id = E\nE -> id | num`,
  },
];
