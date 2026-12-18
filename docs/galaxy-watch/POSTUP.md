# Galaxy Watch – co udělat ručně

Kroky, které musí Roman udělat sám (účty, nastavení telefonu a hodinek, secrets). Kód připravuje Claude v PR. Všechno je jednorázové a u každého kroku přijde v daném PR podrobný návod.

Plán a architektura: [Atlas Sync a Atlas Watch – implementační plán](https://claude.ai/artifact/S2wpbpjQ9XpxvDsgCvV7nY). Položky v [BACKLOG.md](../BACKLOG.md) US36–US40.

Vybavení: Galaxy Watch 5 Pro (One UI 8 Watch, Wear OS 6), Galaxy S25 Ultra, Samsung Health 7.1.4.

## A. Před PR 1, na PC (asi 20 min)

1. Přihlas se Samsung účtem na developer.samsung.com a v sekci Health → Data SDK stáhni **Samsung Health Data SDK v1.1.0**. Uvnitř ZIPu je soubor `samsung-health-data-api-1.1.0.aar`.
2. Supabase (produkční projekt) → Storage → New bucket `android-sdk`, nastav **Private**. Nahraj do něj `.aar` a u souboru vytvoř podepsaný odkaz (Get URL) s nejdelší nabízenou platností.
3. GitHub → repo project-atlas → Settings → Secrets and variables → Actions → New repository secret:
   - `SAMSUNG_SDK_URL` = odkaz z kroku 2.
   - `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD` = hodnoty připraví Claude do souboru, jen je zkopíruješ.

SDK nesmí do repa, protože je repo veřejné.

## B. Test PR 1, na telefonu (asi 10 min)

4. Samsung Health → ⋮ → Nastavení → O aplikaci Samsung Health → 10× rychle ťukni na verzi → **Vývojářský režim (Samsung Health Data SDK)** → souhlas → zapni **Developer Mode for Data Read**.
5. Stáhni APK z PR (odkaz bude v popisu PR), otevři ho a povol instalaci z neznámých zdrojů.
6. Otevři Atlas Sync, povol přístup k Samsung Health a pošli screenshot.

## C. PR 2, na PC (asi 10 min)

7. Vercel → Settings → Environment Variables:
   - `ATLAS_SYNC_TOKEN` (vygeneruje Claude) pro **Production i Preview**.
   - `SUPABASE_SECRET_KEY` s klíčem **testovací** DB jen pro **Preview**.
8. SQL jako vždy: **SQL v test DB → otestovat náhled → SQL v prod → merge.**

## D. PR 3, na telefonu (5 min)

9. V Atlas Sync zadej token. Nejdřív zvol **Test**, po ověření **Produkci**.
10. Nastavení telefonu → Aplikace → Atlas Sync → Baterie → **Neomezeno**. Jinak telefon zastaví synchronizaci na pozadí.

## E. PR 5, hodinky (asi 15 min poprvé)

11. Na PC stáhni a rozbal **Android SDK Platform-Tools** (malý balík od Googlu, Android Studio není potřeba).
12. Hodinky: Nastavení → O hodinkách → Software → 5× ťukni na verzi softwaru. Ve **Vývojářských možnostech** zapni **Ladění ADB** a **Ladění přes Wi-Fi**. Hodinky i PC musí být na stejné Wi-Fi.
13. Spáruj hodinky kódem z obrazovky a nainstaluj appku třemi příkazy (přesné hodnoty budou v PR):
    ```
    adb pair <IP:port pro párování>
    adb connect <IP:port>
    adb install atlas-watch.apk
    ```
14. Na hodinkách povol Atlas Watch přístup k senzorům.

## Aktualizace

- **Hodinky:** každou novou verzi nainstaluješ jen krokem 13 (`adb connect` + `adb install`).
- **Telefon:** stačí stáhnout a otevřít nové APK.

## Když něco nejde

- Synchronizace přestala chodit → po aktualizaci Samsung Health se může vypnout vývojářský režim. Zkontroluj krok 4.
- Synchronizace na pozadí neběží → zkontroluj krok 10.
- Hodinky se nepřipojí přes `adb` → zkontroluj, že jsou na stejné Wi-Fi jako PC a že je zapnuté Ladění přes Wi-Fi (po restartu hodinek se může vypnout).
