import { EPS, type Grammar, type Production } from "./grammar";

const primeName = (base: string, taken: Set<string>) => {
  let n = base + "'";
  while (taken.has(n)) n += "'";
  taken.add(n);
  return n;
};

const toText = (prods: { lhs: string; rhs: string[] }[]) => {
  const order: string[] = [];
  const byLhs = new Map<string, string[][]>();
  for (const p of prods) {
    if (!byLhs.has(p.lhs)) {
      byLhs.set(p.lhs, []);
      order.push(p.lhs);
    }
    byLhs.get(p.lhs)!.push(p.rhs);
  }
  return order
    .map((l) => `${l} -> ${byLhs.get(l)!.map((r) => r.join(" ")).join(" | ")}`)
    .join("\n");
};

type Simple = { lhs: string; rhs: string[] };

/** Keeps the original non-terminal order, placing generated primes after their base. */
function orderLike(prods: Simple[], base: string[]): Simple[] {
  const rank = (l: string) => {
    const stripped = l.replace(/'+$/, "");
    const i = base.indexOf(stripped);
    return (i === -1 ? base.length : i) * 10 + (l.length - stripped.length);
  };
  return [...prods].sort((a, b) => rank(a.lhs) - rank(b.lhs));
}

/** Removes direct and indirect left recursion (Paull's algorithm). */
export function eliminateLeftRecursion(grammar: Grammar): {
  text: string;
  changed: boolean;
  notes: string[];
} {
  const nts = [...grammar.nonTerminals];
  const taken = new Set(nts);
  const notes: string[] = [];
  let prods: Simple[] = grammar.productions.map((p) => ({
    lhs: p.lhs,
    rhs: p.rhs.filter((s) => s !== EPS),
  }));

  for (let i = 0; i < nts.length; i++) {
    const Ai = nts[i]!;
    for (let j = 0; j < i; j++) {
      const Aj = nts[j]!;
      const next: Simple[] = [];
      for (const p of prods) {
        if (p.lhs === Ai && p.rhs[0] === Aj) {
          for (const q of prods.filter((x) => x.lhs === Aj))
            next.push({ lhs: Ai, rhs: [...q.rhs, ...p.rhs.slice(1)] });
          notes.push(`Substituted ${Aj} into ${Ai} -> ${p.rhs.join(" ") || EPS}.`);
        } else next.push(p);
      }
      prods = next;
    }
    // direct left recursion on Ai
    const alpha = prods.filter((p) => p.lhs === Ai && p.rhs[0] === Ai).map((p) => p.rhs.slice(1));
    if (alpha.length === 0) continue;
    const beta = prods.filter((p) => p.lhs === Ai && p.rhs[0] !== Ai).map((p) => p.rhs);
    const Ap = primeName(Ai, taken);
    const rest = prods.filter((p) => p.lhs !== Ai);
    const added: Simple[] = [];
    if (beta.length === 0) beta.push([]);
    for (const b of beta) added.push({ lhs: Ai, rhs: [...b, Ap] });
    for (const a of alpha) added.push({ lhs: Ap, rhs: [...a, Ap] });
    added.push({ lhs: Ap, rhs: [] });
    prods = [...rest, ...added];
    notes.push(`Removed direct left recursion on ${Ai} by introducing ${Ap}.`);
  }

  const normalized = prods.map((p) => ({ lhs: p.lhs, rhs: p.rhs.length ? p.rhs : [EPS] }));
  const text = toText(orderLike(normalized, nts));
  const before = toText(
    grammar.productions.map((p: Production) => ({ lhs: p.lhs, rhs: p.rhs })),
  );
  return { text, changed: text !== before, notes };
}

const commonPrefix = (a: string[], b: string[]) => {
  const out: string[] = [];
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    if (a[i] !== b[i]) break;
    out.push(a[i]!);
  }
  return out;
};

/** Repeatedly left-factors alternatives that share a longest common prefix. */
export function leftFactor(grammar: Grammar): { text: string; changed: boolean; notes: string[] } {
  const taken = new Set(grammar.nonTerminals);
  const notes: string[] = [];
  let prods: Simple[] = grammar.productions.map((p) => ({ lhs: p.lhs, rhs: [...p.rhs] }));

  for (let guard = 0; guard < 200; guard++) {
    let didWork = false;
    const lhsList = [...new Set(prods.map((p) => p.lhs))];
    for (const A of lhsList) {
      const alts = prods.filter((p) => p.lhs === A);
      let best: { prefix: string[]; group: Simple[] } | null = null;
      for (let i = 0; i < alts.length; i++)
        for (let j = i + 1; j < alts.length; j++) {
          const pre = commonPrefix(alts[i]!.rhs, alts[j]!.rhs);
          if (pre.length === 0 || pre[0] === EPS) continue;
          if (!best || pre.length > best.prefix.length)
            best = { prefix: pre, group: [alts[i]!, alts[j]!] };
        }
      if (!best) continue;
      const prefix = best.prefix;
      const group = alts.filter(
        (p) => commonPrefix(p.rhs, prefix).length === prefix.length,
      );
      const Ap = primeName(A, taken);
      const others = prods.filter((p) => !group.includes(p));
      const added: Simple[] = [{ lhs: A, rhs: [...prefix, Ap] }];
      for (const g of group) {
        const tail = g.rhs.slice(prefix.length);
        added.push({ lhs: Ap, rhs: tail.length ? tail : [EPS] });
      }
      prods = [...others, ...added];
      notes.push(
        `Factored "${prefix.join(" ")}" out of ${group.length} alternatives of ${A} into ${Ap}.`,
      );
      didWork = true;
      break;
    }
    if (!didWork) break;
  }

  const text = toText(orderLike(prods, grammar.nonTerminals));
  const before = toText(grammar.productions.map((p) => ({ lhs: p.lhs, rhs: p.rhs })));
  return { text, changed: text !== before, notes };
}
