# Číselník cviků Atlasu

Stav k 2026-12-16, 81 cviků. Tenhle soubor vytváří appka Atlas (Nastavení → Číselník cviků → Pro trenéra).

V plánu každý cvik odkazuje na číselník přes `exercise_id` = kód z prvního sloupce. Do `name` piš název z tabulky.
Appka podle `exercise_id` páruje historii a progres, takže kód musí přesně sedět.
Cvik, který v číselníku není, navrhni v plánu v `new_exercises` (viz atlas-format.md). Appka ho při importu přidá.

## Hrudník

| exercise_id | Název | Typ | Vybavení |
|---|---|---|---|
| `bench-press` | Bench press | strength | Velká činka |
| `bench-press-sikma` | Bench press na šikmé lavici | strength | Velká činka |
| `dipy` | Dipy na bradlech | strength | Vlastní váha |
| `kliky` | Kliky | strength | Vlastní váha |
| `krizeni-kladek` | Křížení kladek | strength | Kladka |
| `peck-deck` | Peck deck | strength | Stroj |
| `rozpazky-jednorucky` | Rozpažky s jednoručkami | strength | Jednoručky |
| `tlak-hrudnik-stroj` | Tlak na hrudník na stroji | strength | Stroj |
| `tlak-jednorucek-lavice` | Tlak s jednoručkami na rovné lavici | strength | Jednoručky |
| `tlak-jednorucek-sikma` | Tlak s jednoručkami na šikmé lavici | strength | Jednoručky |

## Záda

| exercise_id | Název | Typ | Vybavení |
|---|---|---|---|
| `australske-shyby` | Australské shyby | strength | Vlastní váha |
| `face-pull` | Face pull | strength | Kladka |
| `hyperextenze` | Hyperextenze | strength | Vlastní váha |
| `mrtvy-tah` | Mrtvý tah | strength | Velká činka |
| `pritahy-jednorucky` | Přítahy jednoručky v předklonu | strength | Jednoručky |
| `pritahy-stroj` | Přítahy na stroji | strength | Stroj |
| `pritahy-spodni-kladky` | Přítahy spodní kladky vsedě | strength | Kladka |
| `pritahy-t-osy` | Přítahy T-osy | strength | Velká činka |
| `pritahy-velke-cinky` | Přítahy velké činky v předklonu | strength | Velká činka |
| `rumunsky-mrtvy-tah` | Rumunský mrtvý tah | strength | Velká činka |
| `shyby` | Shyby | strength | Vlastní váha |
| `shyby-podhmatem` | Shyby podhmatem | strength | Vlastní váha |
| `shyby-s-gumou` | Shyby s gumou | strength | Guma |
| `stahovani-horni-kladky` | Stahování horní kladky | strength | Kladka |

## Ramena

| exercise_id | Název | Typ | Vybavení |
|---|---|---|---|
| `arnold-press` | Arnold press | strength | Jednoručky |
| `krceni-ramen` | Krčení ramen s jednoručkami | strength | Jednoručky |
| `predpazovani` | Předpažování s jednoručkami | strength | Jednoručky |
| `tlak-jednorucek-nad-hlavu-sede` | Tlak jednoruček nad hlavu vsedě | strength | Jednoručky |
| `tlak-nad-hlavu-stroj` | Tlak nad hlavu na stroji | strength | Stroj |
| `tlak-nad-hlavu-stoj` | Tlak velké činky nad hlavu vestoje | strength | Velká činka |
| `upazovani-kladka` | Upažování na kladce | strength | Kladka |
| `upazovani-jednorucky` | Upažování s jednoručkami | strength | Jednoručky |
| `zadni-ramena-stroj` | Zadní ramena na stroji | strength | Stroj |

## Paže

| exercise_id | Název | Typ | Vybavení |
|---|---|---|---|
| `bench-press-uzky` | Bench press úzkým úchopem | strength | Velká činka |
| `bicepsovy-zdvih-kladka` | Bicepsový zdvih na kladce | strength | Kladka |
| `scottova-lavice` | Bicepsový zdvih na Scottově lavici | strength | Velká činka |
| `bicepsovy-zdvih-jednorucky` | Bicepsový zdvih s jednoručkami | strength | Jednoručky |
| `bicepsovy-zdvih-velka` | Bicepsový zdvih s velkou činkou | strength | Velká činka |
| `dipy-lavicka` | Dipy na lavičce | strength | Vlastní váha |
| `francouzsky-tlak` | Francouzský tlak | strength | Velká činka |
| `kladivovy-zdvih` | Kladivový zdvih | strength | Jednoručky |
| `triceps-kladka` | Tricepsové stahování kladky | strength | Kladka |
| `triceps-nad-hlavu-kladka` | Tricepsový tlak nad hlavu na kladce | strength | Kladka |

