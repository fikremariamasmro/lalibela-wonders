# @lalibela/ethiopian-calendar

Ethiopian (Amete Mihret) ↔ Gregorian dates and Orthodox Easter, for display in the apps
([ADR 0015](../../docs/architecture/decisions/0015-ethiopian-calendar.md)). The API has the same
arithmetic in `LalibelaWonders.Shared.Calendar`, which works out festival dates.

## vectors.json
Date pairs (Ethiopian years 2012 to 2033) and Orthodox Easter dates (2020 to 2040). The C# and
TypeScript tests both read it, so the two implementations can't drift apart. The pairs were made by
the C# implementation and cross-checked against published dates: Orthodox Easter for every year,
Enkutatash (11 or 12 September), Meskel, Timket and Hidar Tsion (30 November).

**Extend the file before 2040**, and check new Easter dates against a published table.

Festival dates the church observes differently from the rule (Genna around Ethiopian leap years,
for example) aren't calendar facts: they are per-year overrides in Catalog.
