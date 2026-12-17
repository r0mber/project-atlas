import { shortDay } from "@/lib/progress/dates";
import type { WeeklySets as Data } from "@/lib/progress/weekly";
import { cn } from "@/lib/utils";

/** Work sets per muscle group: this week next to the previous ones, so a neglected group stands out. */
export function WeeklySets({ data }: { data: Data }) {
  const max = Math.max(1, ...data.groups.flatMap((g) => g.counts));
  const last = data.weeks.length - 1;

  return (
    <section className="flex flex-col gap-3 rounded-[20px] bg-card p-4 md:p-5">
      <div className="flex flex-col gap-0.5">
        <h2 className="text-xs font-semibold text-muted-foreground">Pracovní série za týden podle partií</h2>
        <p className="text-xs text-muted-foreground">Bez rozcviček a vynechaných sérií.</p>
      </div>
      {data.groups.length ? (
        <table className="w-full border-separate border-spacing-y-1.5 text-sm">
          <thead>
            <tr className="text-[11px] text-muted-foreground">
              <th scope="col" className="text-left font-medium">
                <span className="sr-only">Partie</span>
              </th>
              {data.weeks.map((w, i) => (
                <th key={w} scope="col" className="w-14 text-center font-medium">
                  {i === last ? "teď" : shortDay(w)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.groups.map((g) => (
              <tr key={g.group}>
                <th scope="row" className="truncate pr-2 text-left font-medium">
                  {g.label}
                </th>
                {g.counts.map((c, i) => (
                  <td key={i} className="px-0.5 align-bottom">
                    <div className="flex h-9 flex-col items-center justify-end gap-0.5">
                      <span
                        className={cn(
                          "text-xs tabular-nums",
                          i === last ? "font-bold text-foreground" : "text-muted-foreground",
                        )}
                      >
                        {c || "–"}
                      </span>
                      <span
                        aria-hidden="true"
                        className={cn(
                          "w-full rounded-[3px]",
                          c ? (i === last ? "bg-brand-gradient" : "bg-primary/50") : "bg-border",
                        )}
                        style={{ height: c ? `${Math.max(3, (c / max) * 16)}px` : "2px" }}
                      />
                    </div>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="text-sm text-muted-foreground">Za poslední 4 týdny tu zatím nic není.</p>
      )}
    </section>
  );
}
