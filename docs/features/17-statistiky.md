# 17 – Statistiky na Progresu

## Proč
Dashboard ukazuje rychlý přehled. Na Progresu chci vidět víc, hlavně **kolik kg / tun jsem zvedl na jednotlivých partiích** napříč různými obdobími.

## Co to dělá
- `/progres` má dvě záložky: **Cviky** (seznam cviků jako dřív) a **Statistiky** (`?tab=statistiky`).
- Období: 7 dní (po dnech), 4 týdny a 3 měsíce (po týdnech), Rok a Vše (po měsících). Parametr `obdobi` (`7d`, `4t`, `3m`, `12m`, `vse`), výchozí 4 týdny.
- **Zvednuto celkem** (tuny) + tréninky, pracovní série, opakování; změna v % proti stejně dlouhému předchozímu období (u „Vše“ není).
- **Zvednuto za den/týden/měsíc**: sloupcový graf. Po klepnutí na partii (`partie=<skupina>`) ukazuje jen tu partii.
- **Zvednuto podle partií**: seřazené pruhy, tuny, podíl na celku, počet sérií a změna proti předchozímu období.
- Na stejnou záložku se přesunuly karty „Pracovní série za týden podle partií“ a „Tělesná váha“.
- Karta „Série podle partií“ na dashboardu má odkaz „Statistiky“.

## Pravidla výpočtu
- Zvednuto = kg × opakování u pracovních sérií (vše kromě rozcviček). Vynechané série, cviky s vlastní vahou, výdrže a kardio se nepočítají.
- Partie podle číselníku cviků (`muscle_group`); cviky mimo číselník jsou „Nezařazené“.
- Dny podle pražského času. Čistá logika v `src/lib/progress/volume.ts`.
- Bez migrace.
