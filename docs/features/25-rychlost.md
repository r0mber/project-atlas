# 25 – Rychlost appky

## Proč
Roman cítí znatelnou prodlevu po klepnutí na položku menu. Příčiny:
1. **Region serveru.** Vercel spouští serverové funkce ve výchozím regionu `iad1` (Washington), databáze Supabase je ve Frankfurtu. Každý dotaz do databáze tak letí přes Atlantik a zpět (cca 90–100 ms), stránka jich dělá několik (často i po sobě: kontrola přihlášení, pak data).
2. **Žádný okamžitý stav načítání.** Bez `loading.tsx` Next.js u dynamických stránek nemá co předem načíst (prefetch), takže po klepnutí se nic nestane, dokud server nevyrenderuje celou stránku.
3. **Opakovaná kontrola přihlášení.** Každá datová funkce volala `requireUser()` zvlášť; stránka s 5–7 paralelními dotazy kontrolovala session 5–7×.

## Co to dělá
- `vercel.json`: `"regions": ["fra1"]` – serverové funkce (stránky, akce, proxy, MCP coache) běží ve Frankfurtu vedle databáze.
- `loading.tsx` pro každou záložku a detail (Domů, Historie, detail tréninku, Progres, detail cviku, Profil, Nastavení, Číselník, Import, režim tréninku). Ukazuje skutečný nadpis a pulzující karty (`PageSkeleton`, `src/components/page-skeleton.tsx`). Next.js tuto kostru předem načte, takže po klepnutí se obrazovka přepne hned a data doběhnou.
- `requireUser()` je obalený `cache()` z Reactu: jedna kontrola session na request.
- Nová shadcn komponenta `Skeleton` (`src/components/ui/skeleton.tsx`).

## Data
Bez migrace, bez SQL.

## Hotovo když…
- Klepnutí na položku spodního menu okamžitě přepne obrazovku (nadpis + kostra), data se objeví do zlomku sekundy.
- Ve Vercelu u deploymentu je u Functions region `fra1` (Frankfurt).
