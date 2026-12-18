# Architektura (varianta A)

```
📱 Telefon (PWA na ploše)
      │ HTTPS
      ▼
▲ Vercel: Next.js (React UI + serverové funkce)
      │
      ▼
⚡ Supabase: Postgres + Auth + Storage (EU, Frankfurt)

GitHub (repo, PR) ← Claude Code píše kód
      │ merge → automatický deploy na Vercel
```

## Vrstvy
1. **Klient:** PWA přidaná na plochu (Android i iPhone). Manifest `src/app/manifest.ts`, service worker `public/sw.js`, ikony `public/icons`.
2. **UI:** React 19 + TypeScript, Tailwind CSS v4 + shadcn/ui. Tmavý vzhled s ametystovým akcentem (`#A78BFA`) a přechodem `#4F8FEA → #A78BFA → #D65FD6`, tokeny v `src/app/globals.css`.
3. **Aplikace / backend:** Next.js 16 App Router. Stránky v `src/app`, přihlášené obrazovky ve skupině `src/app/(app)`, serverové akce vedle stránek (`actions.ts`).
4. **Hosting:** Vercel, náhledová URL pro každé PR, produkce z `main`. Funkce běží ve Frankfurtu (`vercel.json` → `regions: ["fra1"]`, stejně jako Supabase). Změny jen v `docs/` a `*.md` build přeskočí (`ignoreCommand` → `scripts/vercel-ignore.sh`), proto appka nesmí číst soubory z `docs/` ani `.md`.
5. **Data:** Supabase Postgres s Row Level Security. Migrace v `supabase/migrations/` (spouští se ručně v SQL Editoru). Přístup k datům přes `src/lib/data/`, JSON formáty plánu a protokolu jako zod schémata v `src/lib/schemas/` (popis `docs/schema.md`). Přehled tabulek a logiky níže.
6. **Přihlášení:** Supabase Auth, e-mail + heslo. Registrace vypnutá, účet existuje jen jeden.
7. **Napojení trenéra:** MCP server na `/api/mcp` (viz níže), trenér v Claude projektu čte data a zapisuje do fronty.
8. **Soubory:** Supabase Storage (až bude potřeba).
9. **Plánované úlohy:** Vercel Cron nebo Supabase Edge Functions (až bude potřeba, např. noční zálohy US35).
10. **Hodinky (plán):** Galaxy Watch přes Android appku „Atlas Sync“, postup v `docs/galaxy-watch/`, položky US36–US40 v `docs/BACKLOG.md`.

## Responzivní layout
- Mobil (< 768 px): obsah + spodní lišta se 6 záložkami (Domů, Historie, Progres, Cíle, Profil, Nastavení).
- Tablet a desktop (`md:`): boční panel vlevo, obsah max. 768 px na střed.
- Komponenty: `src/components/app-nav.tsx`, `src/components/page-header.tsx`.
- Každá záložka má `loading.tsx` s kostrou, aby přepnutí bylo okamžité (spec 25).

## Obrazovky (routy)
| Routa | Co je tam | Spec |
|---|---|---|
| `/` | Dashboard: příští trénink, týdenní statistiky, nejbližší cíle, hra (level, zanedbané partie) | 13, 19, 27 |
| `/import` | Import plánu od trenéra do fronty | 01 |
| `/trenink/zacit/[id]` | Plán před tréninkem (úpravy, supersérie) → Jak se cítím → Start | 15, 16, 20, 32 |
| `/trenink` | Režim tréninku (mimo layout se záložkami) | 02, 06, 07, 12, 14, 28 |
| `/historie`, `/historie/[id]` | Kalendář a seznam tréninků, souhrn a export protokolu | 03, 04, 10, 18 |
| `/historie/rekapitulace` | Měsíční a roční rekapitulace | 30 |
| `/progres`, `/progres/cvik` | Cviky a Statistiky (objem, váha, zátěž), detail cviku | 04, 09, 17, 29, 33 |
| `/cile`, `/cile/novy` | Cíle | 27 |
| `/profil` | Level, partie, odznaky, výzvy, ranní měření (váha, složení těla, pas) | 19, 22–24, 26, 31 |
| `/nastaveni` | Odkaz na číselník, hlasové hlášení, nastavení hry a pauzy v sérii | 19, 28 |
| `/cviky` | Číselník cviků a import od trenéra | 05 |
| `/api/mcp` | MCP konektor trenéra | 11 |

