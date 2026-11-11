import { useState } from "react";
import { Dices, RotateCcw } from "lucide-react";
import type { Build, Card } from "../domain/schemas";
import { CardArtwork } from "./CardArtwork";
import { Button } from "./ui";

const cardsPerPhase = 3;

export default function TacticsDraw({ deck, cards, phases, onDetails }: {
  deck: Build;
  cards: Card[];
  phases: number;
  onDetails: (card: Card) => void;
}) {
  const [hands, setHands] = useState<Card[][]>([]);
  const drawn = hands.flat();
  const remaining = deck.entries.flatMap(({ cardId, quantity }) => {
    const card = cards.find(item => item.id === cardId && item.kind === "tactics");
    return card ? [{ card, copies: quantity - drawn.filter(item => item.id === cardId).length }] : [];
  });
  const count = remaining.reduce((total, entry) => total + entry.copies, 0);
  const complete = hands.length >= phases;

  function draw() {
    if (complete || count < cardsPerPhase) return;
    const hand: Card[] = [];
    // Each physical copy has the same chance of being drawn.
    for (let slot = 0; slot < cardsPerPhase; slot++) {
      let index = Math.floor(Math.random() * (count - slot));
      for (const entry of remaining) {
        if (index < entry.copies) {
          hand.push(entry.card);
          entry.copies--;
          break;
        }
        index -= entry.copies;
      }
    }
    setHands([...hands, hand]);
  }

  return <section className="tactics-draw" aria-label="Tactics draw simulator">
    <h3>Simulate a draw</h3>
    <p>Draw 3 cards per phase. Cards already drawn stay out of the deck.</p>
    <div className="tactics-draw-actions">
      {!complete && <Button variant="primary" disabled={count < cardsPerPhase} onClick={draw}>
        <Dices size={16} />Draw 3 · Phase {hands.length + 1}
      </Button>}
      {hands.length > 0 && <Button onClick={() => setHands([])}><RotateCcw size={16} />Restart</Button>}
    </div>
    <p role="status">
      {complete ? `Simulation complete · ${count} cards left` : `${count} cards left to draw`}
      {!complete && count < cardsPerPhase && " · At least 3 available cards are needed for the next phase."}
    </p>
    {remaining.length < deck.entries.length && <p>Unavailable cards are skipped.</p>}
    {hands.map((hand, phase) => <div className="tactics-draw-hand" key={phase}>
      <h4>Phase {phase + 1} · 3 cards drawn</h4>
      <ul>{hand.map((card, slot) => <li key={slot}>
        <button type="button" onClick={() => onDetails(card)}>
          <CardArtwork card={card} />
          <span>{card.name}</span>
        </button>
      </li>)}</ul>
    </div>)}
  </section>;
}
