import type { Attribute } from "@/lib/game/engine";

/** Hexagon (or n-gon) chart of the attributes 0–100. Missing values are drawn at 0. */
export function AttributeRadar({ attributes }: { attributes: Attribute[] }) {
  const n = attributes.length;
  const cx = 160;
  const cy = 130;
  const R = 92;
  const point = (i: number, r: number) => {
    const a = (-90 + (360 / n) * i) * (Math.PI / 180);
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as const;
  };
  const poly = (r: (i: number) => number) =>
    attributes.map((_, i) => point(i, r(i)).map((v) => v.toFixed(1)).join(",")).join(" ");
  const label = attributes.map((a) => `${a.label} ${a.value ?? "–"}`).join(", ");

  return (
    <svg viewBox="-75 0 470 262" className="w-full max-w-[420px] self-center" role="img" aria-label={`Vlastnosti: ${label}`}>
      <defs>
        <linearGradient id="radar-gradient" x1="0" x2="1">
          <stop offset="0" stopColor="var(--gradient-start)" />
          <stop offset="0.5" stopColor="var(--primary)" />
          <stop offset="1" stopColor="var(--gradient-end)" />
        </linearGradient>
      </defs>
      {[1, 0.5].map((f) => (
        <polygon key={f} points={poly(() => R * f)} fill="none" stroke="var(--border)" />
      ))}
      {attributes.map((_, i) => {
        const [x, y] = point(i, R);
        return <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke="var(--border)" />;
      })}
      <polygon
        points={poly((i) => (R * (attributes[i].value ?? 0)) / 100)}
        fill="url(#radar-gradient)"
        fillOpacity="0.28"
        stroke="url(#radar-gradient)"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      {attributes.map((a, i) => {
        const [x, y] = point(i, R + 20);
        const anchor = Math.abs(x - cx) < 8 ? "middle" : x > cx ? "start" : "end";
        return (
          <text key={a.key} x={x} y={y + 4} textAnchor={anchor} fontSize="12" fill="var(--muted-foreground)">
            {a.label} <tspan fill="var(--foreground)" fontWeight="600">{a.value ?? "–"}</tspan>
          </text>
        );
      })}
    </svg>
  );
}
