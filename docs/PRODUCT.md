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
- **v2:** grafy (max kg, objem, odhad 1RM), osobní rekordy, offline režim.
- **v3:** trenér napojený přímo na databázi (MCP konektor do Supabase), bez kopírování.
- **v4:** Galaxy Watch 5 Pro: Android appka Atlas Sync čte Samsung Health (Samsung Health Data SDK) a posílá data do Atlasu, appka Atlas Watch na hodinkách ukazuje trénink a měří tep. PWA k datům hodinek přístup nemá. Podrobnosti v `docs/galaxy-watch/`.

## Stav
- [x] Kostra appky (Next.js, Supabase, PWA, přihlášení, layout)
- [x] 01 Import tréninku (`docs/features/01-import-treninku.md`), formát dat `docs/schema.md`, soubory pro Claude projekt trenéra `docs/trainer/`
- [ ] Další funkce MVP: specifikace postupně v `docs/features/`

## Design
Tmavý vzhled s ametystovým akcentem a přechodem modrá → fialová → růžová. Náhled obrazovek: https://claude.ai/artifact/6NyHTJTgeuiiz7vr7xHUhT
