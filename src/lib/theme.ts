export const themePreferences = ["system", "light", "dark"] as const;
export type ThemePreference = typeof themePreferences[number];
export const themeStorageKey = "hangar.theme.v1";
export const themeRequestEvent = "hangar:theme-request";
export const themeChangeEvent = "hangar:theme-change";
export const themeChromeColors = { dark: "#0c131c", light: "#edf3f7" };

export function themePreference(value: string | null | undefined): ThemePreference {
  return value === "light" || value === "dark" ? value : "system";
}
