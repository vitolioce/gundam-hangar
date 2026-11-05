const locks = new WeakMap<HTMLElement, { count: number; previousOverflow: string }>();

// Dialogs can close in a different order when a card action changes the page.
export function lockBodyScroll(body: HTMLElement = document.body): () => void {
  const state = locks.get(body) ?? { count: 0, previousOverflow: body.style.overflow };
  state.count++;
  locks.set(body, state);
  body.style.overflow = "hidden";
  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (--state.count === 0) {
      body.style.overflow = state.previousOverflow;
      locks.delete(body);
    }
  };
}
