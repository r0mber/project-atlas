# Atlas Sync a Atlas Watch – implementační plán

Stav k 18. 12. 2026. Živá verze: [Claude Doc](https://claude.ai/artifact/S2wpbpjQ9XpxvDsgCvV7nY). Ruční kroky: [POSTUP.md](POSTUP.md), analýza: [ANALYZA.md](ANALYZA.md).

## Shrnutí

Navrhuju dvě nativní Android appky v repu Atlasu: **Atlas Sync** v telefonu (data ze Samsung Health do Atlasu) a později **Atlas Watch** na hodinkách (trénink na zápěstí). Atlas na Vercelu dostane jeden nový chráněný endpoint `/api/sync` a nové tabulky v Supabase. Webová appka i trenér přes MCP zůstávají, jak jsou, jen dostanou nová data.

Postup je po malých PR jako dosud. První hmatatelný výsledek je testovací APK, která ukáže, co tvoje hodinky opravdu dají, ještě než se cokoli ukládá.

Podklad: [analýza dat z Galaxy Watch 5 Pro](ANALYZA.md).

**Stav:** architekturu a rozhodnutí jsi 18. 12. odsouhlasil, fáze jsou přeskládané podle tvých priorit. Implementace začne až na tvůj pokyn. Otevřené otázky a tipy na další vývoj jsou níže.

## Architektura

```
Hodinky                    Telefon                       Vercel a Supabase
Galaxy Watch 5 Pro  ──BT──▶ Samsung Health
                                 │ Samsung Health Data SDK
                                 ▼
                            Atlas Sync (nová) ──HTTPS──▶ /api/sync (nový)
Atlas Watch (nová) ─────────── HTTPS + token ─────────▶      │
                                                             ▼
                                                        Supabase (Frankfurt)
                                                             │
                                                             ▼
                                                        Atlas web a trenér (MCP)
```

Hodinky dnes posílají vše do Samsung Health v telefonu a to zůstává. Nové jsou tři části: Atlas Sync na telefonu, endpoint `/api/sync` v Atlasu a později Atlas Watch, který posílá série a tep přímo na server a token dostane z Atlas Sync.

## Technická rozhodnutí ke schválení

Každé rozhodnutí má návrh a alternativu. Pokud s návrhem souhlasíš, nic neměň.

| # | Téma | Návrh | Alternativa |
| --- | --- | --- | --- |
| 1 | Kde bude kód | Složka `android/` v repu project-atlas, jeden Gradle projekt se třemi moduly: `phone` (Atlas Sync), `wear` (Atlas Watch), `shared` (společné modely a API klient) | Samostatné repo jen pro Android |
| 2 | Technologie | Kotlin + Jetpack Compose v telefonu, Compose for Wear OS na hodinkách. Telefon Android 10+, hodinky Wear OS 4+ | – |
| 3 | Samsung SDK soubor (1,78 MB) | Nesmí do veřejného repa. Uložím ho do privátního bucketu v Supabase Storage a GitHub Actions si ho při buildu stáhne přes dlouhodobě platný podepsaný odkaz uložený v GitHub Secrets | Soukromé repo jen pro Android |
| 4 | Build a instalace | GitHub Actions sestaví podepsané APK pro každé PR. Do telefonu stáhneš a otevřeš soubor. Na hodinky jednorázově přes bezdrátové ladění z PC | Android Studio na PC |
| 5 | Přihlášení appek k Atlasu | Endpoint `/api/sync` chráněný tokenem `ATLAS_SYNC_TOKEN`, stejně jako MCP pro trenéra. Token zadáš jednou v Atlas Sync, hodinky ho dostanou z telefonu. V appce přepínač Produkce / Test, aby šlo každé PR zkusit na testovací DB | Přihlášení e-mailem a heslem přes Supabase Auth |
| 6 | Synchronizace | Samsung „read changes“ (jen novinky od minula), automaticky každou hodinu, při otevření appky a tlačítkem. Záznamy se ukládají podle Samsung ID, takže opakované odeslání nic nezdvojí | Jen ručně tlačítkem |

Hodinky posílají data do Atlasu přímo přes internet (přes telefon nebo Wi-Fi). Telefon jim předá jen token a adresu serveru.

## Datový model

Postupně přibude pět tabulek a dva sloupce ve stávající `body_weights`. Všechny mají RLS a granty podle pravidel repa a migrace poběží v testovací i produkční DB.

| Tabulka | Co obsahuje | Fáze |
| --- | --- | --- |
| `sleep_sessions` | Samsung ID, začátek a konec, délka, skóre, minuty lehkého, hlubokého, REM a bdění, fáze v čase (JSON), SpO2 a teplota kůže, pokud jsou | 1 |
| `daily_health` | Jeden řádek na den: kroky, aktivní čas, aktivní a celkové kalorie, vzdálenost, patřa, Energy score. Ve fázi 3 přibude min., průměrný, max. a klidový tep | 1 |
| `body_weights` (rozšíření) | Nové sloupce `source` (ručně / hodinky) a Samsung ID. Hodnoty z hodinek plní stávající pole (svalovina, tuk, voda, BMI, BMR) | 1 |
| `sync_state` | Pro každý typ dat značka poslední synchronizace a čas | 1 |
| `workout_heart_rate` | Průběh tepu během tréninku v Atlasu, průměr, maximum a čas v zónách, navázané na trénink | 2 |
| `cardio_activities` | Samsung ID, typ (běh, kolo…), čas, délka, vzdálenost, kalorie, nastoupané a sestoupané metry, max. výška, tep, rychlost, kadence, trasa (JSON) | 4 |

Celý průběh tepu za den se neukládá, jen denní souhrn. Podrobný průběh jen u aktivit a tréninků, aby databáze nerostla zbytečně.

## Fáze a PR

Pořadí podle tvých priorit: nejdřív automatický přenos spánku, aktivity a složení těla, pak Atlas Watch s tepem pro trenéra, běh, kolo a GPS až úplně na konec. Další PR začne až po merge předchozího, jako dosud.

| PR | Fáze | Obsah | SQL |
| --- | --- | --- | --- |
| 1 | 0. Ověření | Kostra Android projektu, build APK v GitHub Actions, obrazovka „Co vidím v Samsung Health“: posledních 14 dní spánku, kroků, aktivity, složení těla a Energy score, která pole jsou vyplněná. Nic se neodesílá | Ne |
| 2 | 1. Spánek, aktivita, tělo | Spec, migrace, endpoint `/api/sync` (jen web) | Ano |
| 3 | 1. Spánek, aktivita, tělo | Atlas Sync automaticky odesílá spánek, denní aktivitu (kroky, aktivní čas, kalorie, vzdálenost, patřa), Energy score a složení těla. Nastavení tokenu, synchronizace každou hodinu, načtení historie | Ne |
| 4 | 1. Spánek, aktivita, tělo | Atlas zobrazí spánek a aktivitu (Profil, Statistiky, noc před tréninkem v souhrnu), trenér je uvidí přes MCP, aktualizace `instrukce.md` | Ne |
| 5 | 2. Atlas Watch | Appka na hodinky: živý tep, aktuální cvik a cíl série, odpočet pauzy s vibrací | Ne |
| 6 | 2. Atlas Watch | Tep během tréninku se uloží k tréninku: průběh, průměr, maximum, čas v zónách. Graf v souhrnu a historii, trenér ho dostane přes MCP k hodnocení | Ano |
| 7 | 2. Atlas Watch | Zapsání série z hodinek (opakování a kg otočnou lunetou, RPE), webová appka se sama obnoví. Dlaždice „Další trénink“ | Ne |
| 8 | 3. Tep mimo trénink | Denní tep, klidový tep z noci, SpO2, teplota kůže v noci, grafy a MCP | Ano |
| 9 | 4. Běh a kolo (poslední) | Aktivity včetně trasy a převýšení v Atlas Sync a API | Ano |
| 10 | 4. Běh a kolo (poslední) | Seznam a detail aktivity s mapou trasy, profilem převýšení a tepem, MCP pro trenéra | Ne |

U každého PR se SQL platí tvé pořadí: SQL v testovací DB, test na náhledu, SQL v produkci, merge. Spolu s fází 1 doporučuju zapnout zálohy produkční DB (PR 29), protože přibývají data, která nejdou znovu zadat ručně. Fáze 3 a 4 se dají kdykoli odložit, na fázích 0 až 2 nezávisí.

### Nadstavba po Galaxy Watch (schváleno 18. 12.)

Tyto funkce přijdou až po dokončení fází 0 až 2, protože staví na jejich datech. Podrobnosti jsou v kapitole Tipy níže.

| Pořadí | Funkce | Staví na |
| --- | --- | --- |
| 1 | Chytrá pauza podle tepu | Atlas Watch (PR 5) |
| 2 | Zátěž tréninku z tepu (TRIMP) a zotavení mezi sériemi | Uložený tep (PR 6) |
| 3 | Ranní připravenost: Energy score a spánek před tréninkem | Sync (PR 3) |
| 4 | Týdenní zdravotní report (naplánovaná úloha Claude, bez programování v Atlasu) | Fáze 1 a 2 |
| 5 | Ranní HRV měření (později) | Atlas Watch |
| 6 | Varování před nemocí (později) | Tep a teplota (fáze 3) |

## Tipy z návodů Samsungu

Samsung má kromě Data SDK i **Sensor SDK** pro vlastní appky na hodinkách: tep každou sekundu včetně intervalů mezi údery (IBI), SpO2, teplotu kůže, EKG a BIA na vyžádání. Na Watch 5 Pro funguje vše kromě EDA (stres) a MF-BIA, které jsou až od Watch 8. Pro jednoho uživatele jde opět přes vývojářský režim.

| Tip | Co by to dělalo | Zdroj dat | Náročnost |
| --- | --- | --- | --- |
| **Chytrá pauza** | Odpočet pauzy skončí, až tep klesne pod tvou hranici (např. 110), ne po pevném čase. Vibrace na hodinkách | Atlas Watch, živý tep | Malá, rozšíření PR 5 |
| **Zatížení tréninku z tepu** | Ke každému tréninku číslo zátěže (TRIMP) a zotavení mezi sériemi. Trenér vidí, jak náročný trénink opravdu byl | Uložený tep z PR 6 | Malá |
| **Ranní připravenost** | Energy score ze Samsungu + spánek se ukáže před tréninkem a trenér podle toho upraví intenzitu | Data SDK | Malá, součást PR 3 a 4 |
| **Ranní HRV měření** | Minuta klidu s hodinkami ráno, Atlas spočítá HRV (RMSSD) z intervalů mezi údery. Samsung HRV jinak nedává. Trend nejlépe ukazuje únavu a přeténování | Sensor SDK, IBI | Střední |
| **Varování před nemocí** | Když v noci stoupne teplota kůže a klidový tep nad tvůj průměr, Atlas upozorní a trenér dá lehký trénink | Data SDK (spánek + teplota) | Střední, po fázi 3 |
| **Spánek vs. výkon** | V Statistikách souvislost délky spánku s výkonem v tréninku (tonnáž, rekordy) | Spánek + tréninky | Malá |
| **Check-in na hodinkách** | „Jak se cítím“ a start tréninku přímo z hodinek | Atlas Watch | Malá |
| **Hrudní pás** | Přesnější tep při posilování než ze zápěstí, Atlas Watch by ho četl přes Bluetooth | BLE hrudní pás | Střední |

Mimo Atlas:

- **Týdenní zdravotní report:** naplánovaná úloha Claude každou neděli shrne spánek, aktivitu, váhu a tréninky z Atlasu a pošle ti ho.
- **Widget na plochu telefonu** z Atlas Sync: dnešní kroky, spánek, další trénink, série dnů.
- **Ztráta potu po běhu** (Sensor SDK, jen běh nad 2 km) jako tip na pitný režim, až se vrátíš k běhání.
- **Noční SpO2 a spánková apnoe:** Data SDK je umí číst, pokud je Samsung v ČR měří. Jen orientačně, ne diagnóza.

EKG a BIA ze Sensor SDK nedoporučuju: Samsung Health je už měří sám a složení těla dostaneme přes Data SDK.

### Z codelabů Samsungu

Z [codelabů Samsungu](https://developer.samsung.com/codelab) dávají pro tebe smysl hlavně laby Health a Watch Face Studio. Ostatní (Wallet, platby, Galaxy Z, hry, blockchain) se Atlasu netýkají.

| Codelab | Nápad pro tebe | Pro Atlas | Náročnost |
| --- | --- | --- | --- |
| [Transfer heart rate data from Galaxy Watch to a mobile device](https://developer.samsung.com/codelab/health/heart-rate-data-transfer.html) | Přesně vzor pro Atlas Watch: tep každou sekundu včetně intervalů mezi údery a jejich přenos do telefonu. Základ pro živý tep, chytrou pauzu i HRV | Ano, fáze 2 | – |
| [Access rich sleep data](https://developer.samsung.com/codelab/health/sleep-data.html) a [Steps from Samsung Health](https://developer.samsung.com/codelab/health/steps-data.html) | Vzor pro Atlas Sync (spánek s fázemi, SpO2 a teplotou, kroky po hodinách) | Ano, fáze 1 | – |
| Watch Face Studio (11 labů, např. komplikace na okraji, tag expressions, počasí) | **Vlastní ciferník Atlas** ve stylu appky: čas, tep, kroky a komplikace z Atlas Watch (další trénink, dny od posledního tréninku, série). Watch Face Studio je klikací nástroj na PC, bez programování | Ano, po fázi 2 | Malá až střední |
| [Measure skin temperature](https://developer.samsung.com/codelab/health/skin-temperature.html) | Ranní kontrola teploty jako součást varování před nemocí | Volitelně | Střední |
| [Measure blood oxygen and heart rate](https://developer.samsung.com/codelab/health/blood-oxygen-heart-rate.html) | Rychlý „check“ před tréninkem na hodinkách: klidový tep + SpO2 do check-inu | Volitelně | Malá |
| [Write exercise data to Samsung Health](https://developer.samsung.com/codelab/health/write-exercise-data.html) | Tréninky z Atlasu by se objevily i v Samsung Health (kalorie, čas). Zápis ale vyžaduje schválené partnerství u Samsungu, takže spíš ne | Spíš ne | – |
| [Samsung Health Research Stack](https://developer.samsung.com/codelab/health/research-system.html) | Mimo Atlas: open-source platforma na studie. Inšpirace pro osobní experimenty typu „kofein po 14:00 vs. hluboký spánek“. Na jednoho člověka je ale zbytečně velká, stačí data v Atlasu a analýza přes Claude | Ne | Velká |
| [Measure electrodermal activity](https://developer.samsung.com/codelab/health/electrodermal-activity.html) | Měření stresu, ale jen na Galaxy Watch 8 a novějších | Ne (Watch 5 Pro neumí) | – |
| SmartThings (Matter, Edge Driver) | Mimo Atlas: domácí automatizace, např. večerní ztlumení světel podle plánu spánku. S Atlasem nesouvisí | Ne | Střední |

Nejvíc doporučuju **vlastní ciferník Atlas**: máš ho na očích celý den a s Atlas Watch dává smysl jako jeden celek.

## Co bude potřeba od tebe

Všechno jsou jednorázové kroky a ke každému tě navedu, až na něj dojde řada.

| Kdy | Krok | Čas |
| --- | --- | --- |
| Před PR 1 | Přihlásit se Samsung účtem na developer.samsung.com, stáhnout Samsung Health Data SDK a nahrát ho do projektu | 5 min |
| Před PR 1 | Nahrát SDK do privátního bucketu v Supabase a vložit odkaz a podpisový klíč do GitHub Secrets | 10 min |
| Test PR 1 | V Samsung Health zapnout vývojářský režim pro čtení (10× ťuknout na verzi), nainstalovat APK, povolit oprávnění, poslat screenshot | 10 min |
| PR 2 | Přidat `ATLAS_SYNC_TOKEN` do Vercelu (Production i Preview) a secret klíč testovací DB do Preview, spustit SQL | 10 min |
| PR 5 | Na hodinkách zapnout vývojářské možnosti a bezdrátové ladění, na PC stáhnout Android platform-tools a jedním příkazem nainstalovat appku | 15 min |
| Každé PR | Otestovat podle kroků v popisu PR | – |

## Rizika a otevřené otázky

Hlavní riziko je závislost na vývojářském režimu Samsung Health, který Samsung označuje jen pro testování.

- **Vývojářský režim** může aktualizace Samsung Health vypnout nebo změnit. Záložka: žádost o partnerství u Samsungu, nebo přechod na Health Connect s menším rozsahem dat.
- **Aktualizace appky na hodinkách** budou vždy přes PC (bezdrátové ladění). Telefon se aktualizuje stažením APK.
- **Baterie hodinek:** živý tep během tréninku baterii čerpá víc. Zapíná se jen po dobu tréninku.
- **Citlivá data:** zdravotní data budou v Supabase (EU, Frankfurt) pod RLS. Repo je veřejné, takže žádné tokeny ani SDK do něj nepůjdou.
- **Velikost DB:** trasy a průběhy tepu zabírají místo. Bezplatný Supabase má 500 MB, jeden běh s trasou odhaduju na desítky kB.

Otázky pro tebe (u každé je můj návrh):

1. Složení těla z hodinek a ruční zápis ve stejný den: návrh je, že hodinky doplní jen prázdná pole a ruční hodnotu nikdy nepřepíšou.
2. Kolik historie načíst při prvním spuštění: návrh je 12 měsíců.
3. Tepové zóny pro trénink: návrh je spočítat je z věku a klidového tepu, trenér je může upravit.
4. Které tipy níže chceš přidat do plánu.

## Zdroje

- [Samsung Health Data SDK – proces tvorby appky](https://developer.samsung.com/health/data/process.html)
- [Samsung Health – vývojářský režim](https://developer.samsung.com/health/data/guide/developer-mode.html)
- [Codelab: kroky ze Samsung Health](https://developer.samsung.com/codelab/health/steps-data.html)
- [Codelab: spánek ze Samsung Health](https://developer.samsung.com/codelab/health/sleep-data.html)
- [Samsung: migrace exercise appky](https://developer.samsung.com/health/data/migration-guide/exercise-app-example.html)
- [Health Services: záznam cvičení (ExerciseClient)](https://developer.android.com/health-and-fitness/health-services/active-data)
- [Ladění Wear OS přes Wi-Fi](https://developer.android.com/training/wearables/get-started/debug-wifi)
- [Android Authority: instalace APK na Wear OS](https://www.androidauthority.com/wear-apk-install-app-3621609/)
- [Claude pro Android a Health Connect](https://support.claude.com/en/articles/11869629-use-claude-with-android-apps)

* [Samsung Health Sensor SDK – přehled](https://developer.samsung.com/health/sensor/overview.html)
* [Sensor SDK – specifikace dat a podporované hodinky](https://developer.samsung.com/health/sensor/guide/data-specifications.html)
* [Sensor SDK – FAQ (vývojářský režim, partnerství)](https://developer.samsung.com/health/sensor/faq.html)
* [Codelab: přenos tepu z hodinek do telefonu](https://developer.samsung.com/codelab/health/heart-rate-data-transfer.html)
* [Ukázka: Sweat Loss Monitor](https://developer.samsung.com/health/sensor/sample/sweat-loss-monitor/overview.html)
* [Data SDK – ActivitySummaryType](https://developer.samsung.com/health/data/api-reference/-shd/com.samsung.android.sdk.health.data.request/-data-type/-activity-summary-type/index.html)
* [Data SDK – EnergyScoreType](https://developer.samsung.com/health/data/api-reference/-shd/com.samsung.android.sdk.health.data.request/-data-type/-energy-score-type/index.html)
