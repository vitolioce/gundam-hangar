import { afterEach, describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import App from "../src/components/App";
import CyberpunkDashboard from "../src/components/CyberpunkDashboard";
import { WorkspacePresentation } from "../src/components/WorkspacePresentation";
import { setLocale } from "../src/i18n";
import { analysisViews, NextNavigation } from "../src/components/NextNavigation";
import PrivacyDocument from "../src/components/PrivacyDocument";

const renderIntro = (prefix: "" | "/next") => renderToStaticMarkup(
  <WorkspacePresentation.Provider value={{ modern: true, prefix }}>
    <CyberpunkDashboard navigate={() => {}} onImport={() => {}} />
  </WorkspacePresentation.Provider>,
);

afterEach(() => setLocale("en", false));

describe("Cyberpunk production boundary", () => {
  it("keeps legacy privacy links under /old and offers an explicit localized footer return", () => {
    setLocale("it", false);
    const html = renderToStaticMarkup(<PrivacyDocument prefix="/old" />);
    expect(html).toContain('href="/old/my-archive"');
    expect(html).not.toContain('href="/old/battle-companion"');
    expect(html).toContain('Elimina le partite salvate in questo browser');
    expect(html).toMatch(/<footer[^]*href="\/"[^]*Passa alla nuova interfaccia[^]*<\/footer>/);
    expect(html).not.toContain('href="/my-archive"');
    expect(html).not.toContain('href="/battle-companion"');
  });
  it.each(analysisViews)("marks Attack Lab active for %s and keeps its preview URL", view => {
    const html = renderToStaticMarkup(
      <WorkspacePresentation.Provider value={{ modern: true, prefix: "" }}>
        <NextNavigation view={view} navigate={() => {}} />
      </WorkspacePresentation.Provider>,
    );
    expect(html).toContain("Attack Lab");
    expect(html).toMatch(/class="next-intelligence-link" href="\/[^\"]+" aria-current="page"/);
    expect(html).not.toContain("battle-companion");
    expect((html.match(/<a /g) ?? []).length).toBe(5);
  });
  it("uses canonical production destinations without a preview prefix", () => {
    const html = renderIntro("");
    const links = [...html.matchAll(/<a\b[^>]*href="([^"]+)"/g)].map(match => match[1]);
    expect(links.length).toBeGreaterThan(5);
    expect(links.every(href => href.startsWith("/") && !href.startsWith("/next"))).toBe(true);
    expect(links).toContain("/squad-builder");
    expect(links).toContain("/my-archive");
    expect(links).toContain("/attack-lab");
    expect(html).not.toMatch(/tournament|\/v3|\/cyberpunk/i);
    // Export/print require a selected build, so they must stay in their existing contexts.
    expect(html).not.toMatch(/Export squad|Print squad/i);
  });

  it("leaves the classic shell and dashboard outside the new presentation", () => {
    const classic = renderToStaticMarkup(<App prefix="/old" />);
    const preview = renderToStaticMarkup(<App />);
    expect(classic).not.toContain('class="cyber-hero"');
    expect(classic).not.toContain('class="cyber-desktop-tools"');
    expect(classic).not.toContain('class="cyber-header-theme"');
    expect(preview).toContain('class="cyber-hero"');
    expect(preview).toContain('class="cyber-desktop-tools"');
    expect(preview).toContain('class="cyber-header-theme"');
  });

  it("localizes the new copy through the existing language store", () => {
    setLocale("it", false);
    const html = renderIntro("");
    expect(html).toContain("Crea la tua squadra");
    expect(html).toContain("Catalogo");
    expect(html).toContain("Accesso rapido");
    expect(html).not.toContain("Build your squad");
  });

  it("supports future root promotion without rewriting dashboard destinations", () => {
    const html = renderIntro("");
    expect(html).toContain('href="/squad-builder"');
    expect(html).toContain('href="/my-archive"');
    expect(html).not.toContain('href="/next');
  });
});
