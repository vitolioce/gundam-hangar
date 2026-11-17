import { readFile, readdir } from "node:fs/promises";
import { unitComponents } from "../src/data/unit-components";
import { cards } from "../src/domain/catalog";
import privacy from "../src/data/privacy.json";
import { viewPaths, workspaceHref, type View } from "../src/domain/navigation";
import { themeStorageKey } from "../src/lib/theme";

const root = new URL("../dist/",import.meta.url);
const files = await readdir(root,{recursive:true});
const notice = await readFile(new URL("privacy/index.html",root),"utf8");
for (const required of [privacy.controller, privacy.email, "hangar.archive.v1", "hangar.catalog.v1", "hangar.match.v1", themeStorageKey, "Your rights"]) {
  if (!required || !notice.includes(required)) throw new Error("The static privacy notice is missing required content.");
}
const home = await readFile(new URL("index.html",root),"utf8");
if (!home.includes('href="/privacy/"')) throw new Error("Privacy notice link missing from the public home page.");
if (!home.includes(`href="${viewPaths.match}"`)) throw new Error("Battle Companion link missing from the public home page.");
if (!home.includes('id="changelog"')) throw new Error("Changelog missing from the public home page.");
if (!home.includes('href="/next"') || !home.includes("Try the new Gundam Hangar Beta!"))
  throw new Error("Public Beta invitation missing from the stable home page.");
for (const prefix of ["", "/next", "/old-style"] as const) {
  for (const view of Object.keys(viewPaths) as View[]) {
    if (view === "admin") continue;
    const path = workspaceHref(prefix, view);
    const page = await readFile(new URL(path === "/" ? "index.html" : `${path.slice(1)}/index.html`, root), "utf8");
    if (!page.includes('id="main-content"')) throw new Error(`Workspace page missing at ${path}.`);
    const modern = page.includes('class="app-shell next-workspace"');
    if (modern !== (prefix === "/next"))
      throw new Error(`Unexpected interface at ${path}.`);
    if (modern && (!page.includes('class="next-beta">Beta</span>') ||
      !page.includes(`href="${workspaceHref("", view)}"`) || !page.includes("Back to Classic")))
      throw new Error(`Beta indicator or return link missing at ${path}.`);
    const bootstrap = page.indexOf(themeStorageKey);
    if (modern ? bootstrap < 0 || bootstrap > page.indexOf("<body") : bootstrap >= 0)
      throw new Error(`Unexpected theme bootstrap at ${path}.`);
  }
}
if (files.some(file => /(?:^|[\\/])admin[\\/]index\.html$/.test(file))) throw new Error("Administration page found in the public build.");
if (files.some(file => file.replaceAll("\\", "/").startsWith("raw_data/"))) throw new Error("Raw card scans found in the public build.");
const forbidden = ["DATA MANAGEMENT / LOCAL", "Export site update", "Save card", "@vite/client"];
for (const file of files.filter(file=>/\.(?:html|js)$/.test(file))) {
  const content = await readFile(new URL(file.replaceAll("\\","/"),root),"utf8");
  for (const marker of forbidden) if (content.includes(marker)) throw new Error(`Public build contains development content: ${file} (${marker}).`);
  if (file.endsWith(".html") && /href=["'](?:#admin|\/(?:next\/|old-style\/)?admin\/?)["']/.test(content)) throw new Error("Administration link found in the public page.");
}
const imagePaths = new Set([
  ...cards.flatMap(card => (card.images ?? []).filter(image => image.category !== "user-provided").map(image => image.src)),
  ...Object.values(unitComponents).map(component => component.image),
]);
for (const path of imagePaths) {
  const bytes = await readFile(new URL(path.slice(1), root));
  if (bytes.toString("ascii", 0, 4) !== "RIFF" || bytes.toString("ascii", 8, 12) !== "WEBP") {
    throw new Error(`Missing or invalid release image: ${path}`);
  }
}
console.log(`Public release verified: ${cards.length} cards; editor excluded from the build; local images present.`);
