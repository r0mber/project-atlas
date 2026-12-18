# 26 – Obvod pasu (US10)

## Proč
Když roste váha, Roman chce vědět, jestli přibývají svaly, nebo tuk. Obvod pasu měřený metrem je k tomu jednoduchý a spolehlivější signál než bioimpedance z hodinek.

## Co to dělá
- V Profilu u ranního měření je v rozbalovací části **Obvod pasu a složení těla (volitelné)** nové pole **Obvod pasu (cm)**: číslo s 1 desetinným místem, 50–150 cm, s nápovědou „Ráno nalačno, ve výšce pupku, po výdechu, metr nestahovat.“
- Každá hodnota jde zapsat samostatně: pas bez váhy i bez složení těla. Váha už není povinná, musí být vyplněná aspoň jedna hodnota. Jeden zápis za den, další zápis ho doplní (prázdné pole nic nepřepíše).
- Nová karta **Obvod pasu** na Profilu i v Progres → Statistiky: poslední hodnota, změna za 4 a 12 týdnů (pod ní změna trendu váhy za stejnou dobu) a graf pasu spolu s týdenním průměrem váhy (pas vlevo v cm, váha čárkovaně vpravo v kg, osa podle data).
- Coach (MCP): `get_body_composition` vrací `waist_cm` u každého měření, v `summary` poslední pas (`waist_cm`, `waist_last_day`) a `change_4w.waist_cm` / `change_12w.waist_cm`. `atlas_overview` má poslední pas v `body_composition`.

## Data
Migrace `supabase/migrations/20261227000000_waist.sql`: do `body_weights` sloupec `waist_cm numeric(4,1)` s kontrolou 50–150, `kg` už není `not null`, nová kontrola `body_weights_has_value` (aspoň jedna hodnota). Granty pro `authenticated` i `service_role` zopakované.
Před spuštěním migrace appka funguje dál, jen zápis pasu (nebo zápis bez váhy) ohlásí chybějící migraci.

## Hotovo když…
- Zapíšu jen pas 86,5 a uloží se, váha se nezmění. Zapíšu váhu i pas a uloží se obojí.
- Karta Obvod pasu ukáže graf od dvou měření a změnu za 4 a 12 týdnů, jakmile jsou měření tak stará.
- Coach přes `get_body_composition` vidí `waist_cm` a změny pasu.