## Tabulky
Všechny mají RLS `user_id = auth.uid()` a granty pro `authenticated` i `service_role`.

| Tabulka | Obsah | Migrace |
|---|---|---|
| `planned_workouts` | Fronta tréninků od trenéra (`atlas.plan/v1`) | 20261216… |
| `workout_sessions` | Odcvičené tréninky: časy, check-in, RPE, hodnocení trenéra | 20261217…, 20261221… |
| `session_exercises` | Cviky v tréninku: pořadí, náhrada, vynechání, přidané cviky, supersérie, upravený plán, výzvy | 20261217…, 20261220…, 20261223…, 20261224… |
| `session_sets` | Série (client uuid, typ, opakování, kg, RPE, problémy, čas dokončení) | 20261217…, 20261219… |
| `exercises` | Číselník cviků s kódy a partiemi, poznámka trenéra | 20261218…, 20261221… |
| `user_settings` | Týdenní cíl, hra zapnutá, skryté partie | 20261224… |
| `week_pauses` | Pauzy v týdenní sérii (nemoc, dovolená) | 20261224… |
| `badges` | Odznaky (pravidla od trenéra) | 20261224… |
| `body_weights` | Ranní měření: váha, složení těla, pas | 20261225…, 20261226…, 20261227… |
| `goals` | Cíle | 20261228… |

Výpočty se neukládají, počítají se při načtení: XP a levely `src/lib/game/`, progres a statistiky `src/lib/progress/` (objem, zátěž `load.ts`), cíle `src/lib/goals/`, připravenost `src/lib/readiness.ts`, logika tréninku a protokol `src/lib/workout/`. Hlasové hlášení (`src/lib/voice.ts`) si nastavení drží jen v prohlížeči.

## Konektor trenéra (MCP)
`src/app/api/mcp/route.ts`, nástroje v `src/lib/mcp/tools.ts`, spec `docs/features/11-napojeni-coache.md`. Jen produkce.
- **Čtení:** `atlas_overview`, `get_queue`, `list_workouts`, `get_workout_protocol`, `get_exercise_progress`, `get_weekly_volume`, `get_training_load`, `get_body_weight`, `get_body_composition`, `get_catalog`, `get_badges`, `get_goals`.
- **Zápis:** `queue_workouts`, `update_queued_workout`, `remove_from_queue`, `add_exercise`, `set_exercise_note`, `set_workout_review`, `upsert_badges`, `upsert_goals`. Nic nemaže natrvalo.

## Přihlášení a ochrana dat
- `src/proxy.ts` běží před každým požadavkem (kromě statických souborů):
  - obnoví session cookie Supabase (`getClaims()`),
  - kdo není přihlášený, nebo jeho e-mail není v `ALLOWED_EMAILS`, jde na `/login`,
  - když chybí proměnné Supabase, ukáže `/setup` místo pádu.
- `requireUser()` v `src/lib/auth.ts` je druhá kontrola přímo u dat (Data Access Layer).
- Login (`src/app/login`) přihlásí jen e-mail z allowlistu a jinak vrací vždy stejnou chybu.
- RLS v databázi je poslední pojistka: i s veřejným klíčem nikdo nevidí cizí řádky.
- Výjimka: `/api/mcp` (napojení coache, `docs/features/11-napojeni-coache.md`) je mimo proxy, chrání ho token `ATLAS_MCP_TOKEN` a do DB jde secret klíčem. Data layer bere klienta přes `db()` (`src/lib/db.ts`).

