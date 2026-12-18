# Atlas – pravidla pro Claude Code

Atlas je osobní tréninkový deník (PWA). Co appka dělá: `docs/PRODUCT.md`. Jak je postavená: `docs/ARCHITECTURE.md`. Specifikace funkcí: `docs/features/NN-nazev.md`. Co je hotové a co se chystá: `docs/BACKLOG.md`.

@AGENTS.md

## Stack
- Next.js 16 (App Router, TypeScript, Turbopack), React 19
- Tailwind CSS v4 + shadcn/ui (styl new-york, komponenty v `src/components/ui`)
- Supabase (Postgres + RLS, Auth, Storage), klient přes `@supabase/ssr`
- Hosting Vercel, každé PR má náhledovou URL
- PWA: `src/app/manifest.ts`, `public/sw.js`, ikony v `public/icons`

## Příkazy
- `npm run dev` – lokální vývoj (potřebuje `.env.local`, viz `.env.example`)
- `npm run build` – produkční build (spusť před každým PR)
- `npm run lint` – ESLint
- `npx tsc --noEmit` – kontrola typů (po `npm run build`, který vygeneruje typy rout)

## Konvence
- UI texty česky, kód, názvy proměnných a komentáře anglicky.
- Mobil first: navrhuj na 390 px šířky, pak desktop (`md:` a výš). Dotykové cíle min. 44 px.
- Jen tmavý vzhled. Barvy ber z tokenů v `src/app/globals.css` (`bg-card`, `text-primary`, `text-muted-foreground`…), ne z natvrdo psaných hexů.
- Nadpisy `font-heading` (Space Grotesk), text Inter.
- Ikony z `lucide-react`, žádné emoji v UI.
- Nové shadcn komponenty: `ui.shadcn.com` není z prostředí Claude Code dostupné, zdroj ber z GitHubu `shadcn-ui/ui` (`apps/v4/registry/new-york-v4/ui/<nazev>.tsx`) a import `cn` přepiš na `@/lib/utils`.
- Server Components jako výchozí, `"use client"` jen tam, kde je potřeba interakce.

## Data a přihlášení
- Appku používá jen jeden člověk. Přístup hlídá `src/proxy.ts` (dřív middleware) + allowlist `ALLOWED_EMAILS`.
- Každá serverová stránka nebo akce, která sahá na data, volá `requireUser()` z `src/lib/auth.ts`.
- Supabase klient: v serverovém kódu `@/lib/supabase/server`, v prohlížeči `@/lib/supabase/client`. Nový klient pro každý request.
- Každá tabulka má zapnuté RLS s politikou `user_id = auth.uid()` a v migraci `grant select, insert, update, delete … to authenticated, service_role` (Supabase výchozí práva nové tabulce nedává; `service_role` potřebuje MCP coache).
- Změny schématu jako SQL migrace v `supabase/migrations/` (vznikne s první tabulkou).
- Secret / service_role klíč nikdy do `NEXT_PUBLIC_*` ani do klientského kódu.

## Postup práce
- Jedna funkce = jedna spec v `docs/features/` + jedno PR.
- Malá PR, popis česky, včetně „jak otestovat na náhledové URL v telefonu“.
- Každé PR aktualizuje `docs/BACKLOG.md`: přesune položku do správného stavu a doplní odkaz na PR a spec. Položka jde do „Rozpracováno“ hned, jak se na ní začne pracovat (první commit nebo PR), ne až při merge. Nové nápady a rozhodnutí („chci“, „ne“, „později“) se zapisují tam.
- Backlog se aktualizuje přímo ve feature PR: v posledním commitu před merge přesuň položku rovnou do „Hotovo“ (s číslem PR a odkazem na spec). Žádná samostatná PR jen kvůli backlogu po merge.
- Změny jen v `docs/` a `*.md` na Vercelu build přeskočí (`scripts/vercel-ignore.sh` ve `vercel.json`). Appka proto nesmí za běhu ani při buildu číst soubory z `docs/` ani žádné `.md`.
- Každá položka backlogu má stálé ID `USn`. Nová položka dostane „Další volné ID“ z hlavičky `BACKLOG.md` a to číslo se v hlavičce zvýší. ID se nikdy nemění ani znovu nepoužívá. Spec, název PR, popis PR i commit uvádějí ID (např. `US41 Hlasové hlášení v pauze`).
