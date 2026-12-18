# Atlas: osobní tréninkový deník

**Cíl:** vést tréninky podle plánu od AI trenéra (samostatný Claude projekt), zapisovat skutečný výkon a vracet trenérovi protokol pro další plán.

**Pro koho:** jen pro Romana. Trénuje 2–3× týdně bez pevného rytmu, proto appka nemá týdenní rozvrh, ale **frontu tréninků**: trenér nahraje příští trénink (případně 1–2 do zásoby) a jede se ten nahoře.

## MVP
1. Import tréninku (JSON od trenéra, pevné schéma) do fronty „příští tréninky“.
2. Režim tréninku: cvik po cviku, série předvyplněné z plánu, potvrzení nebo úprava opakování a kg, RPE, poznámka.
3. Automatický timer pauzy po sérii (vibrace na konci) + celkový čas tréninku.
4. Kardio: čas, vzdálenost, tep.
5. Na začátku tréninku: jak se cítím (spánek, únava, bolest 1–5).
6. Export protokolu (JSON + čitelný text) pro trenéra přes Sdílet. Protokol nese datum, počet dní od minulého tréninku, pocity a poznámky.
7. Historie tréninků a jednoduchý progres u cviku.
8. Přihlášení jen pro Romana, data v Supabase.

## Další verze
- **v2 (hotovo):** grafy (max kg, objem, odhad 1RM), osobní rekordy, statistiky, gamifikace, cíle, ranní měření. Offline režim zamítnutý.
- **v3 (hotovo):** trenér napojený přímo na databázi přes MCP konektor Atlasu (`/api/mcp`), bez kopírování.
- **v4 (plán):** Galaxy Watch 5 Pro: Android appka „Atlas Sync“ čte Samsung Health (Samsung Health Data SDK) a posílá do Atlasu spánek, aktivitu a složení těla, appka „Atlas Watch“ na hodinkách ukazuje trénink a měří tep, později GPS. PWA k datům hodinek přístup nemá. Podrobnosti v `docs/galaxy-watch/`.
- **Redesign** celé appky (US62).

## Stav
Co je hotové, rozpracované a co se chystá, je v `docs/BACKLOG.md` (každá položka má ID `USn`). Specifikace funkcí jsou v `docs/features/`.

## Design
Tmavý vzhled s ametystovým akcentem a přechodem modrá → fialová → růžová. Náhled obrazovek: https://claude.ai/artifact/6NyHTJTgeuiiz7vr7xHUhT
