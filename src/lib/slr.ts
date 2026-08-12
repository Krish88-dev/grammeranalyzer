import { EOI, EPS, type Production, type Result } from "./grammar";

export type Item = { prod: Production; dot: number };
export type ItemSet = {
  id: number;
  items: Item[];
  transitions: Record<string, number>;
  lookaheads?: string[]; // parallel to items, LALR only
};
export type SLRAction = {
  type: "shift" | "reduce" | "accept";
  state?: number;
  prod?: Production;
  reason: string;
};
export type SLRTable = {
  states: ItemSet[];
  terminals: string[]; // includes $
  nonTerminals: string[];
  action: Record<number, Record<string, SLRAction[]>>;
  goto: Record<number, Record<string, number>>;
  conflicts: { state: number; symbol: string; kind: string; actions: SLRAction[] }[];
  isSLR: boolean;
  augmented: Production;
  productions: Production[]; // index 0 = augmented
};

const body = (p: Production) => (p.rhs.length === 1 && p.rhs[0] === EPS ? [] : p.rhs);

export function itemToString(it: Item): string {
  const b = body(it.prod);
  const parts = [...b];
  parts.splice(it.dot, 0, "•");
  return `${it.prod.lhs} -> ${parts.join(" ") || "•"}`;
}

const key = (items: Item[]) =>
  [...new Set(items.map((i) => `${i.prod.raw}@${i.dot}`))].sort().join("|");

export function buildSLRTable(result: Result): SLRTable {
  const { grammar, follow } = result;
  const nts = grammar.nonTerminals;
  let startPrime = `${grammar.start}'`;
  while (grammar.nonTerminals.includes(startPrime) || grammar.terminals.includes(startPrime))
    startPrime += "'";
  const augmented: Production = {
    lhs: startPrime,
    rhs: [grammar.start],
    raw: `${startPrime} -> ${grammar.start}`,
  };
  const productions = [augmented, ...grammar.productions];
  const isNT = (s: string) => nts.includes(s) || s === startPrime;

  const closure = (seed: Item[]): Item[] => {
    const items = [...seed];
    const seen = new Set(items.map((i) => `${i.prod.raw}@${i.dot}`));
    let changed = true;
    while (changed) {
      changed = false;
      for (const it of [...items]) {
        const b = body(it.prod);
        const next = b[it.dot];
        if (!next || !isNT(next)) continue;
        for (const p of productions) {
          if (p.lhs !== next) continue;
          const k = `${p.raw}@0`;
          if (seen.has(k)) continue;
          seen.add(k);
          items.push({ prod: p, dot: 0 });
          changed = true;
        }
      }
    }
    return items;
  };

  const gotoSet = (items: Item[], sym: string): Item[] =>
    closure(
      items
        .filter((i) => body(i.prod)[i.dot] === sym)
        .map((i) => ({ prod: i.prod, dot: i.dot + 1 })),
    );

  const states: ItemSet[] = [];
  const index = new Map<string, number>();
  const first = closure([{ prod: augmented, dot: 0 }]);
  states.push({ id: 0, items: first, transitions: {} });
  index.set(key(first), 0);

  for (let s = 0; s < states.length; s++) {
    const st = states[s]!;
    const symbols: string[] = [];
    for (const it of st.items) {
      const sym = body(it.prod)[it.dot];
      if (sym && !symbols.includes(sym)) symbols.push(sym);
    }
    for (const sym of symbols) {
      const next = gotoSet(st.items, sym);
      if (!next.length) continue;
      const k = key(next);
      let id = index.get(k);
      if (id === undefined) {
        id = states.length;
        index.set(k, id);
        states.push({ id, items: next, transitions: {} });
      }
      st.transitions[sym] = id;
    }
  }

  const terminals = [...grammar.terminals].sort((a, b) => a.localeCompare(b)).concat(EOI);
  const action: SLRTable["action"] = {};
  const goto: SLRTable["goto"] = {};
  states.forEach((st) => {
    action[st.id] = {};
    goto[st.id] = {};
    terminals.forEach((t) => (action[st.id]![t] = []));
  });

  const push = (state: number, sym: string, a: SLRAction) => {
    const list = action[state]![sym];
    if (!list) return;
    if (
      list.some(
        (x) => x.type === a.type && x.state === a.state && x.prod?.raw === a.prod?.raw,
      )
    )
      return;
    list.push(a);
  };

  for (const st of states) {
    for (const [sym, target] of Object.entries(st.transitions)) {
      if (isNT(sym)) goto[st.id]![sym] = target;
      else
        push(st.id, sym, {
          type: "shift",
          state: target,
          reason: `Item with • before terminal "${sym}" in state ${st.id}; goto(I${st.id}, ${sym}) = I${target}.`,
        });
    }
    for (const it of st.items) {
      const b = body(it.prod);
      if (it.dot !== b.length) continue;
      if (it.prod.lhs === startPrime) {
        push(st.id, EOI, {
          type: "accept",
          reason: `${itemToString(it)} is complete on the augmented start production, so accept on ${EOI}.`,
        });
        continue;
      }
      for (const t of follow[it.prod.lhs] ?? []) {
        if (t === EPS) continue;
        push(st.id, t, {
          type: "reduce",
          prod: it.prod,
          reason: `${itemToString(it)} is complete and "${t}" ∈ FOLLOW(${it.prod.lhs}), so reduce by ${it.prod.raw}.`,
        });
      }
    }
  }

  const conflicts: SLRTable["conflicts"] = [];
  for (const st of states)
    for (const t of terminals) {
      const list = action[st.id]![t]!;
      if (list.length > 1) {
        const kinds = new Set(list.map((a) => a.type));
        conflicts.push({
          state: st.id,
          symbol: t,
          kind: kinds.has("shift") ? "shift/reduce" : "reduce/reduce",
          actions: list,
        });
      }
    }

  return {
    states,
    terminals,
    nonTerminals: nts,
    action,
    goto,
    conflicts,
    isSLR: conflicts.length === 0,
    augmented,
    productions,
  };
}

export function formatAction(a: SLRAction, table: SLRTable): string {
  if (a.type === "shift") return `s${a.state}`;
  if (a.type === "accept") return "acc";
  const idx = table.productions.findIndex((p) => p.raw === a.prod!.raw);
  return `r${idx}`;
}
