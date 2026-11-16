export function tacticsEffectText(text: string | null): string | null {
  return text?.replace(/^[^\S\r\n]*\[?Critical\]?[^\S\r\n]*:?[^\S\r\n]*[-–—][^\S\r\n]*(?:\r?\n|$)/gim, "").trim() || null;
}
