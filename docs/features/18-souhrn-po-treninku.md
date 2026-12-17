# 18 Souhrn po tréninku

Varianta A („vysvědčení“) z mockupu https://claude.ai/artifact/5c29dfD7rFWwSRbHFHZHMp, kterou Roman vybral 2026-12-17, plus přepínání mezi srovnáním s minule a s průměrem za 6 týdnů.

## Co má dělat
Nahoře na souhrnu tréninku (`/historie/[id]`, kam se dostaneš po dokončení) místo dosavadních dlaždic:
- Přepínač **Minule | Ø 6 týdnů**: klepnutím nebo přejetím prstem doleva/doprava po přehledu. Pod ním, s čím se srovnává.
- Čtyři dlaždice: délka, zvednuto (kg × opakování), série podle plánu (hotové/plánované, kolik vynechaných), rekordy (počet sérií a u kterých cviků).
- Karta „Proti minule“ / „Proti průměru 6 týdnů“: u každého silového cviku nejlepší série dnes a srovnání. U cviků s vahou rozdíl v kg a v %, při stejné váze rozdíl v opakováních. U cviků s vlastní vahou rozdíl v opakováních, u výdrží v sekundách, vždy i v %. Cvik dělaný poprvé = „nový“.
- Malé dlaždice: RPE celého tréninku, průměrná pauza mezi sériemi, počet pracovních sérií.
- Pod tím beze změny: hodnocení trenéra, export, cviky, check-in.

## Karta Minule v tréninku
U silových cviků, které byly za posledních 6 týdnů, má rozbalená karta Minule přepínač **Minule | Průměr 6 týdnů**. Jen klepnutím: přejetí prstem v režimu tréninku přepíná cviky. Průměr se počítá série po sérii (1. série s 1. sérií…), bez rozcviček; série se ukáže, když ji měla aspoň polovina tréninků. Pruhy, rozdíly i objem pak ukazují průměr místo minula; u objemu a ve sbaleném řádku je i rozdíl v %.

## Co se s čím srovnává
- **Minule** u dlaždic (délka, zvednuto, RPE, pracovní série) = poslední dokončený trénink se stejným názvem (velikost písmen nevadí). U cviků = poslední trénink, kde byl ten cvik (stejně jako karta Minule v tréninku).
- **Ø 6 týdnů** = průměr ze stejně pojmenovaných tréninků za 42 dní před tímto; u cviků průměr nejlepší série z tréninků s tím cvikem za 42 dní.
- Nejlepší série: nejvyšší váha (při shodě víc opakování), bez rozcviček. Stejně jako na Progresu.
- Fialová šipka = lepší, oranžová = horší. Délka, RPE a počet sérií nejsou ani lepší, ani horší, jsou šedě.
- Kardio cviky v kartě zatím nejsou.

## Data
Bez migrace. Výpočet v `src/lib/workout/summary.ts` a `averageByKey()` v `src/lib/workout/last-time.ts` (čisté funkce), data z `getProgressSets()` a nové `getPastSessions()`.

## Hotovo když…
- Po dokončení tréninku vidím dlaždice a srovnání u cviků s minule i s průměrem a přepínám je klepnutím i přejetím.