## Proměnné prostředí
| Název | Kde v Supabase | Poznámka |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Project Settings → Data API → Project URL | veřejná |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Project Settings → API Keys → Publishable key (`sb_publishable_…`), případně starší `anon` klíč | veřejná, chrání ji RLS |
| `ALLOWED_EMAILS` | tvůj e-mail | čárkou oddělený seznam, jen na serveru |
| `SUPABASE_SECRET_KEY` | Project Settings → API Keys → Secret keys (`sb_secret_…`) | jen server a jen Production, pro MCP coache |
| `ATLAS_MCP_TOKEN` | vymyslíš (40+ náhodných znaků) | jen Production, token konektoru coache |

`NEXT_PUBLIC_*` se vkládají do kódu při buildu, takže po změně ve Vercelu je potřeba nový deploy.

## Testovací databáze (Preview)
Dva Supabase projekty: **produkční** (appka na hlavní adrese) a **testovací** `atlas-test` (náhledové URL z PR). Ve Vercelu mají `NEXT_PUBLIC_SUPABASE_URL` a `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` dvě verze: typ **Config**, jedna jen pro Production, druhá jen pro Preview. Proměnné pro MCP coache jsou jen v Production, coach tedy vždycky pracuje s produkcí.

- Každou novou migraci spusť v **obou** projektech: nejdřív v testovacím, po merge v produkčním.
- Čistou testovací databázi založíš tak, že v ní nejdřív vytvoříš uživatele (Authentication → Users) a pak v SQL Editoru spustíš všechny soubory z `supabase/migrations/` popořadě. Katalog cviků se naplní jen pro uživatele, který už existuje.
- Data v testovací databázi jsou na hraní, klidně je smaž.
- Testovací data leží v souborech Claude projektu (`atlas/testovaci-db/`, ne v repu): `atlas-schema-komplet.sql` (schéma do migrace 20261222, novější migrace spusť zvlášť), `cviselnik-test.sql` (55 cviků), `testovaci-data.sql` (31 tréninků, fronta, hodnocení trenéra) a hned po něm `testovaci-data-doplnek.sql` (ranní měření, cíle, pauzy v sérii). Skripty se odmítnou spustit v produkci a jdou pouštět opakovaně; data se posunou k dnešku.
- Stálá náhledová adresa se vším z `main` = náhled větve, která je na `main` srovnaná.

## Jednorázové nastavení Supabase
1. Projekt v regionu **Central EU (Frankfurt)**.
2. Authentication → Sign In / Providers → Email: zapnuto. **Allow new users to sign up: vypnout.**
3. Authentication → Users → Add user → Create new user: tvůj e-mail + heslo, „Auto Confirm User“ zaškrtnout.
4. Authentication → URL Configuration → Site URL: produkční adresa z Vercelu.

## PWA
- Service worker se registruje jen v produkci (`src/components/sw-register.tsx`).
- Appka jde nainstalovat, statické soubory se cachují, bez sítě se ukáže `offline.html`.
- Plný offline režim Roman nechce (v posilovně je signál), viz `docs/BACKLOG.md` → Ne.

## Galaxy Watch (plán, zatím nezačato)
Data z hodinek jdou přes telefon, protože Samsung nemá cloudové API a PWA k nim nevidí.
- **Atlas Sync** (Android, Kotlin, telefon) čte Samsung Health přes Samsung Health Data SDK a posílá novinky na `/api/sync`.
- **Atlas Watch** (Wear OS, hodinky) ukazuje trénink, měří tep (Health Services) a posílá ho na `/api/sync`.
- `/api/sync` je mimo proxy jako `/api/mcp`, chrání ho token `ATLAS_SYNC_TOKEN`, do DB jde secret klíčem.
- Kód bude ve složce `android/`. Samsung SDK do veřejného repa nesmí, build si ho stáhne z privátního bucketu.
- Podrobnosti: `docs/galaxy-watch/PLAN.md`, analýza `ANALYZA.md`, ruční kroky `POSTUP.md`.

## Pozdější varianta B
Hetzner VPS + Coolify + PocketBase, pokud by free tier přestal stačit.
