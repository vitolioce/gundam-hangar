import { readFile, readdir } from "node:fs/promises";
import { unitComponents } from "../src/data/unit-components";
import { cards } from "../src/domain/catalog";
import privacy from "../src/data/privacy.json";
import { retiredAnalysisPaths, retiredBattlePath, viewPaths, workspaceHref, type View } from "../src/domain/navigation";
import { themeStorageKey } from "../src/lib/theme";
import { parse } from "parse5";
import { deepStrictEqual } from "node:assert";
import unitData from "../src/data/units.json";
import tacticsData from "../src/data/tactics.json";
import { publicCatalog } from "../src/lib/public-catalog";

const root = new URL("../dist/",import.meta.url);
const files = await readdir(root,{recursive:true});
for (const [route, catalog] of [["unit-cards", unitData], ["tactics-cards", tacticsData]] as const) {
  const data = JSON.parse(await readFile(new URL(`api/${route}`, root), "utf8"));
  deepStrictEqual(data, publicCatalog(catalog), `Incomplete public API output: ${route}`);
  console.log(`Public API verified: /api/${route}, ${data.cards.length} cards.`);
}
const notice = await readFile(new URL("privacy/index.html",root),"utf8");
for (const required of [privacy.controller, privacy.email, "hangar.archive.v1", "hangar.catalog.v1", "hangar.match.v1", themeStorageKey, "Your rights"]) {
  if (!required || !notice.includes(required)) throw new Error("The static privacy notice is missing required content.");
}
const home = await readFile(new URL("index.html",root),"utf8");
if (!home.includes('href="/privacy/"')) throw new Error("Privacy notice link missing from the public home page.");
if (!home.includes('class="next-intelligence-link"')) throw new Error("Attack Lab missing from the public navigation.");
if (!home.includes('id="changelog"')) throw new Error("Changelog missing from the public home page.");
const publicViews = (Object.keys(viewPaths) as View[]).filter(view => view !== "admin");
const pageAt = (path: string) => readFile(new URL(path === "/" ? "index.html" : `${path.replace(/^\//, "").replace(/\/$/, "")}/index.html`, root), "utf8");
type Element = { tagName?: string; attrs?: { name: string; value: string }[]; childNodes?: Element[] };
const elements = (node: Element): Element[] => [node, ...(node.childNodes ?? []).flatMap(elements)];
const attr = (node: Element, name: string) => node.attrs?.find(attribute => attribute.name === name)?.value;
const origin = "https://hangar-release.example";
let workspacePages = 0;
for (const prefix of ["", "/old"] as const) {
  for (const view of Object.keys(viewPaths) as View[]) {
    if (view === "admin") continue;
    const path = workspaceHref(prefix, view);
    const page = await pageAt(path);
    if (!page.includes('id="main-content"')) throw new Error(`Workspace page missing at ${path}.`);
    const modern = page.includes('class="app-shell next-workspace"');
    if (modern !== (prefix === ""))
      throw new Error(`Unexpected interface at ${path}.`);
    const nodes = elements(parse(page) as Element);
    const footer = nodes.find(node => node.tagName === "footer");
    const switchLinks = elements(footer ?? {}).filter(node => attr(node, "class") === "interface-switch");
    if (switchLinks.length !== 1 || attr(switchLinks[0], "href") !== (modern ? "/old" : "/"))
      throw new Error(`Interface footer link missing at ${path}.`);
    if (nodes.filter(node => attr(node, "class") === "interface-switch").length !== 1 || page.includes('class="next-beta"') || page.includes('class="classic-beta-invite"'))
      throw new Error(`Obsolete Beta promotion or intrusive interface switch at ${path}.`);
    const canonicals = nodes.filter(node => node.tagName === "link" && attr(node, "rel") === "canonical");
    const expectedCanonical = workspaceHref("", view);
    if (canonicals.length !== 1 || new URL(attr(canonicals[0], "href")!, origin).pathname !== expectedCanonical)
      throw new Error(`Unexpected canonical at ${path}.`);
    const noindex = nodes.some(node => attr(node, "name") === "robots" && attr(node, "content") === "noindex, follow");
    if (noindex !== !modern) throw new Error(`Unexpected indexing policy at ${path}.`);
    for (const node of nodes.filter(node => node.tagName === "a")) {
      const href = attr(node, "href");
      if (!href?.startsWith("/") || href.startsWith("//")) continue;
      const target = new URL(href, origin).pathname.replace(/\/$/, "") || "/";
      if (target.startsWith("/next") || target.startsWith("/old-style")) throw new Error(`Retired internal link at ${path}: ${href}`);
      if (prefix === "/old" && !(target === "/" && attr(node, "class") === "interface-switch") && target !== "/old" && !target.startsWith("/old/"))
        throw new Error(`Legacy navigation escaped /old at ${path}: ${href}`);
      if (!files.some(file => file.replaceAll("\\", "/") === (target === "/" ? "index.html" : `${target.slice(1)}/index.html`)))
        throw new Error(`Broken internal link at ${path}: ${href}`);
    }
    const bootstrap = page.indexOf(themeStorageKey);
    if (modern ? bootstrap < 0 || bootstrap > page.indexOf("<body") : bootstrap >= 0)
      throw new Error(`Unexpected theme bootstrap at ${path}.`);
    workspacePages++;
  }
}
for (const prefix of ["/next", "/old-style"] as const) {
  for (const section of [...publicViews.map(view => viewPaths[view]), "/privacy"]) {
    const source = prefix + (section === "/" ? "" : section);
    const destination = prefix === "/next" ? section : "/old" + (section === "/" ? "" : section);
    const page = await pageAt(source);
    if (page.includes('id="main-content"') || !page.includes(`href="${destination}"`) || !page.includes('content="noindex, follow"') ||
      !page.includes("window.location.replace") || !page.includes("window.location.search") || !page.includes("window.location.hash"))
      throw new Error(`Invalid retired-interface fallback at ${source}.`);
  }
}
for (const prefix of ["", "/old", "/next", "/old-style"]) {
  for (const route of retiredAnalysisPaths) {
    const page = await pageAt(prefix + route);
    const destination = prefix === "/old" || prefix === "/old-style" ? "/old/attack-lab" : "/attack-lab";
    if (page.includes('id="main-content"') || !page.includes('href="' + destination + '"'))
      throw new Error("Missing retired analysis fallback at " + prefix + route);
  }
}
for (const prefix of ["", "/old", "/next", "/old-style"]) {
  const page = await pageAt(prefix + retiredBattlePath);
  const destination = prefix === "/old" || prefix === "/old-style" ? "/old/privacy/" : "/privacy/";
  if (page.includes('id="main-content"') || !page.includes('href="' + destination + '"'))
    throw new Error("Missing retired Battle Companion redirect at " + prefix);
}
const legacyPrivacy = await pageAt("/old/privacy");
if (!legacyPrivacy.includes('content="noindex, follow"') || !legacyPrivacy.includes('href="/old/my-archive"') || !legacyPrivacy.includes('href="/old"'))
  throw new Error("Legacy privacy navigation or indexing policy is missing.");
