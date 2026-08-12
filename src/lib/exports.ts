import type { ParseTable, Result } from "./grammar";

export function setsToCSV(result: Result): string {
  const rows = [["Non-terminal", "Nullable", "FIRST", "FOLLOW"]];
  for (const n of result.grammar.nonTerminals)
    rows.push([
      n,
      result.nullable[n] ? "yes" : "no",
      (result.first[n] ?? []).join(" "),
      (result.follow[n] ?? []).join(" "),
    ]);
  return rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(",")).join("\n");
}

export function tableToCSV(table: ParseTable): string {
  const rows = [["", ...table.columns]];
  for (const nt of table.rows)
    rows.push([
      nt,
      ...table.columns.map((c) =>
        (table.cells[nt]?.[c]?.productions ?? []).map((p) => p.raw).join(" / "),
      ),
    ]);
  return rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(",")).join("\n");
}

export function toMarkdown(result: Result, table: ParseTable): string {
  const g = result.grammar;
  const lines: string[] = [];
  lines.push("# FirstFollow Lab report", "", "## Grammar", "", "```");
  g.productions.forEach((p) => lines.push(p.raw));
  lines.push("```", "");
  lines.push(`Start symbol: \`${g.start}\``, "");
  lines.push("## FIRST and FOLLOW", "", "| Non-terminal | Nullable | FIRST | FOLLOW |", "| --- | --- | --- | --- |");
  for (const n of g.nonTerminals)
    lines.push(
      `| ${n} | ${result.nullable[n] ? "yes" : "no"} | { ${(result.first[n] ?? []).join(", ")} } | { ${(result.follow[n] ?? []).join(", ")} } |`,
    );
  lines.push("", "## LL(1) parsing table", "");
  lines.push(`| |${table.columns.join("|")}|`);
  lines.push(`| --- |${table.columns.map(() => " --- ").join("|")}|`);
  for (const nt of table.rows)
    lines.push(
      `| **${nt}** |` +
        table.columns
          .map((c) => (table.cells[nt]?.[c]?.productions ?? []).map((p) => p.raw).join(" / ") || "")
          .join("|") +
        "|",
    );
  lines.push("", table.isLL1 ? "Grammar is LL(1)." : `Not LL(1): ${table.conflicts.length} conflict(s).`);
  return lines.join("\n");
}

export function download(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function encodeGrammar(text: string): string {
  return btoa(unescape(encodeURIComponent(text)));
}

export function decodeGrammar(hash: string): string | null {
  try {
    return decodeURIComponent(escape(atob(hash)));
  } catch {
    return null;
  }
}
