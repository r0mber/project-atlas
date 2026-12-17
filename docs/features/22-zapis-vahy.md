# 22 – Zápis tělesné váhy v Profilu

## Proč
Roman chce zapsat aktuální váhu i mimo trénink (třeba ráno doma), ne jen v check-inu.

## Co to dělá
- V Profilu má karta „Vývoj tělesné váhy“ pole **Dnešní váha** + tlačítko Zapsat (desetinná čárka i tečka, 30–300 kg).
- Jeden zápis za den (pražský čas), další zápis ten den ho přepíše.
- Graf na Profilu i ve Statistikách a coach (`get_body_weight`) berou vážení z check-inu i ze zápisů. Když je ten den obojí, platí pozdější.
- Před spuštěním migrace appka funguje dál (zápisy se jen nečtou, uložení ohlásí chybějící migraci).

## Data
Migrace `supabase/migrations/20261225000000_body_weights.sql`: tabulka `body_weights` (`user_id`, `day`, `kg`, `measured_at`, PK `user_id + day`), RLS, granty pro `authenticated` i `service_role`.
