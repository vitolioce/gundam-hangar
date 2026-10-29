import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import Sidebar from "../src/components/Sidebar";
import Guide from "../src/components/Guide";
import { resolveView } from "../src/domain/navigation";

describe("interfaccia pubblica e sviluppo locale", () => {
  it("nasconde tutti gli accessi all’editor e non presenta login al pubblico", () => {
    const html=renderToStaticMarkup(<><Sidebar view="overview" navigate={()=>{}} count={0} adminEnabled={false}/><Guide adminEnabled={false}/></>);
    expect(html).not.toContain("#admin");
    expect(html).not.toContain("Amministrazione");
    expect(html).not.toMatch(/login|autenticazione|password|registrati|accedi/i);
    expect(html).toContain("Squad Builder");
    expect(html).toContain("Guida &amp; fonti");
  });
  it("mantiene l’editor in locale e respinge il collegamento diretto in produzione", () => {
    const html=renderToStaticMarkup(<Sidebar view="admin" navigate={()=>{}} count={0} adminEnabled/>);
    expect(html).toContain('href="#admin"');
    expect(resolveView("#admin",true)).toBe("admin");
    expect(resolveView("#admin",false)).toBe("overview");
    expect(resolveView("#squad",false)).toBe("squad");
    expect(resolveView("#__proto__",false)).toBe("overview");
  });
});
