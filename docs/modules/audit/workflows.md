# Workflows

## Writing an audit row (every module)
1. A command handler changes its entities.
2. In the same method, before saving: `db.Audit(caller.UserId, <Module>AuditActions.X, "<entity type>", id.ToString(), details)`. Details are JSON of ids, codes and before/after values, with no personal data (see [domain model](domain-model.md#business-rules)).
3. `SaveChangesAsync` writes the change, the audit row and any outbox messages in one transaction. The row picks up the request's correlation id and client IP automatically.
4. The module declares the code in its `IAuditActionCatalog`, with a description and an outcome. A code that is written but not declared fails the architecture tests.

## Investigating
1. An Admin opens **Settings → Audit log** in the admin.
2. **Filters** opens a drawer to narrow the log by period, module or action, outcome, person, record or request; the filters in use show as chips above the table, each removable. Each row says in words what happened, who did it, and to which record, with a coloured edge and badge for the outcome.
3. A row opens a side panel with the entry (action code, person, record and request ids to copy, IP address) and its details JSON, and buttons for "Record history", "Same request" and "By this person".
4. "Older" loads the next page. The filters stay in the address bar, so a search can be bookmarked or sent to a colleague.

## Entity history
1. A module screen shows a record (first: a team member on the Team page).
2. With `audit.log.view`, a **History** link opens the audit log filtered to `entityType` and `entityId`.
3. Later modules may add a history panel on the record's own screen for their own roles. It shows that module's actions only, through that module's own query and permission.

## Export
1. The Admin narrows the search and chooses **Export CSV**.
2. The API counts the rows. Over 10,000 it refuses and asks for a narrower search.
3. Otherwise it writes `audit.log.exported` (details: row count and the filters), saves, then answers with the CSV file.

## Notifications raised

| Event code | Audience | Channels |
|---|---|---|
| none | | |

The log is for looking things up; security alerts are raised by the modules themselves
(for example Identity's locked-account and session-reuse alerts).

## Acceptance Criteria
- Without `audit.log.view` the search and the catalogue answer 403; without `audit.log.export` the export answers 403.
- Filters combine; the cursor pages without gaps or repeats.
- The outcome filter matches the catalogue; undeclared codes count as `change`.
- An export writes exactly one `audit.log.exported` row; a refused export writes none.
- CSV cells that start with a formula character are neutralised.
- An `UPDATE` or `DELETE` on `audit.audit_log` fails (integration test).
- Architecture: every public command method audits or carries `[NotAudited]`; every written code is declared by its own module; query handlers never call `Audit` or `SaveChanges`.