const deployment = JSON.parse(await readFile(new URL("../vercel.json", import.meta.url), "utf8"));
for (const [source, destination] of [["/next", "/"], ["/next/:path*", "/:path*"], ["/old-style", "/old"], ["/old-style/:path*", "/old/:path*"]]) {
  if (!deployment.redirects?.some((rule: { source: string; destination: string; permanent: boolean }) => rule.source === source && rule.destination === destination && rule.permanent))
    throw new Error(`Missing deployment redirect: ${source}.`);
}
if (deployment.redirects?.some((rule: { source: string; destination: string }) =>
  (rule.source === "/old" || rule.source.startsWith("/old/")) && !rule.destination.startsWith("/old/")))
  throw new Error("Legacy interface must not redirect to production.");
for (const file of files.filter(file => /sitemap.*\.xml$/.test(file))) {
  const sitemap = await readFile(new URL(file.replaceAll("\\", "/"), root), "utf8");
  if (/<loc>[^<]*\/(?:old|next|old-style)(?:\/|<)/.test(sitemap)) throw new Error("Noncanonical interface found in sitemap.");
}
if (files.some(file => /(?:^|[\\/])admin[\\/]index\.html$/.test(file))) throw new Error("Administration page found in the public build.");
if (files.some(file => file.replaceAll("\\", "/").startsWith("raw_data/"))) throw new Error("Raw card scans found in the public build.");
const forbidden = ["DATA MANAGEMENT / LOCAL", "Export site update", "Save card", "@vite/client"];
for (const file of files.filter(file=>/\.(?:html|js)$/.test(file))) {
  const content = await readFile(new URL(file.replaceAll("\\","/"),root),"utf8");
  for (const marker of forbidden) if (content.includes(marker)) throw new Error(`Public build contains development content: ${file} (${marker}).`);
  if (file.endsWith(".html") && /href=["'](?:#admin|\/(?:next\/|old\/|old-style\/)?admin\/?)["']/.test(content)) throw new Error("Administration link found in the public page.");
}
const imagePaths = new Set([
  "/images/cyber-hangar.webp",
  ...cards.flatMap(card => (card.images ?? []).filter(image => image.category !== "user-provided").map(image => image.src)),
  ...Object.values(unitComponents).map(component => component.image),
]);
for (const path of imagePaths) {
  const bytes = await readFile(new URL(path.slice(1), root));
  if (bytes.toString("ascii", 0, 4) !== "RIFF" || bytes.toString("ascii", 8, 12) !== "WEBP") {
    throw new Error(`Missing or invalid release image: ${path}`);
  }
}
console.log(`Public release verified: ${workspacePages} current/legacy workspace pages; retired routes, canonicals and internal links checked; ${cards.length} cards; local images present; editor excluded.`);
