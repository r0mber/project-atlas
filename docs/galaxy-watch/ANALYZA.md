# Atlas – analýza dat z Galaxy Watch 5 Pro

Stav k 18. 12. 2026. Živá verze: [Claude Doc](https://claude.ai/artifact/EjHeLGC8K6AW5797CFUY1a). Navazující plán: [PLAN.md](PLAN.md).

## Doporučení

Všechno, co chceš (spánek, složení těla, kroky, běh a kolo včetně nastoupaných metrů a trasy, tep), jde dostat automaticky, ale jen přes malou Android appku **Atlas Sync** na telefonu, která čte data ze Samsung Health přes **Samsung Health Data SDK**. Hodinky samy nic instalovat nepotřebují: Galaxy Watch 5 Pro data posílají do Samsung Health v telefonu a odtamtud je Atlas Sync přečte a pošle do Supabase.

- Samsung neposkytuje žádné cloudové API. Data existují jen v telefonu, takže PWA (Atlas v prohlížeči) je sama nepřečte.
- Health Connect (Googlu) je oficiálnější cesta, ale ze Samsungu do něj **nejdou** nastoupané metry, trasa běhu, kosterní svalovina ani voda v těle. Pro tvoje cíle nestačí.
- Samsung Health Data SDK dá přesně ta pole, která už Atlas ve složení těla má (svalovina kg, tuk % a kg, voda, BMI, BMR), plus výškové metry a GPS trasu u aktivit.
- Pro jednoho uživatele stačí v Samsung Health zapnout **vývojářský režim pro čtení dat**, bez schvalování u Samsungu.

Tvoje verze (Samsung Health 7.1.4, Wear OS 6, One UI 8 Watch) splňují požadavky SDK (Samsung Health 6.30.2+, Android 10+).

## Cesty k datům

Z pěti možných cest dává smysl jen Samsung Health Data SDK, ruční export se hodí jednorázově na historii.

| Cesta | Jak funguje | Automaticky | Verdikt |
| --- | --- | --- | --- |
| [Samsung Health Data SDK](https://developer.samsung.com/health/data/overview.html) | Android knihovna, čte přímo ze Samsung Health v telefonu (v1.1.0, březen 2026) | Ano, přes vlastní appku | **Hlavní cesta** |
| [Health Connect](https://developer.samsung.com/health/blog/en/accessing-samsung-health-data-through-health-connect) | Samsung Health kopíruje část dat do úložiště Androidu, jiné appky je čtou | Ano, přes vlastní appku | Chybí výška, trasa, svalovina, voda |
| [Ruční export ze Samsung Health](https://www.samsung.com/us/support/answer/ANS10001379) | Nastavení → Stáhnout osobní data, ZIP s CSV/JSON | Ne, vždy ručně | Jednorázový import historie |
| [Google Health API](https://developers.google.com/health/data-types/workouts) | Cloudové REST API pro Fitbit a Pixel Watch | – | Samsung nepokrývá |
| Placené agregátory (Sahha, Terra a podobné) | Jejich SDK v telefonu posílá data k nim do cloudu | Ano | Zbytečný prostředník a cena, data u třetí strany |

PWA v prohlížeči nemá přístup ani k Samsung Health, ani k Health Connect. Proto je potřeba malá nativní appka.

### Varianta: appka Claude na telefonu

Appka Claude pro Android umí číst Health Connect, ale jen v běžném chatu v telefonu a jen to, co do Health Connect pošle Samsung Health. Atlas ani tyto projekty k těm datům přístup nemají.

- [Funkce Health](https://support.claude.com/en/articles/11869629-use-claude-with-android-apps) je v betatěstu pro Pro, Max a Ultra, oficiálně jen v USA, Android 14+. Data jen čte, nic nezapisuje.
- Platí stejné mezery jako u Health Connect: chybí nastoupané metry, trasa, kosterní svalovina a voda.
- Pro Atlas to není automatická synchronizace. Teoreticky by chat v telefonu mohl data přečíst a zapsat do Atlasu přes Atlas konektor (potřeboval by nový zapisovací nástroj), ale vždy jen ručně na pokyn.
- Hned užitečné je to jako **rychlá kontrola zdarma**: v chatu v telefonu se zeptat, jaká data a za jak dlouho zpět v Health Connect jsou. Ukáže to, co Samsung skutečně synchronizuje.

## Co která cesta dá

Samsung Health Data SDK pokryje všech pět oblastí, Health Connect jen část.

| Oblast | Samsung Health Data SDK | Health Connect (ze Samsungu) |
| --- | --- | --- |
| Spánek | Začátek a konec, fáze (lehký, hluboký, REM, bdění), skóre spánku, SpO2 a teplota kůže během spánku, spánková apnoe | Spánek a jeho fáze |
| Složení těla | Váha, tuk % i kg, kosterní svalovina % i kg, svalová hmota, beztuková hmota, voda v těle (l), BMI, BMR | Jen váha, tuk %, BMR, výška |
| Kroky | Denní a hodinové součty, patře | Kroky |
| Běh a kolo | Typ, čas, vzdálenost, kalorie, **nastoupané a sestoupané metry**, max. nadm. výška, GPS trasa, průběh tepu a rychlosti v čase, max. tep, kadence, výkon | Typ, čas, vzdálenost, kalorie, tep, rychlost, výkon, VO2max. **Bez trasy a výšky** |
| Tep | Průběžné měření i tep během aktivit, min. a max. | Průběžné měření i tep během aktivit |
| Navíc | SpO2, teplota kůže, Energy score, nepravidelný rytmus | SpO2 |

Tep z hodinek se do telefonu synchronizuje se zpožděním (šetření baterie), takže data z noci jsou v Atlasu až ráno po synchronizaci. HRV (variabilita tepu) nedává ani jedna cesta jako hotovou hodnotu. Spočítat by šla jen z appky přímo na hodinkách (Samsung Health Sensor SDK), což do prvních fází nedoporučuju. Pole u běhu a kola vychází z dokumentace SDK. Co hodinky 5 Pro opravdu vyplní (např. výkon u kola bez snímače), ověří až první test na tvých datech.

## Jak by to fungovalo

Data potečou jednou cestou a Atlas ani trenér nic nového nastavovat nemusí.

1. Galaxy Watch 5 Pro měří jako dnes a synchronizuje se do Samsung Health v telefonu.
2. Atlas Sync (malá Android appka v Kotlinu) jednou za hodinu a při otevření načte nové záznamy ze Samsung Health Data SDK.
3. Pošle je na nový endpoint v Atlasu (Next.js na Vercelu) chráněný tajným klíčem, stejně jako MCP pro trenéra.
4. Atlas je uloží do Supabase do nových tabulek (spánek, kroky, aktivity, tep) a složení těla rovnou do stávající `body_weights`.
5. Atlas je zobrazí v Profilu a Statistikách, trenér je uvidí přes MCP (např. spánek noc před tréninkem).

APK se dá sestavit v GitHub Actions přímo z repa, takže nepotřebuješ Android Studio. Do telefonu ho jen nainstaluješ (mimo Google Play).

## Rizika a otevřené otázky

Největší riziko je, že vývojářský režim je podle Samsungu určený k testování, ne k běžnému používání.

- **Vývojářský režim:** pro jednoho uživatele funguje, ale Samsung ho může v nové verzi Samsung Health změnit. Záložní plán je žádost o partnerství (registrace balíčku a podpisu appky) nebo přechod na Health Connect s menším rozsahem dat.
- **Běh na pozadí:** u Health Connect je pro čtení na pozadí zvláštní oprávnění. U Samsung SDK to dokumentace jasně neříká, ověří to první test. Fallback je synchronizace při otevření appky.
- **Historie:** SDK by mělo číst i starší data. Health Connect bez zvláštního oprávnění jen 30 dní zpět. Pro starou historii lze jednorázově použít ruční export.
- **Přesnost:** hodnoty z hodinek (složení těla, spánek) jsou orientační, smysl má trend. Samsung je označuje jako wellness, ne zdravotnická data.
- **Otevřené:** jaký máš telefon (Samsung, nebo jiný Android)? Na funkci to vliv nemá, jen kvůli instalaci APK.

## Navržené fáze

Začít krátkým testem, který ověří, co tvoje hodinky opravdu dají, a teprve pak stavět tabulky a obrazovky.

| Fáze | Obsah | Co bude potřeba od tebe |
| --- | --- | --- |
| 0. Test | Atlas Sync jen načte posledních 14 dní a ukáže souhrn (kolik nocí, měření, aktivit a která pole jsou vyplněná). Nic se zatím neukládá. | Asi 10 minut: zapnout vývojářský režim v Samsung Health, nainstalovat APK, povolit oprávnění, poslat screenshot |
| 1. Spánek, složení těla, kroky | Ukládání do Supabase (nové SQL migrace), grafy v Profilu a Statistikách, spánek noc před tréninkem pro trenéra | Spustit SQL v test a prod DB, otestovat na náhledu |
| 2. Běh a kolo | Aktivity se vzdáleností, tempem, převýšením, tepem a mapou trasy, včetně pro trenéra | Spustit SQL, otestovat |
| 3. Tep a další | Klidový tep a trend, SpO2, případně widget na plochu z Atlas Sync | Otestovat |

Jednorázový import starší historie z ručního exportu je volitelný doplněk k fázi 1. Zálohy produkční DB (odložené PR 29) dává smysl zapnout spolu s fází 1, protože přibývají data, která nejdou znovu zadat ručně.

## Zdroje

- [Samsung Health Data SDK – přehled](https://developer.samsung.com/health/data/overview.html)
- [Samsung Health Data SDK – datové typy](https://developer.samsung.com/health/data/guide/features/data-types.html)
- [Samsung Health Data SDK – FAQ (partnerství, vývojářský režim)](https://developer.samsung.com/health/data/faq.html)
- [Samsung Health Data SDK – release notes](https://developer.samsung.com/health/data/release-note.html)
- [ExerciseSession – pole aktivity](https://developer.samsung.com/health/data/api-reference/-shd/com.samsung.android.sdk.health.data.data.entries/-exercise-session/index.html)
- [BodyCompositionType – pole složení těla](https://developer.samsung.com/health/data/api-reference/-shd/com.samsung.android.sdk.health.data.request/-data-type/-body-composition-type/index.html)
- [Samsung: Accessing Samsung Health Data through Health Connect](https://developer.samsung.com/health/blog/en/accessing-samsung-health-data-through-health-connect)
- [Samsung: Body composition via Health Connect](https://developer.samsung.com/health/blog/reading-body-composition-data-with-galaxy-watch-via-health-connect-api)
- [Health Connect – čtení dat (30 dní, pozadí)](https://developer.android.com/guide/health-and-fitness/health-connect/develop/read-data)
- [Samsung: Stažení osobních dat](https://www.samsung.com/us/support/answer/ANS10001379)
- [Průvodce exportem Samsung Health (třetí strana)](https://takeoutday.org/guides/how-to-export-samsung-health-data)
- [Nirmitee: Samsung Health API Integration Guide 2026](https://nirmitee.io/blog/samsung-health-api-integration-guide/)
- [PulseStamp: čtení GPS tras ze Samsung Health](https://github.com/Akshaykumarsaha25/PulseStamp/pull/2)
- [Google Health API – workouts](https://developers.google.com/health/data-types/workouts)
