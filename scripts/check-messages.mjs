// Fails when an app's interface text is missing a key in any of its languages, or a value is empty,
// so no screen ever shows a raw message key (docs/standards/frontend-standard.md).
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const flatten = (value, prefix = "") =>
  Object.entries(value).flatMap(([key, v]) => (v && typeof v === "object" ? flatten(v, `${prefix}${key}.`) : [[`${prefix}${key}`, v]]));

let problems = 0;
for (const app of readdirSync("apps")) {
  const dir = join("apps", app, "messages");
  if (!existsSync(dir)) continue;
  const files = readdirSync(dir).filter((f) => f.endsWith(".json"));
  const byLocale = Object.fromEntries(files.map((f) => [f.replace(".json", ""), new Map(flatten(JSON.parse(readFileSync(join(dir, f), "utf8"))))]));
  const reference = byLocale.en;
  if (!reference) { console.error(`${app}: messages/en.json is missing`); problems++; continue; }
  for (const [locale, messages] of Object.entries(byLocale)) {
    for (const key of reference.keys()) if (!messages.has(key)) { console.error(`${app}/${locale}: missing "${key}"`); problems++; }
    for (const key of messages.keys()) if (!reference.has(key)) { console.error(`${app}/${locale}: "${key}" is not in en.json`); problems++; }
    for (const [key, value] of messages) if (typeof value !== "string" || value.trim() === "") { console.error(`${app}/${locale}: "${key}" is empty`); problems++; }
  }
}
if (problems > 0) { console.error(`${problems} problem(s) in interface text.`); process.exit(1); }
console.log("Interface text is complete in every language.");
