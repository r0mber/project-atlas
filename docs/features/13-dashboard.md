# 13 Úvodní dashboard

Varianta A z mockupu (https://claude.ai/artifact/8DhsCm8SJWfLQuhDHCyTgo), kterou Roman vybral 2026-12-17. Série podle partií jsou za posledních 30 dní, ne za týden.

## Co má dělat
Domovská stránka (`/`) shora dolů:
- Datum a logo Atlas, tlačítko Import.
- Karta „Další na řadě“: název, počet cviků a sérií, kdy byl minulý trénink, poznámka trenéra, první 4 cviky jako štítky (+N další), velké „Začít trénink“ a odkaz na zbytek fronty. Když trénink běží, karta „Trénink běží“ jako dřív.
- Čtyři dlaždice: tréninky tento týden (a minulý), pracovní série tento týden (rozdíl proti minulému), zvednuto tento týden (kg × opakování) a rekordy tento měsíc (poslední z nich).
- Série podle partií za posledních 30 dní (pruhy, nejvíc nahoře).
- Progres: nejčastěji cvičený cvik s váhou, odhad 1RM, změna za 4 týdny a malý graf. Klepnutí otevře detail cviku.
- Poslední trénink (kdy, délka, počet sérií) s odkazem na souhrn.
- Fronta dalších tréninků.

Týden začíná pondělím, dny podle Prahy. Rekord = trénink, ve kterém cvik překonal dosavadní nejlepší hodnotu (stejně jako na Progresu).

## Data
Bez migrace. Výpočty v `src/lib/progress/dashboard.ts` z `getProgressSets()` a dokončených tréninků.

## Hotovo když…
- Po dokončeném tréninku se dlaždice a partie na úvodní stránce změní.
