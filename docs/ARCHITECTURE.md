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
4. **Hosting:** Vercel, náhledová URL pro každé PR, produkce z `main`.
5. **Data:** Supabase Postgres s Row Level Security. Migrace v `supabase/migrations/` (spouští se ručně v SQL Editoru). Přístup k datům přes `src/lib/data/`, JSON formáty plánu a protokolu jako zod schémata v `src/lib/schemas/` (popis `docs/schema.md`).
6. **Přihlášení:** Supabase Auth, e-mail + heslo. Registrace vypnutá, účet existuje jen jeden.
7. **Soubory:** Supabase Storage (až bude potřeba).
8. **Plánované úlohy:** Vercel Cron nebo Supabase Edge Functions (až bude potřeba).

## Responzivní layout
- Mobil (< 768 px): obsah + spodní lišta se 4 záložkami (Domů, Historie, Progres, Nastavení).
- Tablet a desktop (`md:`): boční panel vlevo, obsah max. 768 px na střed.
- Komponenty: `src/components/app-nav.tsx`, `src/components/page-header.tsx`.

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

## Jednorázové nastavení Supabase
1. Projekt v regionu **Central EU (Frankfurt)**.
2. Authentication → Sign In / Providers → Email: zapnuto. **Allow new users to sign up: vypnout.**
3. Authentication → Users → Add user → Create new user: tvůj e-mail + heslo, „Auto Confirm User“ zaškrtnout.
4. Authentication → URL Configuration → Site URL: produkční adresa z Vercelu.

## PWA
- Service worker se registruje jen v produkci (`src/components/sw-register.tsx`).
- Teď: appka jde nainstalovat, statické soubory se cachují, bez sítě se ukáže `offline.html`.
- Plný offline režim (rozjetý trénink bez signálu, synchronizace) je ve v2.

## Galaxy Watch (plán, zatím nezačato)
Data z hodinek jdou přes telefon, protože Samsung nemá cloudové API a PWA k nim nevidí.
- **Atlas Sync** (Android, Kotlin, telefon) čte Samsung Health přes Samsung Health Data SDK a posílá novinky na `/api/sync`.
- **Atlas Watch** (Wear OS, hodinky) ukazuje trénink, měří tep (Health Services) a posílá ho na `/api/sync`.
- `/api/sync` je mimo proxy jako `/api/mcp`, chrání ho token `ATLAS_SYNC_TOKEN`, do DB jde secret klíčem.
- Kód bude ve složce `android/`. Samsung SDK do veřejného repa nesmí, build si ho stáhne z privátního bucketu.
- Podrobnosti: `docs/galaxy-watch/PLAN.md`, analýza `ANALYZA.md`, ruční kroky `POSTUP.md`.

## Pozdější varianta B
Hetzner VPS + Coolify + PocketBase, pokud by free tier přestal stačit.
