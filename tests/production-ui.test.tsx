import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import Sidebar from "../src/components/Sidebar";
import Guide from "../src/components/Guide";
import { resolveView, workspaceLocation } from "../src/domain/navigation";

describe("interfaccia pubblica e sviluppo locale", () => {
  it("supports direct section URLs and migrates legacy bookmarks without losing build IDs", () => {
    expect(workspaceLocation("/unit-cards/", "", false)).toMatchObject({ view: "units", href: "/unit-cards" });
    expect(workspaceLocation("/attack-lab/", "", false)).toMatchObject({ view: "attackLab", href: "/attack-lab" });
    expect(workspaceLocation("/synergy-analyzer/", "", false)).toMatchObject({ view: "attackLab", href: "/attack-lab" });
    expect(workspaceLocation("/tactics-architect/", "", false)).toMatchObject({ view: "attackLab", href: "/attack-lab" });
    expect(workspaceLocation("/squad-weakness-detector/", "", false)).toMatchObject({ view: "attackLab", href: "/attack-lab" });
    for (const bookmark of ["#synergy", "#architect", "#weakness"]) {
      expect(workspaceLocation("/", bookmark, false)).toMatchObject({ view: "attackLab", href: "/attack-lab" });
    }
    expect(workspaceLocation("/", "#deck", false)).toMatchObject({ view: "deck", href: "/deck-builder" });
    const summary = workspaceLocation("/", "#summary/example%2Fid", false);
    expect(summary).toEqual({ view: "summary", buildId: "example/id", href: "/build-summary#summary/example%2Fid" });
    expect(workspaceLocation("/build-summary", "#summary/example%2Fid", false)).toEqual(summary);
    expect(workspaceLocation("/admin", "", false).view).toBe("overview");
  });
  it("nasconde tutti gli accessi all’editor e non presenta login al pubblico", () => {
    const html=renderToStaticMarkup(<><Sidebar view="overview" navigate={()=>{}} count={0} adminEnabled={false}/><Guide adminEnabled={false}/></>);
    expect(html).not.toContain("#admin");
    expect(html).not.toContain("Administration");
    expect(html).not.toMatch(/login|authentication|password|sign up|sign in/i);
    expect(html).toContain("Squad &amp; Tactics Builder");
    expect(html).not.toContain('href="/deck-builder"');
    expect(html).toContain("Guide &amp; sources");
    expect(html).toContain('href="/attack-lab"');
    expect(html).not.toContain('href="/synergy-analyzer"');
    expect(html).not.toContain('href="/tactics-architect"');
    expect(html).not.toContain('href="/squad-weakness-detector"');
  });
  it("mantiene l’editor in locale e respinge il collegamento diretto in produzione", () => {
    const html=renderToStaticMarkup(<Sidebar view="admin" navigate={()=>{}} count={0} adminEnabled/>);
    expect(html).toContain('href="/admin"');
    expect(resolveView("#admin",true)).toBe("admin");
    expect(resolveView("#admin",false)).toBe("overview");
    expect(resolveView("#squad",false)).toBe("squad");
    expect(resolveView("#__proto__",false)).toBe("overview");
  });
});
