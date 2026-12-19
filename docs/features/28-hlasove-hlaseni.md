# 28 – Hlasové hlášení v pauze (US41)

## Co má dělat
Pár sekund před koncem pauzy telefon česky řekne, co přijde: „10 sekund. Další: dřep, 80 kilo, 8 opakování.“ Nemusím se dívat na displej.

- Text: `{N sekund}. Další: {cvik}, {kg} kilo, {opakování} opakování.` U výdrží místo opakování délka („45 sekund“), bez váhy se kila vynechají, u kardia jen název.
- Hlásí cvik, který appka vybrala jako další ve chvíli, kdy pauza začala (v supersérii druhý cvik). Když si během pauzy prohlížím jiný cvik, hlášení se nemění. Hodnoty jsou další plánovaná série toho cviku podle zapsaných sérií.
- Hlásí jednou za pauzu. Po „+30 s“ se konec posune a hlášení přijde znovu. Krátké pauzy (kratší než předstih + 5 s) se nehlásí.
- Pípnutí a vibrace na konci pauzy zůstávají beze změny.
- Web Speech API (`speechSynthesis`), jazyk `cs-CZ`, preferuje lokální český hlas. Hlas se „odemkne“ tichou větou při ťuknutí na hotovou sérii (kvůli iOS).

## Vypnutí
- **V tréninku:** ikona reproduktoru v liště pauzy (přeškrtnutá = vypnuto). Platí hned i pro další tréninky.
- **Nastavení → Hlasové hlášení:** zapnout/vypnout, předstih 5 / 10 / 15 s, tlačítko „Vyzkoušet“. Když telefon nemá český hlas, appka poradí, kde ho stáhnout.
- Nastavení je uložené v telefonu (`localStorage`, klíč `atlas.voice`), ne v databázi. Výchozí stav: zapnuto, 10 s.

## Kód
- `src/lib/workout/voice-cue.ts` – sestavení textu (čisté funkce, české tvary „sekunda/sekundy/sekund“).
- `src/lib/voice.ts` – nastavení (`useVoiceSettings`, `saveVoiceSettings`), `speak`, `primeVoice`.
- `src/app/trenink/_components/rest-timer.tsx` – načasování hlášení + rychlý vypínač.
- `src/app/(app)/nastaveni/_components/voice-settings.tsx` – karta v Nastavení.

## Data
Žádné SQL.

## Oprava (US41, 2026-12-19)
V produkci hlášení nebylo slyšet. Úpravy: `speak()` už nevolá `cancel()` těsně před `speak()` (Chrome takovou větu občas zahodí), před čtením volá `resume()` a drží odkaz na větu (Chrome ji jinak může uvolnit). Ikona reproduktoru v liště pauzy svítí barvou, když je hlášení zapnuté.
V supersérii (dřep + shyby) se po dřepu ohlásil dřep, ačkoli obrazovka už ukazovala shyby. Příčina: hlášení četlo cvik, který byl zrovna na obrazovce, a Roman si během pauzy prohlížel plán. Teď si pauza pamatuje další cvik (`Rest.nextExerciseId`) a hlásí ten. Navíc se před hlášením vyprázdní fronta řeči a věta, která začne hrát víc než 4 s po zadání, se zahodí (Chrome ji umí podržet).

## Omezení
Čte jen s rozsvíceným displejem a otevřenou appkou (zámek obrazovky v tréninku drží Wake Lock). Na zamčeném telefonu prohlížeč hlas nepustí.

## Hotovo když…
- Po sérii s pauzou 90 s zazní v 0:10 „10 sekund. Další: …“ se správným cvikem, kily a opakováními.
- Ikonou v liště pauzy hlášení vypnu a v další pauze je ticho; v Nastavení je přepínač vypnutý.
- V Nastavení změním předstih na 5 s a „Vyzkoušet“ řekne „5 sekund. Další: …“.
