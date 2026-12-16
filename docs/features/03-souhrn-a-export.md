# 03 Souhrn tréninku a export protokolu

## Co má dělat
Po dokončení tréninku ukáže souhrn a protokol `atlas.protocol/v1` pro trenéra (samostatný Claude projekt „Osobní trenér“). Tím se uzavře smyčka trenér → Atlas → trenér. Souhrn i protokol obsahují skutečné pauzy mezi sériemi a mezi cviky.

## Obrazovky
- **Souhrn (`/historie/[id]`)**: po „Uložit trénink“ se otevře sám (s hláškou „Trénink uložený“). Jde se na něj vrátit z Historie.
  - nahoře datum, čas od–do, kolik dní od minulého tréninku, název,
  - dlaždice: čas, počet sérií, objem (kg × opakování), celkové RPE, průměrná pauza mezi sériemi, průměrná pauza mezi cviky,
  - **Protokol pro trenéra**: „Sdílet“ (Web Share API → v Androidu vybrat Claude), „Kopírovat JSON“, „Kopírovat text“, rozbalovací „Zobrazit JSON“. Na počítači bez sdílení zůstanou jen kopírovací tlačítka,
  - cviky ve skutečném pořadí: každá série s pauzou po ní a plánem pro srovnání („pauza 2:15 (plán 2:00)“), u poslední série „pauza před dalším cvikem 3:10“,
  - check-in a poznámky, vysvětlivka, jak se pauza měří,
  - dole **Smazat trénink** (druhé klepnutí potvrdí). Smaže trénink i jeho série (`on delete cascade`), takže zmizí i z grafů a kalendáře. Pak se vrátí do Historie s hláškou „Trénink smazaný“. Plán ve frontě se nevrací.
- **Historie (`/historie`)**: seznam dokončených tréninků (nejnovější nahoře), klepnutí otevře souhrn.

„Sdílet“ i „Kopírovat JSON“ posílají text `Protokol z Atlasu: <název>` a pod tím JSON v bloku ```` ```json ````. „Kopírovat text“ dá čitelnou verzi (`protocolToText()` v `src/lib/workout/protocol-text.ts`).

## Pauzy
Nic nového se neukládá, stačí časy, které už režim tréninku ukládá: `session_sets.completed_at` a `session_exercises.cardio_done_at`. Výpočet v `restTimeline()` (`src/lib/workout/logic.ts`), popis v `docs/schema.md` → Pauzy.

- pauza = od dokončení série do dokončení další věci v tréninku, minus délka té další věci, pokud ji známe (výdrž, kardio),
- u sérií na opakování je v pauze i provedení další série (20–60 s), appka neví, kdy série začala,
- poslední série cviku = pauza před dalším cvikem, supersérie (`group`) se počítá jako „mezi sériemi“,
- mezera přes hodinu se nepočítá.

## Data
Bez migrace. Protokol má nové nepovinné klíče (pořád `v1`): `rest_planned_s` u série, `rest_s` u kardia, `rest_summary` u tréninku. Soubory pro trenéra v `docs/trainer/` jsou aktualizované.

## Později
- Přesnější pauzy: tlačítko „Začínám sérii“ na timeru (pak by pauza neobsahovala provedení série).
- Grafy progresu z historie (hotovo ve `04-progres-a-kalendar.md`).

## Hotovo když…
- [ ] Po „Uložit trénink“ se otevře Souhrn se správnými sériemi, časy a pauzami.
- [ ] „Sdílet“ na Androidu nabídne Claude a vloží protokol do zprávy.
- [ ] „Kopírovat JSON“ a „Kopírovat text“ zkopírují obsah (ukáže se „Zkopírováno“).
- [ ] Historie ukazuje dokončené tréninky a otevírá jejich souhrn.
- [ ] Na 390 px jde všechno ovládat palcem.
