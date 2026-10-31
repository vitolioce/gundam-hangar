# Official Core Rulebook: squad and tactics composition

Reviewed 2026-10-30. Source supplied by the project owner: `GA_Official Core Rulebook_en_260914.pdf`, 53 pages, GUNDAM ASSEMBLE Official Core Rulebook v1.0, updated September 14, 2026. SHA-256: `5c4de3f9921a7305af9b47dbd6812247f01a1a0ea2dd8e39bf271bbf74bffe00`. Printed and PDF page numbers coincide. Pages 39–41 were also rendered and visually checked. The original PDF is not bundled in the public website.

## Verified construction rules

| Rule | Page | Application |
| --- | --- | --- |
| Scenario determines squad size, often 3 or 5. Factions may be mixed unless a scenario says otherwise. | 39 | Player sets scenario name, required unit count, and phases in the squad. No automatic three-unit/five-unit or VP budget assumption. |
| A unit card number can appear once, except Mass Produced. | 39; glossary 49 | Check quantities and repeated codes across local IDs. Distinct codes with the same unit name are allowed. |
| Repeated Mass Produced models, corresponding cards, and Timeline tokens must be distinguishable. | 39 | Reminder when a repeated Mass Produced unit is selected; physical identification remains the player's responsibility. |
| Standard tactics deck contains exactly 9 cards. | 8, 39 | Deck total checked against its linked squad's game length. |
| Signature tactics require a unit with the matching signature title. | 7–8, 39 | Match the explicit Signature Tag metadata, not a name substring or faction. No rule requires adding every unit's Signature card. |
| Tactics bearing a trait require at least one squad unit with a matching trait. Unrestricted cards have no such requirement. | 8, 39 | Match transcribed printed traits, including non-faction traits; presentation faction labels are not rules data. Current official cards each have at most one non-signature deck-building trait. |
| Only one copy of each tactics card is allowed. | 40 | Check card codes across IDs; adding a duplicate is blocked. Missing codes fall back to local IDs and produce a warning. |
| Signature effects naming a unit apply only to the matching allied unit and signature title. Other effect targeting restrictions remain in the card text. | 40 | Show targeting reminder; do not confuse targeting with deck eligibility. Example: Epic Shot requires Legendary Hero, not Elite Mobile Suit, even though both units are Gundam. |
| Each phase beyond two adds three tactics: 12 for three phases, 15 for four. | 41 | Squad game-length setting updates every linked deck's required size. |
| Some scenarios require Carriers and may restrict their selection. | 39, 41 | Explicit manual-review notice. The catalog currently has no Carrier records; no Carrier legality claim. |

## Data and archive behavior

`src/domain/rules.ts` performs core composition checks and guards all UI addition paths. Eligible tactics are shown by default; unavailable ones can be revealed with reasons. Existing/imported invalid quantities, unavailable cards, and incompatible tactics are retained and flagged. Unknown cards prevent composition approval. Source warnings and edited/custom data require review.

Optional `scenario` settings belong to squads. Optional `squadId` belongs to decks. Existing schema-v1 archives remain valid. New decks link to the selected squad when available; users can change the link explicitly. Multiple alternative decks can use a squad. Export/duplicate a squad includes its decks; export/duplicate a deck includes its squad. Import generates new IDs and remaps only links to squads included in that import. Orphaned imported links are cleared to avoid accidentally connecting to an unrelated existing build. Deleting a squad retains its decks with a missing-link error.

Checks cover composition, not overall tournament legality, gameplay sequencing, component availability, scenario exceptions, or effect resolution. Technical schema maxima (9,999 units/phases/quantity, 500 builds, 2 MB archive) are file-format limits, not official game limits.

## Battle Companion rules (reviewed 2026-10-31)

- Pages 9–12: ten Timeline spaces per phase, standard two phases, starting TL from unit cards, allied stack order, alternation across players, initial tie resolved by a die roll at the table. Track positions as absolute ticks so paid costs wrap into future phases; never reset tokens at a phase boundary. New arrivals go below allied tokens already in the destination stack.
- Pages 12–14: start in Reserve, deploy on activation; one primary action required. Dash/Energize/Rescue have a core cost of 2 TL; Energize grants one Energy, Rescue grants 2 VP. Attack costs are entered by players from the actual card. Zero-cost actions are additional actions. Resolve card modifiers and additional effects manually.
- Pages 28–29: defeat awards the unit's VP to the opponent, adds 2 TL immediately, returns the unit to Reserve, resets HP/status effects, and preserves Energy and Upgrades. If defeated during its own activation, that activation ends. Confirming defeat is a single atomic action and cannot be repeated while the unit is in Reserve.
- Pages 33–37: one token of each status type, removed by players when the effect resolves; Shield Upgrades reactivate at the start of the unit's activation. HP controls record final damage rather than simulating combat or automatically spending Shields.
- Pages 43–45: enemy unit VP equals its printed value; defeating an enemy Garrison or rescuing an allied Garrison earns 2 VP. Objectives and goals score according to the chosen scenario, including phase-end scoring. Highest final VP wins; ties go to the last player to act. Phase completion explicitly asks for unrecorded Objective VP before moving on.

Timeline pages 11–12 and VP page 43 were rendered and visually checked. Automatic turn-order checks apply only to tracked tokens; absent opponent rosters are explicitly flagged. Manual opponent-activation recording supports the final tiebreak but cannot reconstruct untracked tokens. The companion does not simulate maps, ranges, dice, effects, Carrier exceptions, or scenario setup.
