// Writes the translations of the Pen and Music extensions from scratch-l10n (BSD-3-Clause) into
// src/scratch/extension-messages.json, so that the widget bundles these two extensions' texts
// instead of the translations of every Scratch extension. Run after updating scratch-l10n:
//   node scripts/extension-messages.mjs
import { writeFile } from "node:fs/promises";
import messages from "scratch-l10n/locales/extensions-msgs.js";

const prefixes = ["pen.", "music."];
const result = {};
for (const [locale, entries] of Object.entries(messages)) {
  if (locale === "en") continue;
  const selected = Object.fromEntries(
    Object.entries(entries).filter(([key]) => prefixes.some((prefix) => key.startsWith(prefix))).sort(([a], [b]) => a.localeCompare(b)),
  );
  if (Object.keys(selected).length) result[locale] = selected;
}
await writeFile(new URL("../src/scratch/extension-messages.json", import.meta.url), `${JSON.stringify(result)}\n`);
console.log(`${Object.keys(result).length} locales`);
