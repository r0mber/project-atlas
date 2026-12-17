# 14 Přehled tréninku na celou obrazovku

Nahrazuje spodní panel „Přehled“ ze spec 07. Návrh v mockupu https://claude.ai/artifact/8DhsCm8SJWfLQuhDHCyTgo (artboard „Nový přehled tréninku“), Roman ho schválil 2026-12-17. Vstup do přehledu (tlačítko „Přehled“ vedle cviků) zůstává, rozložení režimu tréninku se zatím nemění.

## Co má dělat
- Přehled se otevře přes celou obrazovku: nahoře zpět a název tréninku, pod tím souhrn (běžící čas, série hotovo / v plánu, objem kg × opakování).
- Každý cvik: pořadí nebo fajfka, název, stav (teď, supersérie, přidaný, x z y sérií), série jako štítky (hotové / plánované / vynechané) a řádek „minule …“ z posledního tréninku.
- Klepnutí na cvik na něj přejde. Dole velké „Pokračovat: <aktuální cvik>“.
- **Pořadí:** cvik se přetahuje za úchyt vpravo. Prohodí se, když prst přejede přes dolní / horní čtvrtinu sousedního cviku.
- **Supersérie tažením:** když cvik podržíš nad prostřední částí jiného cviku (0,6 s), cílový cvik zmodrá, telefon cvrnkne a ukáže „pusť = supersérie“. Po puštění se cviky spojí (přetažený skončí hned pod cílovým). Už spojené supersérie se slučují.
- **Rozpojení:** mezi dvěma spojenými cviky je malé tlačítko s přeškrtnutým řetízkem.
- Escape nebo šipka zpět přehled zavře.

## Data
Bez migrace. Pořadí a supersérie se ukládají stejně jako dřív (`reorderExercises`, `setSupersets`).

## Hotovo když…
- Podržení cviku nad jiným a puštění vytvoří supersérii, tlačítko mezi nimi ji rozpojí.
- Obyčejné přetažení jen změní pořadí.
