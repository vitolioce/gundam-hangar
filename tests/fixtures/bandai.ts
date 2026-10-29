import unitsSnapshot from "../../data-sources/bandai-units-2026-10-29.json";
import tacticsSnapshot from "../../data-sources/bandai-tactics-2026-10-29.json";
import identities from "../../data-sources/bandai-identities-2026-10-29.json";
import images from "../../data-sources/bandai-images-2026-10-29.json";
import { importBandaiSnapshot, attachBandaiImages } from "../../src/domain/bandai-import";

// Stable source fixtures: editorial changes to the published catalog must not
// require changing software tests or be overwritten by a release command.
export const cards = attachBandaiImages([
  ...importBandaiSnapshot(unitsSnapshot,"unit",identities.unit).cards,
  ...importBandaiSnapshot(tacticsSnapshot,"tactics",identities.tactics).cards,
],images);
