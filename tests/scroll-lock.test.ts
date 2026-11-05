import { describe, expect, it } from "vitest";
import { lockBodyScroll } from "../src/lib/scroll-lock";

describe("overlapping dialog scroll locks", () => {
  it("keeps a card dialog locked when the underlying selection closes first", () => {
    const body = { style: { overflow: "auto" } } as HTMLElement;
    const closeSelection = lockBodyScroll(body);
    const closeCard = lockBodyScroll(body);
    closeSelection();
    expect(body.style.overflow).toBe("hidden");
    closeCard();
    expect(body.style.overflow).toBe("auto");
  });
  it("restores the original state once and supports later independent dialogs", () => {
    const body = { style: { overflow: "" } } as HTMLElement;
    const closeFirst = lockBodyScroll(body);
    const closeSecond = lockBodyScroll(body);
    closeSecond();
    closeSecond();
    expect(body.style.overflow).toBe("hidden");
    closeFirst();
    expect(body.style.overflow).toBe("");
    const closeNext = lockBodyScroll(body);
    closeFirst();
    expect(body.style.overflow).toBe("hidden");
    closeNext();
    expect(body.style.overflow).toBe("");
  });
});
