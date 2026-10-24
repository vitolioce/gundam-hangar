import { cards } from "../src/domain/catalog";
console.log(
  `Cataloghi validi: ${cards.filter((card) => card.kind === "unit").length} Unit Cards, ${cards.filter((card) => card.kind === "tactics").length} Tactics Cards.`,
);
