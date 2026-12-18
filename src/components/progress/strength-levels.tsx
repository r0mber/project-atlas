import Link from "next/link";
import { LabelWithInfo } from "@/components/info-hint";
import { fmtNum, progressHref } from "@/lib/progress/stats";
import { shortDay } from "@/lib/progress/dates";
import { TIERS, TREND_DAYS, WINDOW_DAYS, type StrengthLevels, type TierIndex } from "@/lib/progress/strength";
import { cn } from "@/lib/utils";

const CHIP: Record<TierIndex, string> = {
  0: "bg-muted-foreground",
  1: "bg-info",
  2: "bg-primary",
  3: "bg-[var(--gradient-end)]",
  4: "bg-tier-gold",
};
const SHORT: Record<TierIndex, string> = { 0: "ZAČ", 1: "MÍRNĚ", 2: "POKR", 3: "EXPERT", 4: "ELITA" };

const ratio = (v: number) => `${fmtNum(Math.round(v * 100) / 100)}×`;
const signed = (v: number) => `${v >= 0.005 ? "+" : v <= -0.005 ? "−" : "±"}${fmtNum(Math.abs(Math.round(v * 100) / 100))}×`;

/** Progres › Síla: main lifts as multiples of body weight with a tier from Začátečník to Elita (US44). */
export function StrengthLevelsView({ data }: { data: StrengthLevels }) {
  const { bodyWeight, lifts, overall, overallTrend } = data;

  if (!bodyWeight) {
    return (
      <p className="rounded-2xl bg-card px-4 py-4 text-sm leading-relaxed text-muted-foreground">
        Úroveň síly se počítá vůči tělesné váze. Zapiš si váhu v Profilu nebo při check-inu před tréninkem a tady se
        ukáže.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <section className="flex items-center gap-4 rounded-[20px] bg-card bg-[radial-gradient(circle_at_20%_0%,color-mix(in_oklab,var(--primary)_18%,transparent)_0%,transparent_70%)] p-4">
        <Shield tier={overall} />
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="text-xs text-muted-foreground">Tvoje úroveň</span>
          <span className="font-heading text-[28px] leading-tight font-bold">
            {overall === null ? "Zatím bez úrovně" : TIERS[overall]}
          </span>
          <span className="text-xs text-muted-foreground">
            Váha {fmtNum(Math.round(bodyWeight * 10) / 10)} kg
            {overallTrend !== null ? ` · za 3 měsíce ${signed(overallTrend)} v součtu` : ""}
          </span>
        </div>
      </section>

      <ul className="grid grid-cols-2 gap-2.5 md:grid-cols-3">
        {lifts.map((l) => (
          <li key={l.code}>
            <Link
              href={progressHref({ code: l.code, name: l.label }, "e1rm")}
              className={cn(
                "flex h-full min-h-44 flex-col gap-2 rounded-2xl border bg-card p-3",
                l.tier !== null && l.tier >= 2 ? "border-primary/30" : "border-border",
              )}
            >
              <div className="flex items-start justify-between gap-1.5">
                <span className="text-sm leading-tight font-semibold">{l.label}</span>
                {l.tier !== null ? (
                  <span
                    className={cn(
                      "shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-bold text-primary-foreground",
                      CHIP[l.tier],
                    )}
                  >
                    {l.tier + 1} {SHORT[l.tier]}
                  </span>
                ) : null}
              </div>
              {l.ratio !== null && l.tier !== null ? (
                <>
                  <span className="font-heading text-[30px] leading-none font-bold tabular-nums">{ratio(l.ratio)}</span>
                  <span className="text-xs text-muted-foreground">
                    {fmtNum(Math.round(l.e1rm ?? 0))} kg
                    {l.trend !== null ? (
                      <>
                        {" · "}
                        <span className={l.trend >= 0 ? "text-success" : "text-warning"}>{signed(l.trend)} / 3 měs.</span>
                      </>
                    ) : null}
                  </span>
                  <div className="mt-auto h-1.5 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-brand-gradient" style={{ width: `${Math.round(l.progress * 100)}%` }} />
                  </div>
                  <span className="text-[11px] text-muted-foreground">
                    {l.nextKg !== null && l.e1rm !== null
                      ? `Další: ${TIERS[(l.tier + 1) as TierIndex]} +${fmtNum(Math.max(0, Math.round((l.nextKg - l.e1rm) * 2) / 2))} kg`
                      : "Nejvyšší úroveň"}
                  </span>
                </>
              ) : (
                <span className="mt-auto text-xs leading-relaxed text-muted-foreground">
                  {l.lastDay
                    ? `Posledních ${WINDOW_DAYS} dní bez série do 12 opakování (naposledy ${shortDay(l.lastDay)}).`
                    : "Zatím neodcvičeno."}
                </span>
              )}
            </Link>
          </li>
        ))}
        <li className="flex flex-col justify-center gap-1 rounded-2xl bg-card p-3 text-xs leading-relaxed text-muted-foreground">
          <span>Úrovně</span>
          {TIERS.map((t, i) => (
            <span key={t} className="text-foreground/80">
              {i + 1} {t}
            </span>
          ))}
        </li>
      </ul>

      <LabelWithInfo
        title="Jak se úroveň síly počítá?"
        className="text-xs leading-relaxed text-muted-foreground"
        label="Poměr = odhad 1RM ÷ tělesná váha. Jen pro radost, trenér podle toho plán nemění."
      >
        Bere se nejlepší odhad 1RM (Epleyho vzorec, pracovní série do 12 opakování) za posledních {WINDOW_DAYS} dní
        a vyhlazená tělesná váha. Trend porovnává s úrovní před {TREND_DAYS} dny. Hranice úrovní jsou zaokrouhlené
        podle běžných tabulek síly pro muže. Celková úroveň je průměr cviků, které máš odcvičené. Klepnutím na cvik
        otevřeš jeho graf.
      </LabelWithInfo>
    </div>
  );
}

function Shield({ tier }: { tier: TierIndex | null }) {
  const n = tier === null ? 0 : tier + 1;
  return (
    <svg
      width="84"
      height="96"
      viewBox="0 0 84 96"
      role="img"
      aria-label={tier === null ? "Odznak úrovně, zatím prázdný" : `Odznak úrovně ${TIERS[tier]}, ${n}. z 5`}
      className="shrink-0"
    >
      <defs>
        <linearGradient id="strength-shield" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="var(--gradient-start)" />
          <stop offset=".5" stopColor="var(--primary)" />
          <stop offset="1" stopColor="var(--gradient-end)" />
        </linearGradient>
      </defs>
      <path
        d="M42 4 L78 16 L78 46 C78 70 60 86 42 92 C24 86 6 70 6 46 L6 16 Z"
        fill={tier === null ? "var(--muted)" : "url(#strength-shield)"}
      />
      <path d="M42 14 L68 23 L68 46 C68 64 55 76 42 81 C29 76 16 64 16 46 L16 23 Z" fill="var(--card)" />
      <text x="42" y="42" textAnchor="middle" className="font-heading" fontSize="14" fontWeight="700" fill="var(--foreground)">
        {n}/5
      </text>
      {[0, 1, 2, 3, 4].map((i) => (
        <circle
          key={i}
          cx={22 + i * 10}
          cy={58}
          r={3.5}
          fill={i < n ? "var(--primary)" : "var(--muted)"}
        />
      ))}
    </svg>
  );
}
