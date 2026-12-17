# 07 Přehled tréninku, přidání cviku, supersérie

Postřehy z prvního tréninku v posilovně (2026-12-17).

## Co má dělat
- **Přehled tréninku**: tlačítko „Přehled“ na začátku lišty cviků (dřív „Pořadí“) otevře celý trénink na jedné obrazovce: u každého cviku stav, supersérie a série jedna po druhé (hotové výrazně, vynechané přeškrtnuté, zbývající podle plánu čárkovaně). Klepnutí na cvik na něj přepne, úchytem jde měnit pořadí jako dřív.
- **Přidat cvik**: v Přehledu „Přidat cvik“: výběr z číselníku (jakýkoli typ, i nový cvik do číselníku), plán série × opakování nebo sekundy (plank) × kg, u kardia minuty. Cvik se přidá na konec a hned se otevře. V protokolu má `added: true`. Přidaný cvik bez zapsaných sérií jde odebrat (Nahradit → Odebrat přidaný cvik).
- **Supersérie**: v Přehledu „Supersérie“ ukáže mezi cviky tlačítka „Spojit do supersérie“ / „Rozpojit supersérii“. Spojené cviky se střídají (po sérii jednoho jde druhý) a pauza mezi nimi se počítá jako pauza mezi sériemi. Rozpojení rozdělí supersérii v tom místě. V protokolu `superset` (písmeno, jak se opravdu cvičilo).

## Obrazovky
- `/trenink`: list Přehled tréninku (`overview-sheet.tsx`), list Přidat cvik (`replace-sheet.tsx` s `exercise={null}`).
- `/historie/[id]`: u cviku „přidáno v posilovně“ a „supersérie A“.

## Data (tabulky, sloupce, RLS)
Migrace `supabase/migrations/20261220000000_added_exercises_supersets.sql` (spustit ručně v Supabase SQL Editoru, jde spustit opakovaně):
- `session_exercises.plan_index` může být `null` (přidaný cvik), nový sloupec `added_plan` (jsonb, plán přidaného cviku), kontrola „buď z plánu, nebo přidaný“.
- `session_exercises.superset`: `null` = podle plánu (`group`), `''` = rozpojeno, `'A'`–`'Z'` = písmeno supersérie.
- Tabulka už existuje, RLS a granty zůstávají.

## Hotovo když…
- Přehled ukáže všechny cviky se sériemi a co je hotové.
- Přidaný plank (na čas) jde zapsat a je v protokolu jako přidaný.
- Dva cviky spojené v Přehledu se po sériích střídají, po rozpojení ne. Supersérie z plánu jde rozpojit.
