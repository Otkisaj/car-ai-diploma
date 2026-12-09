# Jak asystent szuka samochodów

## Droga jednego pytania

1. Użytkownik pisze w czacie, np. „Toyota do 40 000 zł”.
2. Lokalny model językowy wybiera narzędzie `searchCars` i podaje parametry, np. `{ "brands": ["toyota"], "priceMax": 40000 }`.
3. Aplikacja wysyła wywołanie do serwera MCP pod adresem `/mcp`.
4. MCP sprawdza parametry według `CarSearchParamsSchema`. Jeśli model pomyli jawnie podany kolor lub budżet, serwer poprawia te filtry na podstawie tekstu użytkownika. Nie przyjmuje tekstu SQL od modelu.
5. Funkcja `toCarWhere()` zamienia parametry na filtr. `buildWhere()` buduje SQL z parametrami `$1`, `$2` itd.
6. PostgreSQL zwraca wynik. MCP zapisuje w logu nazwę narzędzia, użyte parametry, liczbę wyników i czas.
7. Aplikacja przekazuje wynik i użyte filtry modelowi, a użytkownikowi pokazuje odpowiedź i karty samochodów. „Show query”, kolejne strony i obserwowany filtr używają sprawdzonych parametrów z MCP.

Drugie narzędzie, `getPriceStats`, liczy statystyki cen według tych samych zasad.

Gdy aplikacja działa, polecenie `pnpm --filter web demo:mcp` pokazuje dostępne narzędzia oraz przykładowy wynik. To samo wywołanie można zobaczyć w logu kontenera API (`docker compose logs api`).

## Gdzie to znaleźć w kodzie

| Czynność | Plik |
| --- | --- |
| Wybór narzędzia przez model | `apps/web/src/lib/chat.ts` |
| Połączenie z MCP | `apps/web/src/lib/car-mcp.ts` |
| Sprawdzenie parametrów i wywołanie wyszukiwania | `apps/api/src/mcp.ts` |
| Zamiana parametrów na filtr | `packages/shared/src/search.ts` |
| Budowa zapytania SQL | `apps/api/src/cars/car-where.translator.ts` |
| Odczyt danych z PostgreSQL | `apps/api/src/cars/cars.repository.ts` |

MCP określa sposób udostępniania narzędzi. Reguły filtrowania i zapytanie SQL są częścią naszego projektu. Model nie ma połączenia z bazą ani możliwości wysłania własnego SQL.

Model działa lokalnie, więc nie obowiązuje limit zapytań dostawcy API. Nadal ma ograniczoną długość kontekstu, a szybkość zależy od komputera.
