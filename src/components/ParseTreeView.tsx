import type { TreeNode } from "@/lib/grammar";

function Node({ node, isNT }: { node: TreeNode; isNT: (s: string) => boolean }) {
  return (
    <li className="relative pl-5 before:absolute before:top-0 before:left-0 before:h-full before:border-l before:border-border last:before:h-3.5">
      <span className="relative -left-px inline-block before:absolute before:top-3.5 before:-left-4 before:w-4 before:border-t before:border-border">
        <span
          className={
            "rounded-md px-2 py-0.5 font-mono text-xs " +
            (isNT(node.symbol)
              ? "bg-primary/10 text-primary"
              : "bg-secondary text-foreground/80")
          }
        >
          {node.symbol}
        </span>
      </span>
      {node.children.length > 0 && (
        <ul className="mt-1">
          {node.children.map((c, i) => (
            <Node key={i} node={c} isNT={isNT} />
          ))}
        </ul>
      )}
    </li>
  );
}

export function ParseTreeView({
  tree,
  nonTerminals,
}: {
  tree: TreeNode;
  nonTerminals: string[];
}) {
  const isNT = (s: string) => nonTerminals.includes(s);
  return (
    <ul className="text-sm">
      <Node node={tree} isNT={isNT} />
    </ul>
  );
}
