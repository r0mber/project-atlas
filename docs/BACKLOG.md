# Backlog Atlasu

Jeden seznam všeho, co je hotové, rozpracované a co se chystá. Každé PR ho aktualizuje (přesune položku, doplní odkaz na PR a spec).

**Stavy:** ✅ Hotovo · 🔧 Rozpracováno (otevřené PR) · ⏸️ Čeká (schválený směr, ještě nezačato) · ⭐ Chci (vybráno, nezačato) · ❓ K rozhodnutí · 💤 Možná později · ❌ Ne

Pořadí SQL u PR s migrací: **SQL v test DB → otestovat náhled → SQL v prod → merge.**

**ID:** každá položka má stálé ID `USn`, které se nikdy nemění ani znovu nepoužívá (ani když se položka zruší nebo přesune). US1–US11 jsou původní návrhy trenéra (US7 se v repu nedohledalo, číslo zůstává rezervované). Nová položka dostane další volné ID. **Další volné ID: US69** (US66 má rozpracované PR #67)

_Naposledy aktualizováno: 2026-12-18_

## 🔧 Rozpracováno

| ID | Položka | PR | Spec | Co zbývá |
|---|---|---|---|---|
| US35 | Noční zálohy produkční DB | [#29](https://github.com/r0mber/project-atlas/pull/29) (draft) | `ZALOHY.md` (v PR) | Odloženo k fázi Galaxy Watch. Potřebuje secrets `SUPABASE_DB_URL` + `BACKUP_PASSPHRASE` |

## ⏸️ Čeká: Galaxy Watch (schválený směr)

Data přes Samsung Health → malá Android appka „Atlas Sync“ → Supabase. PWA sama data z hodinek číst neumí.

Analýza: [galaxy-watch/ANALYZA.md](galaxy-watch/ANALYZA.md), plán: [galaxy-watch/PLAN.md](galaxy-watch/PLAN.md), co musí Roman udělat ručně: [galaxy-watch/POSTUP.md](galaxy-watch/POSTUP.md).

| ID | Fáze | Položka | Stav |
|---|---|---|---|
| US36 | 1 | Testovací APK (ověřit, že se data dají číst) | ⏸️ |
| US37 | 2 | Spánek, kroky a aktivita, složení těla z hodinek | ⏸️ |
| US38 | 3 | Atlas Watch: tep během tréninku pro trenéra | ⏸️ |
| US39 | 4 | Kolo, běh a GPS (vzdálenost, tempo, převýšení, trasa) | ⏸️ |
| US40 | 5 | Nadstavba: chytrá pauza, zátěž z tepu, týdenní zdravotní report, později HRV a varování před nemocí. Ranní připravenost z hodinek je sloučená do US46 (druhý zdroj stejného skóre). | ⏸️ |

## ⭐ Chci

| ID | Položka | Poznámka | SQL |
|---|---|---|---|
| US62 | Redesign celé appky | Plánováno. Začít znovu od současného stavu appky, ne ze starých mockupů z doby PR 3. Stránka **Profil** je přeplněná (váha, složení těla, pas, levely, partie, odznaky…) a musí se rozdělit a přeuspořádat. Součástí je i layout obrazovky tréninku (dřív US53, varianty A/B/C v mockupu). Mapa svalů (US42, Profil › Partie): zvážit přechod na variantu B (jedna postava + detail po ťuknutí, [mockup](https://claude.ai/artifact/GD16G3nLXMREGSHZhgikWG)), protože varianta A se na displej telefonu nevejde a její hlavní výhoda (vše vidět najednou) tam padá. | asi ne |

## ❓ K rozhodnutí

| ID | Položka | Poznámka |
|---|---|---|
| US47 | Mince a obchod s odměnami | Mince za level, odznak a týden série; vlastní odměny s cenou, „Koupit“, historie |
| US49 | Automatické testy | Playwright v GitHub Actions na náhledu s test DB |
| US50 | Widget na plochu (Android) | Další trénink, série, level |
| US67 | Hlášení konce pauzy z hodinek / nativní appky | Hlas nebo vibrace konce pauzy z Atlas Watch / Atlas Sync, funguje i se zhasnutým displejem telefonu (PWA hlas US41 ne). Navázat na Galaxy Watch US36–US40. Roman 2026-12-19: nápad, neimplementovat. |
| US68 | Animace XP a postupu v souhrnu | Naskakování XP, level-up, rozsvícení siluety procvičených partií, odznak. [Mockup](https://claude.ai/artifact/4MsVUXRiW9SS622bnShppV), doporučená varianta A, Roman zatím nevybral. Roman 2026-12-19: nápad, neimplementovat. |
| US64 | Živý coach v tréninku | Po zapsané sérii hned odpoví textem nebo hlasem (Claude API ze serverové route, systémový prompt podle instrukcí trenérského projektu, kontext: plán, dnešní série, minule). Roman 2026-12-19: nápad, zatím neimplementovat. **Paywall:** potřebuje API klíč z console.anthropic.com s předplaceným kreditem; platí se podle spotřeby tokenů, zvlášť od předplatného Claude (Pro/Max API nepokrývá). Odhad pro ~20 sérií za trénink s cachováním kontextu: Claude Opus 5.5 (4/20 USD za 1M tokenů vstup/výstup) zhruba 3–7 Kč za trénink, Claude Sonnet 5.5 (2/10 USD) asi polovina, Claude Haiku 5.5 (0,10/0,50 USD) pod 1 Kč. Hlas přes čtení v telefonu (jako US41) je zdarma. Vědomá výjimka z pravidla, že Atlas nic nedoporučuje: mluví coach, ne appka. |
| US63 | Skutečná pauza a délka série | Tlačítko „Začínám sérii“ po vypršení pauzy, aby appka měřila skutečnou pauzu i jak dlouho trvala každá série. Teď se pauza počítá od dokončení série k dokončení další, takže v ní je i provedení série. Roman 2026-12-19: zatím neimplementovat, jen zapsat. Znovu otevírá část US59. |

## 💤 Možná později

- **US51** Kalkulačka kotoučů
- **US52** Export všech dat do CSV (i jako ruční záloha)
- ~~**US53** Úprava layoutu obrazovky tréninku~~ → sloučeno do US62 (ID se znovu nepoužívá)
- **US54** Vlastní doména

## ❌ Ne (rozhodnuto)

- **US55** Automatická progrese a deloady v appce (plánuje trenér)
- **US56** Sociální funkce, feedy, segmenty, nahrávání na Stravu
- **US57** Vlastní GPS tracker v PWA (běh přijde z hodinek)
- **US58** Zahřívací série v appce, fotky postavy, video u cviku, obrázek ke sdílení
- **US59** Offline režim, tlačítko „Začínám sérii“
- **US60** Trénink přizpůsobený gamifikaci (trenér plánuje jen podle dat)

## ✅ Hotovo

| ID | Funkce | PR | Spec |
|---|---|---|---|
| US12 | Kostra appky (Next.js, Supabase, PWA, přihlášení) | #1 | – |
| US13 | Import tréninku od trenéra, formát plánu | #2, #4, #16 | [01](features/01-import-treninku.md) |
| US14 | Vzhled: ametystový přechod, logo | #3, #17, #36, #37 | – |
| US15 | Instrukce a soubory pro trenéra | #5, #7, #15 | `trainer/` |
| US16 | Režim tréninku: série, pauza, pořadí, drag & drop | #6, #8, #13 | [02](features/02-rezim-treninku.md) |
| US17 | Souhrn a export protokolu | #9 | [03](features/03-souhrn-a-export.md) |
| US2 | Progres u cviků a kalendář | #10, #11 | [04](features/04-progres-a-kalendar.md) |
| US18 | Číselník cviků, náhrada, vynechání, swipe | #12 | [05](features/05-ciselnik-cviku.md) |
| US19 | Vysvětlivky „i“ k RPE a check-inu | #14 | – |
| US8 | Minule u cviku, oprava RPE swipe, stažení .json | #18, #21 | [06](features/06-minule-u-cviku.md) |
| US20 | Přehled tréninku, přidání cviku, supersérie | #19 | [07](features/07-prehled-pridani-superserie.md) |
| US1, US4 | Náhrada ze stejné partie, osobní rekordy | #20 | [08](features/08-nahrada-a-rekordy.md) |
| US3, US5 | Trend váhy a týdenní série podle partií | #22 | [09](features/09-vaha-a-tydenni-serie.md) |
| US6 | Ruční úprava času tréninku | #23 | [10](features/10-cas-treninku.md) |
| US21 | Zrušený trénink se smaže | #24 | – |
| US22 | Napojení trenéra přes MCP | #25, #26 | [11](features/11-napojeni-coache.md) |
| US23 | Testovací databáze pro náhledy | #28 | `ARCHITECTURE.md` |
| US24 | Časovač výdrže, cviky podle partií | #27 | [12](features/12-casovac-vydrze-a-partie.md) |
| US25 | Dashboard na Domů | #30 | [13](features/13-dashboard.md) |
| US26 | Přehled tréninku na celou obrazovku | #31 | [14](features/14-prehled-treninku.md) |
| US27 | Plán před tréninkem a jeho úpravy | #32, #33 | [15](features/15-plan-pred-treninkem.md), [16](features/16-upravy-planu.md) |
| US28 | Statistiky: zvednuto podle partií | #34, #40 | [17](features/17-statistiky.md), [21](features/21-hodnoty-v-grafech-a-vaha.md) |
| US29 | Souhrn po tréninku + průměr 6 týdnů | #35 | [18](features/18-souhrn-po-treninku.md) |
| US30 | Gamifikace: XP, úrovně, série, odznaky, výzvy | #38 | [19](features/19-gamifikace.md) |
| US31 | Přidat cvik v plánu před tréninkem | #39 | [20](features/20-pridat-cvik-pred-treninkem.md) |
| US32 | Zápis tělesné váhy | #41 | [22](features/22-zapis-vahy.md) |
| US9 | Složení těla | #42 | [23](features/23-slozeni-tela.md) |
| US33 | Levely partií | #43 | [24](features/24-levely-partii.md) |
| US34 | Rychlost (Frankfurt, okamžité načítání) | #44 | [25](features/25-rychlost.md) |
| US10 | Obvod pasu u měření těla | #45 | [26](features/26-obvod-pasu.md) |
| US11 | Cíle s trenérem | #46 | [27](features/27-cile.md) |
| US41 | Hlasové hlášení v pauze | #50, #66 | [28](features/28-hlasove-hlaseni.md) |
| US65 | Zkrátit pauzu o 10 s | #66 | [02](features/02-rezim-treninku.md) |
| US61 | Cíle jako vlastní záložka, na Domů jen 3 nejbližší | #50 | [27](features/27-cile.md) |
| US44 | Úroveň síly vůči tělesné váze (Progres › Síla) | #53 | [29](features/29-uroven-sily.md) |
| US43 | Měsíční a roční rekapitulace (Historie › Rekapitulace) | #54 | [30](features/30-rekapitulace.md) |
| US42 + US48 | Mapa svalů s regenerací a výraznější levely partií (Profil › Partie) | #55 | [31](features/31-mapa-svalu.md) |
| US45 | Tréninková zátěž (session RPE × minuty, ACWR, graf, konektor `get_training_load`). Později TRIMP z tepu (s hodinkami) | #60 | [33](features/33-treninkova-zatez.md) |
| US46 | Skóre připravenosti z check-inu (zdroj z hodinek přibude po US37) | #59 | [32](features/32-pripravenost.md) |
