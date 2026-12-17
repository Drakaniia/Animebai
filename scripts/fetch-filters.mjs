// Refreshes the filter lists bundled into the app binary (src-tauri/filters/*.txt).
// The app also refreshes them at runtime; this only updates the offline fallback.
import { readFile, writeFile } from "node:fs/promises";

const dir = new URL("../src-tauri/filters/", import.meta.url);
const lists = JSON.parse(await readFile(new URL("lists.json", dir), "utf8"));

for (const { name, url } of lists) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
  const text = await res.text();
  if (!/^\s*[[!]/.test(text)) throw new Error(`${name}: not an adblock filter list`);
  await writeFile(new URL(`${name}.txt`, dir), text);
  console.log(`${name}: ${text.length} bytes`);
}