## Nohy

| exercise_id | Název | Typ | Vybavení |
|---|---|---|---|
| `abdukce-stroj` | Abdukce na stroji | strength | Stroj |
| `addukce-stroj` | Addukce na stroji | strength | Stroj |
| `bulharsky-drep` | Bulharský dřep | strength | Jednoručky |
| `celni-drep` | Čelní dřep | strength | Velká činka |
| `drep-velka-cinka` | Dřep s velkou činkou | strength | Velká činka |
| `goblet-drep` | Goblet dřep | strength | Kettlebell |
| `hack-drep` | Hack dřep | strength | Stroj |
| `leg-press` | Leg press | strength | Stroj |
| `predkopavani` | Předkopávání na stroji | strength | Stroj |
| `vypady-jednorucky` | Výpady s jednoručkami | strength | Jednoručky |
| `vypony-stoj` | Výpony ve stoje | strength | Stroj |
| `vypony-sed` | Výpony vsedě | strength | Stroj |
| `vystupy-na-bednu` | Výstupy na bednu | strength | Jednoručky |
| `zakopavani` | Zakopávání na stroji | strength | Stroj |

## Hýždě

| exercise_id | Název | Typ | Vybavení |
|---|---|---|---|
| `glute-bridge` | Glute bridge | strength | Vlastní váha |
| `hip-thrust` | Hip thrust | strength | Velká činka |
| `kettlebell-swing` | Swing s kettlebellem | strength | Kettlebell |
| `zanozovani-kladka` | Zanožování na kladce | strength | Kladka |

## Střed těla

| exercise_id | Název | Typ | Vybavení |
|---|---|---|---|
| `bird-dog` | Bird dog | strength | Vlastní váha |
| `bocni-plank` | Boční plank | strength | Vlastní váha |
| `dead-bug` | Dead bug | strength | Vlastní váha |
| `kolecko` | Kolečko na břicho | strength | Jiné |
| `pallof-press` | Pallof press | strength | Kladka |
| `plank` | Plank | strength | Vlastní váha |
| `ruske-twisty` | Ruské twisty | strength | Vlastní váha |
| `zkracovacky` | Zkracovačky | strength | Vlastní váha |
| `zkracovacky-kladka` | Zkracovačky na kladce | strength | Kladka |
| `zvedani-nohou-vis` | Zvedání nohou ve visu | strength | Vlastní váha |

## Celé tělo

| exercise_id | Název | Typ | Vybavení |
|---|---|---|---|
| `farmarska-chuze` | Farmářská chůze | strength | Jednoručky |

## Kardio

| exercise_id | Název | Typ | Vybavení |
|---|---|---|---|
| `air-bike` | Air bike | cardio | Kardio stroj |
| `beh-venku` | Běh venku | cardio | Jiné |
| `bezecky-pas-beh` | Běžecký pás – běh | cardio | Kardio stroj |
| `bezecky-pas-kopec` | Běžecký pás – chůze do kopce | cardio | Kardio stroj |
| `elipticky-trenazer` | Eliptický trenažér | cardio | Kardio stroj |
| `rotoped` | Rotoped | cardio | Kardio stroj |
| `schody` | Schodišťový trenažér | cardio | Kardio stroj |
| `svihadlo` | Švihadlo | cardio | Jiné |
| `veslo` | Veslo | cardio | Kardio stroj |

Typ: `strength` = silový cvik (série), `cardio` = kardio (minuty). Typ v plánu musí odpovídat typu v číselníku.

Partie (`muscle_group`): `chest` Hrudník, `back` Záda, `shoulders` Ramena, `arms` Paže, `legs` Nohy, `glutes` Hýždě, `core` Střed těla, `full_body` Celé tělo, `cardio` Kardio.

Vybavení (`equipment`): `barbell` Velká činka, `dumbbell` Jednoručky, `kettlebell` Kettlebell, `machine` Stroj, `cable` Kladka, `bodyweight` Vlastní váha, `band` Guma, `cardio_machine` Kardio stroj, `other` Jiné.
