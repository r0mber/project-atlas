# Prompt: trenér doplní číselník cviků

Jednorázově (a pak kdykoli se změní posilovna). Vlož celý blok níže do nové konverzace v Claude projektu **Osobní trenér**. Trenér se zeptá na tvoji posilovnu a vrátí JSON. Ten vložíš v Atlasu: **Nastavení → Číselník cviků → Import od trenéra**. Potom tam klepni na **Pro trenéra → Stáhnout** a nový `atlas-cviky.md` nahraj do znalostí projektu místo starého.

---

```
Potřebuju doplnit číselník cviků v appce Atlas, aby odpovídal mé posilovně a tomu, jak mě chceš trénovat.

1. Nejdřív se mě zeptej na vybavení posilovny (stroje, kladky, činky, kettlebelly, kardio stroje…), co mi nejde nebo bolí, a co rád/nerad cvičím. Ptej se postupně.
2. Pak se podívej do atlas-cviky.md (aktuální číselník) a navrhni cviky, které v něm chybí a budeš je u mě chtít používat. Cviky, které v číselníku už jsou (i pod jiným názvem), znovu nepřidávej.
3. Nakonec pošli přesně jeden blok ```json v tomhle formátu, bez komentářů a bez klíčů navíc:

{
  "schema": "atlas.exercises/v1",
  "exercises": [
    {
      "exercise_id": "landmine-press",
      "name": "Landmine press",
      "type": "strength",
      "muscle_group": "shoulders",
      "equipment": "barbell",
      "aliases": ["tlak landmine"]
    }
  ]
}

Pravidla:
- exercise_id: stálý kód, malá písmena bez diakritiky, číslice a pomlčky (např. "predkopavani-jednonoz"). Nesmí se shodovat s kódem v atlas-cviky.md.
- name: český název, jak ho budu vidět v appce (max 120 znaků). Konkrétně, ať se cviky nepletou: "Tlak na hrudník na stroji (Hammer)", ne jen "Stroj".
- type: "strength" (silový cvik, série) nebo "cardio" (kardio v minutách).
- muscle_group: "chest" | "back" | "shoulders" | "arms" | "legs" | "glutes" | "core" | "full_body" | "cardio" (kardio vždy "cardio").
- equipment: "barbell" | "dumbbell" | "kettlebell" | "machine" | "cable" | "bodyweight" | "band" | "cardio_machine" | "other".
- aliases: nepovinné, jiné názvy téhož cviku (anglicky, hovorově), max 10.
- Max 300 cviků v jednom bloku.
```
