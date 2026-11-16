const rws = { kind: "Remote Weapon System", width: 793, height: 567 } as const;

export const unitComponents = {
  "EX02-U01": {
    ...rws,
    code: "EX02-U01A",
    name: "BIT Stave",
    image: "/images/bandai/ex02-u01a.webp",
    effect: "Allies adjacent to BIT Stave take 1 less damage from enemy attacks.",
  },
  "EX02-U02": {
    ...rws,
    code: "EX02-U02A",
    name: "Corax",
    image: "/images/bandai/ex02-u02a.webp",
    effect: "Allies gain +1 Accuracy when attacking enemies adjacent to Corax.",
  },
  "EX02-U03": {
    ...rws,
    code: "EX02-U03A",
    name: "Iśvara B Type",
    image: "/images/bandai/ex02-u03a.webp",
    effect: "After Iśvara B Type is deployed or repositioned, it deals 1 damage to an adjacent enemy unit.",
  },
  "DX01-U10": {
    kind: "Deployable token",
    code: "DX01-U10A",
    name: "Space Mines",
    image: "/images/bandai/dx01-u10a.webp",
    width: 456,
    height: 325,
    effect: "When an enemy unit ends a move on or adjacent to an allied Space Mine, detonate the mine. Zaku Minelayer deals 2 damage to each enemy on or adjacent to it, then the mine returns to its supply.",
  },
} as const;

export function unitComponentFor(code: string | null) {
  if (code && Object.hasOwn(unitComponents, code)) {
    return unitComponents[code as keyof typeof unitComponents];
  }
}
