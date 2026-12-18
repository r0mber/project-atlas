# 27 – Cíle (US11)

## Proč
Roman chce mít cíle domluvené s trenérem přímo v appce a vidět, jak daleko od nich je. Trenér je má vidět taky a po Romanově souhlasu je zapisovat. Cíle **nejsou součástí gamifikace** (žádné XP) a plán nemění.

## Co to dělá
- Cíl má `code`, `title`, typ, cílovou hodnotu (`target`), volitelný termín `due` (YYYY-MM-DD), stav `active` / `achieved` / `dropped`, datum splnění `achieved_at` a volitelnou poznámku. Nic se nemaže, vyřazení = `dropped`.
- Typy (výpočet z dat appky, `src/lib/goals/evaluate.ts`):
  | typ | target | aktuální hodnota | splněno, když… |
  |---|---|---|---|
  | `e1rm` | `kg` | nejlepší odhad 1RM (Epley, 1–12 op.) za 12 týdnů | trénink od založení cíle má e1RM ≥ kg |
  | `sets_reps_weight` | `sets`, `reps`, `kg`, `rpe_max?` | nejtěžší váha, se kterou bylo v jednom tréninku `sets` sérií po aspoň `reps` op. (za 12 týdnů) | v jednom tréninku aspoň `sets` sérií s ≥ `reps` op. a ≥ `kg`; s `rpe_max` se počítají jen série se zapsaným RPE ≤ limit |
  | `reps` | `reps`, `kg?` | nejvíc opakování v jedné sérii (s váhou ≥ kg) za 12 týdnů | jedna série ≥ `reps` |
  | `body_weight` | `kg`, `direction` up/down | vyhlazený trend váhy (stejný jako graf) | trend od založení dosáhne hodnoty |
  | `waist_cm` | `max_cm` | vyhlazený trend pasu (`body_weights.waist_cm`, viz 26-obvod-pasu.md) | když byl trend při založení nad limitem: jakmile klesne pod; jinak k termínu, pokud trend limit nepřekročil |
  | `workouts_count` | `count`, `since` | odcvičené tréninky od `since` (do `due`) | počet ≥ `count` |
  | `manual` | `{}` | – | sportovec označí ručně |
- Výkony se do splnění počítají **od dne založení cíle**. Aktivní cíl, který data ukážou jako splněný, appka při načtení sama přepne na `achieved` s datem splnění.
- U cílů `e1rm`, `sets_reps_weight` a `reps` je `exercise_id` (kód z číselníku, jen silový cvik) povinné.

## Obrazovky
- **Domů:** sekce „Nejbližší cíle“ jen se 3 aktivními cíli (nejbližší termín první), jeden řádek na cíl: název, % a dny do termínu, tenký progress bar. Odkaz „Všechny (N)“ vede do Cílů. Bez cílů jen nenápadný odkaz „Cíle: přidej cíl“. (US61: dřív se tu ukazovaly všechny cíle a zabíraly většinu stránky.)
- **Spodní menu:** vlastní záložka **Cíle** (ikona terče) mezi Progres a Profil; na desktopu i v bočním menu.
- **Cíle** (`/cile`): aktivní, splněné a vyřazené; u každého Upravit, Splněno, Vyřadit / Znovu aktivní.
- **Nový cíl** (`/cile/novy`): typ → cvik z číselníku (hledání + filtr podle partie) → cílová hodnota, termín, název (navržený podle hodnot), poznámka. `?cvik=<kód>` předvyplní cvik (tlačítko „Přidat cíl“ v detailu cviku), `?kod=<kód cíle>` upravuje.
- **Detail cviku** (`/progres/cvik?cvik=`): sekce „Cíle“ s tlačítkem „Přidat cíl“; v grafu přerušovaná čára cílové hodnoty s termínem (e1RM u `e1rm`, Max kg u `sets_reps_weight`, Max opakování u `reps` bez váhy). Detail se otevře i pro cvik z číselníku, který ještě nebyl odcvičený.
- **Trénink:** u cviku s aktivním cílem nenápadný štítek „Cíl: 5×3×85 kg do 31. 3.“ (jen informace).

## Konektor (MCP)
- `get_goals` (filtr `status`): cíle + `current`, `progress` 0–1, `days_to_due`, `achieved_at`.
- `upsert_goals`: přidá/upraví podle `code`, nic nemaže, bez `status` zůstává uložený stav. Trenér zapisuje jen po souhlasu sportovce (instrukce).
- `atlas_overview` má `active_goals`.
- Formát `atlas.goals/v1` je v `docs/trainer/atlas-format.md`.

## Data
Migrace `supabase/migrations/20261228000000_goals.sql`: tabulka `goals` (unikátní `user_id + code`, kontrola typu, stavu a povinného `exercise_id`), RLS `user_id = auth.uid()`, granty pro `authenticated` i `service_role`. Progres se neukládá, počítá se pokaždé.
Pas (`waist_cm`) čte appka ze sloupce `body_weights.waist_cm`; dokud neexistuje, cíl pasu nemá data.

## Hotovo když…
- Založím cíl z detailu cviku (cvik předvyplněný), uvidím ho na Domů s progress barem a v grafu 1RM čáru.
- V tréninku u cviku vidím štítek cíle.
- Po tréninku, který cíl splní, je cíl na Domů pryč a v Cílech je mezi splněnými s datem.
- Trenér přes `get_goals` vidí cíle a progres a přes `upsert_goals` je umí přidat.
