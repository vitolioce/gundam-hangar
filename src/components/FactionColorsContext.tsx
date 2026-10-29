import { createContext, useContext, type ReactNode } from "react";
import type { FactionColors } from "../domain/factions";

const FactionColorsContext = createContext<FactionColors>({});
export function FactionColorsProvider({ colors, children }: { colors: FactionColors; children: ReactNode }) {
  return <FactionColorsContext.Provider value={colors}>{children}</FactionColorsContext.Provider>;
}
export const useFactionColors = () => useContext(FactionColorsContext);
