# Zálohy produkční databáze

Free plán Supabase nemá stahovatelné zálohy ani obnovu k časovému bodu. Proto běží GitHub Action
`.github/workflows/zaloha-db.yml`:

- každou noc (02:17 UTC) a na požádání (Actions → Záloha databáze → Run workflow),
- `pg_dump` tabulek appky (schéma, RLS politiky, práva, data) a účtu z `auth.users`,
- výsledek je **zašifrovaný** heslem (repo je veřejné) a uložený jako artefakt běhu na 90 dní.

Vedlejší efekt: denní dotaz drží free projekt aktivní, Supabase ho po týdnu nečinnosti uspává.

## Jednorázové nastavení
GitHub → repo → Settings → Secrets and variables → Actions → New repository secret:

| Secret | Hodnota |
|---|---|
| `SUPABASE_DB_URL` | produkční Supabase → tlačítko **Connect** → **Session pooler** (port 5432), `[YOUR-PASSWORD]` nahradit heslem k databázi. Direct connection nefunguje, GitHub nemá IPv6. |
| `BACKUP_PASSPHRASE` | dlouhé náhodné heslo; ulož si ho do správce hesel, bez něj zálohu neotevřeš |

## Obnova
1. Actions → poslední zelený běh → stáhni artefakt a rozbal zip.
2. Dešifruj a rozbal: `gpg -d atlas-zaloha-RRRR-MM-DD.tar.gz.gpg | tar -xz` (vznikne `public.sql` a `auth-users.sql`).
3. Do **prázdného** Supabase projektu spusť nejdřív `auth-users.sql`, potom `public.sql` (např. přes `psql "<connection string>" -f soubor.sql`). Záloha obsahuje i RLS politiky a práva.

Obnovu si jednou vyzkoušej na testovacím projektu, ať víš, že záloha funguje.
