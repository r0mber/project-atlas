# Backlog Atlasu

Jeden seznam všeho, co je hotové, rozpracované a co se chystá. Každé PR ho aktualizuje (přesune položku, doplní odkaz na PR a spec).

**Stavy:** ✅ Hotovo · 🔧 Rozpracováno (otevřené PR) · ⏸️ Čeká (schválený směr, ještě nezačato) · ⭐ Chci (vybráno, nezačato) · ❓ K rozhodnutí · 💤 Možná později · ❌ Ne

Pořadí SQL u PR s migrací: **SQL v test DB → otestovat náhled → SQL v prod → merge.**

_Naposledy aktualizováno: 2026-12-18_

## 🔧 Rozpracováno

| Položka | PR | Spec | Co zbývá |
|---|---|---|---|
| Obvod pasu u měření těla (US10) | [#45](https://github.com/r0mber/project-atlas/pull/45) | `features/26-obvod-pasu.md` (v PR) | SQL test → náhled → SQL prod → merge, pak nové `instrukce.md` trenérovi |
| Cíle s trenérem (US11) | [#46](https://github.com/r0mber/project-atlas/pull/46) | `features/26-cile.md` (v PR) | Až po #45: vyřešit konflikty s #45 (a přečíslovat spec na 27), pak SQL test → náhled → SQL prod → merge, nové `instrukce.md` + `atlas-format.md` trenérovi |
| Noční zálohy produkční DB | [#29](https://github.com/r0mber/project-atlas/pull/29) (draft) | `ZALOHY.md` (v PR) | Odloženo k fázi Galaxy Watch. Potřebuje secrets `SUPABASE_DB_URL` + `BACKUP_PASSPHRASE` |

## ⏸️ Čeká: Galaxy Watch (schválený směr)

Data přes Samsung Health → malá Android appka „Atlas Sync“ → Supabase. PWA sama data z hodinek číst neumí.

| # | Položka | Stav |
|---|---|---|
| 1 | Testovací APK (ověřit, že se data dají číst) | ⏸️ |
| 2 | Spánek, kroky a aktivita, složení těla z hodinek | ⏸️ |
| 3 | Atlas Watch: tep během tréninku pro trenéra | ⏸️ |
| 4 | Kolo, běh a GPS (vzdálenost, tempo, převýšení, trasa) | ⏸️ |
| 5 | Nadstavba: chytrá pauza, zátěž z tepu, ranní připravenost, týdenní zdravotní report, později HRV a varování před nemocí | ⏸️ |

## ⭐ Chci (z inspirace jinými appkami)

| Položka | Poznámka | SQL |
|---|---|---|
| Hlasové hlášení v pauze | „10 s, další: dřep 80 kg × 8“. Doporučeno jako první | ne |
| Mapa svalů s regenerací | Silueta těla obarvená podle odpočinku a zanedbání | ne |
| Měsíční a roční rekapitulace | Karty ve stylu „rok ve sportu“ | ne |
| Úroveň síly vůči váze | Poměr k tělesné váze u hlavních cviků, Začátečník…Elita | ne |

## ❓ K rozhodnutí

| Položka | Poznámka |
|---|---|
| Tréninková zátěž a čerstvost | RPE × minuty, forma vs. únava v čase |
| Skóre připravenosti | Z check-inu před tréninkem (později i z hodinek) |
| Mince a obchod s odměnami | Mince za level, odznak a týden série; vlastní odměny s cenou, „Koupit“, historie |
| Výraznější levely partií | Základ hotový v #43, případně víc vizuálně |
| Automatické testy | Playwright v GitHub Actions na náhledu s test DB |
| Widget na plochu (Android) | Další trénink, série, level |

## 💤 Možná později

- Kalkulačka kotoučů
- Export všech dat do CSV (i jako ruční záloha)
- Úprava layoutu obrazovky tréninku (varianty A/B/C v mockupu)
- Vlastní doména

## ❌ Ne (rozhodnuto)

- Automatická progrese a deloady v appce (plánuje trenér)
- Sociální funkce, feedy, segmenty, nahrávání na Stravu
- Vlastní GPS tracker v PWA (běh přijde z hodinek)
- Zahřívací série v appce, fotky postavy, video u cviku, obrázek ke sdílení
- Offline režim, tlačítko „Začínám sérii“
- Trénink přizpůsobený gamifikaci (trenér plánuje jen podle dat)

## ✅ Hotovo

| Funkce | PR | Spec |
|---|---|---|
| Kostra appky (Next.js, Supabase, PWA, přihlášení) | #1 | – |
| Import tréninku od trenéra, formát plánu | #2, #4, #16 | [01](features/01-import-treninku.md) |
| Vzhled: ametystový přechod, logo | #3, #17, #36, #37 | – |
| Instrukce a soubory pro trenéra | #5, #7, #15 | `trainer/` |
| Režim tréninku: série, pauza, pořadí, drag & drop | #6, #8, #13 | [02](features/02-rezim-treninku.md) |
| Souhrn a export protokolu | #9 | [03](features/03-souhrn-a-export.md) |
| Progres u cviků a kalendář | #10, #11 | [04](features/04-progres-a-kalendar.md) |
| Číselník cviků, náhrada, vynechání, swipe | #12 | [05](features/05-ciselnik-cviku.md) |
| Vysvětlivky „i“ k RPE a check-inu | #14 | – |
| Minule u cviku, oprava RPE swipe, stažení .json | #18, #21 | [06](features/06-minule-u-cviku.md) |
| Přehled tréninku, přidání cviku, supersérie | #19 | [07](features/07-prehled-pridani-superserie.md) |
| Náhrada ze stejné partie, osobní rekordy | #20 | [08](features/08-nahrada-a-rekordy.md) |
| Trend váhy a týdenní série podle partií | #22 | [09](features/09-vaha-a-tydenni-serie.md) |
| Ruční úprava času tréninku | #23 | [10](features/10-cas-treninku.md) |
| Zrušený trénink se smaže | #24 | – |
| Napojení trenéra přes MCP | #25, #26 | [11](features/11-napojeni-coache.md) |
| Testovací databáze pro náhledy | #28 | `ARCHITECTURE.md` |
| Časovač výdrže, cviky podle partií | #27 | [12](features/12-casovac-vydrze-a-partie.md) |
| Dashboard na Domů | #30 | [13](features/13-dashboard.md) |
| Přehled tréninku na celou obrazovku | #31 | [14](features/14-prehled-treninku.md) |
| Plán před tréninkem a jeho úpravy | #32, #33 | [15](features/15-plan-pred-treninkem.md), [16](features/16-upravy-planu.md) |
| Statistiky: zvednuto podle partií | #34, #40 | [17](features/17-statistiky.md), [21](features/21-hodnoty-v-grafech-a-vaha.md) |
| Souhrn po tréninku + průměr 6 týdnů | #35 | [18](features/18-souhrn-po-treninku.md) |
| Gamifikace: XP, úrovně, série, odznaky, výzvy | #38 | [19](features/19-gamifikace.md) |
| Přidat cvik v plánu před tréninkem | #39 | [20](features/20-pridat-cvik-pred-treninkem.md) |
| Zápis tělesné váhy | #41 | [22](features/22-zapis-vahy.md) |
| Složení těla (US9) | #42 | [23](features/23-slozeni-tela.md) |
| Levely partií | #43 | [24](features/24-levely-partii.md) |
| Rychlost (Frankfurt, okamžité načítání) | #44 | [25](features/25-rychlost.md) |
