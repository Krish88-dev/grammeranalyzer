import { EPS } from "@/lib/grammar";
import { cn } from "@/lib/utils";

export function SetTable({
  title,
  subtitle,
  sets,
  order,
  selected,
  onSelect,
}: {
  title: string;
  subtitle: string;
  sets: Record<string, string[]>;
  order: string[];
  selected: string | null;
  onSelect: (nt: string) => void;
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="border-b border-border bg-secondary/50 px-4 py-3">
        <h3 className="text-sm font-semibold tracking-wide uppercase">{title}</h3>
        <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>
      </div>
      <table className="w-full text-sm">
        <tbody>
          {order.map((nt) => (
            <tr
              key={nt}
              onClick={() => onSelect(nt)}
              className={cn(
                "cursor-pointer border-b border-border/60 transition-colors last:border-0 hover:bg-secondary/60",
                selected === nt && "bg-secondary",
              )}
            >
              <td className="w-28 px-4 py-3 align-top font-mono font-semibold text-primary">
                {nt}
              </td>
              <td className="px-4 py-3">
                <div className="flex flex-wrap gap-1.5">
                  {(sets[nt] ?? []).map((t) => (
                    <span
                      key={t}
                      className={cn(
                        "animate-rise rounded-md px-2 py-0.5 font-mono text-xs",
                        t === EPS
                          ? "bg-accent/25 text-accent-foreground"
                          : "bg-primary/10 text-primary",
                      )}
                    >
                      {t}
                    </span>
                  ))}
                  {(sets[nt] ?? []).length === 0 && (
                    <span className="text-xs text-muted-foreground">∅</span>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
