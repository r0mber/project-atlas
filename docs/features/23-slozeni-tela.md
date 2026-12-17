# 23 – Složení těla z hodinek (US9)

## Proč
Roman chce vidět (a trenér taky), jestli nabírá svaly a ne tuk. Hodinky Samsung Galaxy Watch měří složení těla, appka ho zatím neuměla uložit.

## Co to dělá
- V Profilu se z „Dnešní váhy“ stalo **ranní měření**: povinná váha, datum (výchozí dnes, jde zapsat i zpětně, max rok), a rozbalovací **Složení těla z hodinek (volitelné)**: kosterní svaly (kg), tělesný tuk (% i kg), tělesná voda (kg), BMI, bazální metabolismus (kcal).
- Jedno měření za den. Další zápis ten den ho doplní nebo přepíše, prázdné volitelné pole nic nepřepíše (váha denně, složení třeba jednou týdně, i ten samý den zvlášť).
- U formuláře i u grafů je poznámka, že hodnoty z hodinek jsou orientační a důležitý je trend.
- Graf váhy (Profil i Progres → Statistiky) má klouzavý týdenní průměr a bere ranní měření i váhu z check-inu v jednom trendu (to už bylo od PR 41, teď je to v textu grafu výslovně).
- Nová karta **Složení těla (z hodinek)** na Profilu i ve Statistikách: poslední hodnoty všech šesti údajů, grafy kosterních svalů a % tuku se změnou za 4 týdny.
- Coach (MCP): nový nástroj `get_body_composition` (celá historie, změny za 4 a 12 týdnů, upozornění na orientační hodnoty), `atlas_overview` má `body_composition` s posledním měřením.

## Data
Migrace `supabase/migrations/20261226000000_body_composition.sql`: do `body_weights` volitelné sloupce `muscle_kg`, `fat_pct`, `fat_kg`, `water_kg`, `bmi`, `bmr_kcal` s kontrolou rozsahu. Granty pro `authenticated` i `service_role` zopakované.
Před spuštěním migrace appka funguje dál: váha se ukládá, složení těla ohlásí chybějící migraci.

## Hotovo když…
- Zapíšu jen váhu a uloží se; zapíšu váhu + svaly + tuk a ukáže se karta se složením a grafy od dvou měření.
- Coach přes `get_body_composition` vidí všechna měření.
