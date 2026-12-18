# 32 US46 Skóre připravenosti

## Proč
Roman chce vidět „jak jsem dnes připravený“ a chce, aby to viděl i trenér. Zatím bez hodinek, z check-inu před tréninkem. Ranní připravenost z hodinek (Samsung Energy score), původně část US40, je sloučená sem: až budou hodinky (US37), přibudou jako druhý zdroj stejného skóre.

## Pravidla (dohodnuto s Romanem 2026-12-18)
- Skóre 0–100 má vždy **zdroj**: dnes `checkin`, později `watch`.
- Zdroje se **nikdy nemíchají**. Skóre se porovnává jen s mým průměrem **ze stejného zdroje** (posledních 10 měření, nejméně 3), takže rozdíl stupnic pocitu a měření se neprojeví. Text: „o 15 pod tvým obvyklým“, „jako obvykle“ (rozdíl pod 5).
- Je to informace pro mě a trenéra. Appka nedává žádné rady k tréninku, rozhoduje trenér.

## Výpočet z check-inu
`(spánek−1)/4 × 35 % + (energie−1)/4 × 40 % + (5−svalovka)/4 × 25 %`, zaokrouhleno na celé číslo. Vše na 3 = 50, nejlepší 5/5/1 = 100. Bolest (`pain`) ani poznámka skóre nemění, trenér je vidí zvlášť.

## Obrazovky
- **Před tréninkem › Jak se cítíš?**: pod škálami karta „Připravenost“ s číslem, zdrojem, lištou (značka = můj průměr) a srovnáním s obvyklým. Mění se hned při ťukání. Dokud nejsou 3 check-iny, ukazuje „průměr ukážu po 3 check-inech (zatím N)“. Vysvětlivka pod „i“.
- **Souhrn tréninku › Check-in a poznámky**: stejná karta pro daný trénink (průměr z tréninků před ním).

## Pro trenéra
- Protokol: nové pole `readiness` `{ score, source, baseline, diff_vs_baseline }` (i v textovém exportu).
- MCP `atlas_overview`: `readiness` s posledním skóre, průměrem pro každý zdroj a posledními 10 měřeními.
- `atlas-format.md` a `instrukce.md` popisují pole a pravidlo „nemíchat zdroje“.

## Jak se připojí hodinky
`src/lib/readiness.ts` má typ zdroje `"checkin" | "watch"` a všechny funkce (průměr, srovnání) pracují po zdrojích. `getReadinessReadings()` v `src/lib/data/readiness.ts` pak jen přidá měření z hodinek (tabulka ze synchronizace Atlas Sync) se zdrojem `watch`.

## Data
Bez migrace. Počítá se z `workout_sessions.checkin` (dokončené tréninky).

## Hotovo když…
- Na check-inu se skóre mění podle ťuknutí a ukazuje zdroj a srovnání s průměrem.
- Souhrn tréninku a export protokolu obsahují připravenost.
- Trenér ji vidí v `atlas_overview` i v protokolu.
