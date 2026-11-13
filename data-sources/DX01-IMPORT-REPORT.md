# DX01 printed card import

Source checked on 2026-11-12. The nine supplied 1080 × 1527 WebP sheets contain 53 distinct printed faces. No single-card scans or duplicate faces were supplied. The image manifest records the original path and SHA-256, crop bounds, clockwise rotation, output dimensions and output SHA-256 for each face.

| Scan suffix | Contents |
| --- | --- |
| 1 | DX01-T19 through DX01-T27 |
| 2 | DX01-T28 through DX01-T36 |
| 3 | DX01-T10 through DX01-T18 |
| 4 | DX01-T01 through DX01-T09 |
| 5 | Musai, Zaku Minelayer, Space Mines |
| 6 | Gundam, Guncannon, Guntank, Fusion Charges |
| 7 | Rick Dom, Zaku I, White Base, GM |
| 8 | Oggo, Oggo Reinforcement, Zeong, Zeong Head |
| 9 | Ball and Ball Reinforcement |

The catalog contains 15 unit faces and 36 Tactics. Space Mines (DX01-U10A) is linked from Zaku Minelayer’s image credits. Fusion Charges (DX01-A01) is an independent component reference. Brackets in the transcription represent printed symbol labels. The existing catalog, Builder and squad export use the same individual WebP with lazy loading where applicable.

## Manual checks

- **DX01-T23 Through the Debris**, sheet 1. A neighboring card obscures the block icon. The name, code, type, trait and effect are readable. The icon remains unset.
- **DX01-T09 White Base Support**, sheet 4. The scan reads “if it is adjacent to an allied that unit, Rescue it.” The transcription preserves this wording. Confirm the intended rescue condition against an official clarification before using it in an automated interpretation.
- **DX01-U02 Guncannon, Beam Rifle**, sheet 6. The pink timing badge reads “After Attack Roll”. The transcription uses the text on the badge. Attack Lab leaves displacement and collision damage outside the calculation.

## Gameplay coverage

- The Core Rulebook v1.2 covers deck eligibility and scenario setup on pp. 40–42 and Reinforcements on p. 51. The Builder supports ten starting units. It displays the two Carriers while reserving their selection for a future scenario setup model. Ball Reinforcement, Oggo Reinforcement and Zeong Head enter through effects. Their faces omit a starting Timeline value.
- DX01-T31 through DX01-T36 are marked **Operation Star One**. The squad settings can record this scenario for deck eligibility. Its complete setup and Carrier requirements still need the scenario sheet.
- Attack Lab offers 25 DX01 profiles, including two Tactics weapons. Where an effect can change the total outside the current model, the chart identifies its calculation as partial. Guntank’s Quadruple Bop Missile and Zeong’s Arm Mega Particle Cannon retain their SP diagrams and a pending spatial semantic record.
- Synergy Analyzer adds 15 conditional interactions. Tactics Architect and Squad Weakness Detector use the same verified sources and composition checks. The new unit and Tactics effects have no automated battle-state resolution.

## Files

- Added this report, `data-sources/dx01-images.json`, 53 `public/images/bandai/dx01-*.webp` files, `scripts/lib/validate-dx01.ts` and `tests/dx01.test.ts`.
- Updated `src/data/units.json`, `src/data/tactics.json` and the Printed Data, Damage Analysis, Rule Semantics and Synergy datasets in `src/data/intelligence/`.
- Updated `src/domain/schemas.ts`, `src/domain/rules.ts` and the `printed.ts`, `semantics.ts`, `damage-analysis.ts`, `synergies.ts` and `squad-weakness.ts` Intelligence modules.
- Updated `src/components/AttackLab.tsx`, `Builder.tsx`, `CardArtwork.tsx`, `CardEditor.tsx` and `Guide.tsx`.
- Updated `scripts/import-bandai.ts`, `scripts/validate-data.ts`, `scripts/verify-release.ts` and `scripts/lib/site-update-files.ts`.
- Updated `tests/combat.test.ts`, `damage-analysis.test.ts`, `printed-data.test.ts`, `squad-weakness.test.ts`, `synergies.test.ts` and `tactics-architect.test.ts` to cover or account for the expanded catalog.
