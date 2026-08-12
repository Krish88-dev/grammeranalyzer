import { EOI, EPS, type Production, type Result } from "./grammar";
import type { ItemSet, SLRAction, SLRTable } from "./slr";

type LR1Item = { prod: Production; dot: number; look: Set<string> };

const body = (p: Production) => (p.rhs.length === 1 && p.rhs[0] === EPS ? [] : p.rhs);
const coreKey = (items: LR1Item[]) =>
  [...new Set(items.map((i) => `${i.prod.raw}@${i.dot}`))].sort().join("|");

export function buildLALRTable(result: Result): SLRTable {
  const { grammar, first } = result;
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

  const firstOfSeq = (seq: string[], extra: string[]): string[] => {
    const out: string[] = [];
    for (const X of seq) {
      if (X === EPS) continue;
      if (!isNT(X)) {
        if (!out.includes(X)) out.push(X);
        return out;
      }
      for (const t of first[X] ?? []) if (t !== EPS && !out.includes(t)) out.push(t);
      if (!(first[X] ?? []).includes(EPS)) return out;
    }
    for (const t of extra) if (!out.includes(t)) out.push(t);
    return out;
  };

  const closure = (seed: LR1Item[]): LR1Item[] => {
    const items: LR1Item[] = seed.map((i) => ({ ...i, look: new Set(i.look) }));
    const byKey = new Map<string, LR1Item>();
    items.forEach((i) => byKey.set(`${i.prod.raw}@${i.dot}`, i));
    let changed = true;
    while (changed) {
      changed = false;
      for (const it of [...items]) {
        const b = body(it.prod);
        const next = b[it.dot];
        if (!next || !isNT(next)) continue;
        const rest = b.slice(it.dot + 1);
        const looks = firstOfSeq(rest, [...it.look]);
        for (const p of productions) {
          if (p.lhs !== next) continue;
          const k = `${p.raw}@0`;
          let target = byKey.get(k);
          if (!target) {
            target = { prod: p, dot: 0, look: new Set() };
            byKey.set(k, target);
            items.push(target);
            changed = true;
          }
          for (const l of looks)
            if (!target.look.has(l)) {
              target.look.add(l);
              changed = true;
            }
        }
      }
    }
    return items;
  };

  const gotoSet = (items: LR1Item[], sym: string): LR1Item[] =>
    closure(
      items
        .filter((i) => body(i.prod)[i.dot] === sym)
        .map((i) => ({ prod: i.prod, dot: i.dot + 1, look: new Set(i.look) })),
    );

  // Canonical LR(1) collection, merged on the fly by core (LALR).
  const states: LR1Item[][] = [];
  const index = new Map<string, number>();
  const transitions: Record<number, Record<string, number>> = {};

  const addState = (items: LR1Item[]): { id: number; changed: boolean } => {
    const k = coreKey(items);
    const existing = index.get(k);
    if (existing === undefined) {
      const id = states.length;
      index.set(k, id);
      states.push(items);
      transitions[id] = {};
      return { id, changed: true };
    }
    const target = states[existing]!;
    let changed = false;
    for (const it of items) {
      const match = target.find((t) => t.prod.raw === it.prod.raw && t.dot === it.dot);
      if (!match) continue;
      for (const l of it.look)
        if (!match.look.has(l)) {
          match.look.add(l);
          changed = true;
        }
    }
    return { id: existing, changed };
  };

  addState(closure([{ prod: augmented, dot: 0, look: new Set([EOI]) }]));

  let dirty = true;
  while (dirty) {
    dirty = false;
    for (let s = 0; s < states.length; s++) {
      const items = states[s]!;
      const symbols: string[] = [];
      for (const it of items) {
        const sym = body(it.prod)[it.dot];
        if (sym && !symbols.includes(sym)) symbols.push(sym);
      }
      for (const sym of symbols) {
        const next = gotoSet(items, sym);
        if (!next.length) continue;
        const { id, changed } = addState(next);
        if (transitions[s]![sym] !== id) {
          transitions[s]![sym] = id;
          dirty = true;
        }
        if (changed) dirty = true;
      }
    }
  }

  const terminals = [...grammar.terminals].sort((a, b) => a.localeCompare(b)).concat(EOI);
  const action: SLRTable["action"] = {};
  const goto: SLRTable["goto"] = {};
  const itemSets: ItemSet[] = states.map((items, id) => ({
    id,
    items: items.map((i) => ({ prod: i.prod, dot: i.dot })),
    transitions: transitions[id] ?? {},
    lookaheads: items.map((i) => [...i.look].sort().join("/")),
  }));

  states.forEach((_, id) => {
    action[id] = {};
    goto[id] = {};
    terminals.forEach((t) => (action[id]![t] = []));
  });

  const push = (state: number, sym: string, a: SLRAction) => {
    const list = action[state]![sym];
    if (!list) return;
    if (list.some((x) => x.type === a.type && x.state === a.state && x.prod?.raw === a.prod?.raw))
      return;
    list.push(a);
  };

  states.forEach((items, id) => {
    for (const [sym, target] of Object.entries(transitions[id] ?? {})) {
      if (isNT(sym)) goto[id]![sym] = target;
      else
        push(id, sym, {
          type: "shift",
          state: target,
          reason: `State ${id} has an item with • before terminal "${sym}"; goto(I${id}, ${sym}) = I${target}.`,
        });
    }
    for (const it of items) {
      const b = body(it.prod);
      if (it.dot !== b.length) continue;
      if (it.prod.lhs === startPrime) {
        push(id, EOI, {
          type: "accept",
          reason: `The augmented production is complete in state ${id}, so accept on ${EOI}.`,
        });
        continue;
      }
      for (const t of it.look)
        push(id, t, {
          type: "reduce",
          prod: it.prod,
          reason: `${it.prod.raw} is complete in state ${id} with LALR lookahead "${t}", so reduce.`,
        });
    }
  });

  const conflicts: SLRTable["conflicts"] = [];
  states.forEach((_, id) => {
    for (const t of terminals) {
      const list = action[id]![t]!;
      if (list.length > 1) {
        const kinds = new Set(list.map((a) => a.type));
        conflicts.push({
          state: id,
          symbol: t,
          kind: kinds.has("shift") ? "shift/reduce" : "reduce/reduce",
          actions: list,
        });
      }
    }
  });

  return {
    states: itemSets,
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
