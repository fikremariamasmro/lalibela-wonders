# 0015 Festival dates are computed from the Ethiopian calendar, in the API and in one shared test table

**Status:** Proposed, 2026-11-30 (for review with the Catalog docs)

## Context
Festival trips are a main product: Genna, Timket, Meskel, Fasika, Enkutatash. Their Gregorian dates
come from the Ethiopian calendar (Meskel is Meskerem 17) or from Orthodox Easter (Fasika moves
every year). Visitors plan in Gregorian dates, and Amharic pages and festival pages also show the
Ethiopian date. Departure forms must offer the right dates years ahead. .NET has no Ethiopian
calendar, and the libraries for it are small and little-maintained.

## Decision
- **Our own small implementation**, no dependency. The Ethiopian ↔ Gregorian conversion goes through the Julian Day Number (the published Amete Mihret epoch). Orthodox Easter uses the Julian computus, shifted to the Gregorian calendar. Both are a few dozen lines of well-known arithmetic.
- **In the API** (`LalibelaWonders.Shared`, `EthiopianCalendar` and `OrthodoxEaster`): Catalog works out each festival's Gregorian dates for the next three years from its rule (Ethiopian month and day, or days from Easter, plus an offset and a length).
- **In the apps** (`packages/ethiopian-calendar`): Ethiopian dates for display, with month names in Amharic and in transliteration.
- **One test table** (`packages/ethiopian-calendar/vectors.json`) of date pairs and Easter dates from 2020 to 2040, checked against published Ethiopian calendars. Both the C# and TypeScript tests read it, so the two implementations can't drift apart.
- **Computed dates can be corrected per year** (Catalog's `festival_date_overrides`). The church fixes some observances by custom, for example around Ethiopian leap years, and the editor's correction wins.

## Consequences
- Adding a festival is data (a rule), not code.
- The test table must be extended before 2040, which is noted in the package's README.
