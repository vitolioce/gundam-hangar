import { label as localize } from "../i18n";
import type { SquadExportData, SquadExportRow } from "../domain/squad-export";

const width = 840;
const padding = 42;
const contentWidth = width - 2 * padding;
const maxHeight = 4096;
const ink = "#f1ebef";
const muted = "#c7b9c0";
const accent = "#f4d544";
const regular = '500 21px "DM Sans", sans-serif';
const rowTitle = '600 27px "DM Sans", sans-serif';
const heading = '700 34px "Barlow Condensed", sans-serif';
const title = '700 56px "Barlow Condensed", sans-serif';

function wrap(ctx: CanvasRenderingContext2D, text: string, font: string, available: number) {
  ctx.font = font;
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width <= available) {
      line = next;
      continue;
    }
    if (line) lines.push(line);
    line = "";
    for (const character of word) {
      if (line && ctx.measureText(line + character).width > available) {
        lines.push(line);
        line = "";
      }
      line += character;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function loadArtwork(row: SquadExportRow): Promise<HTMLImageElement | undefined> {
  const source = row.image?.src;
  if (!source || !(/^\/images\/bandai\/[\w-]+\.webp$/i.test(source) ||
    /^data:image\/(png|jpeg|webp);base64,/i.test(source))) return Promise.resolve(undefined);
  return new Promise(resolve => {
    const image = new Image();
    function finish(result?: HTMLImageElement) {
      clearTimeout(timer);
      image.onload = null;
      image.onerror = null;
      resolve(result);
    }
    const timer = setTimeout(finish, 5000);
    image.onload = () => finish(image.naturalWidth ? image : undefined);
    image.onerror = () => finish();
    image.src = source;
  });
}

function drawArtwork(ctx: CanvasRenderingContext2D, image: HTMLImageElement, rotation: number, x: number, y: number) {
  const rotated = rotation === -90;
  const scale = Math.min(130 / (rotated ? image.naturalHeight : image.naturalWidth),
    90 / (rotated ? image.naturalWidth : image.naturalHeight));
  const w = image.naturalWidth * scale;
  const h = image.naturalHeight * scale;
  ctx.save();
  ctx.translate(x + 65, y + 45);
  if (rotated) ctx.rotate(-Math.PI / 2);
  ctx.drawImage(image, -w / 2, -h / 2, w, h);
  ctx.restore();
}

export async function renderSquadPng(data: SquadExportData) {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Image export is not supported in this browser.");
  await document.fonts?.ready;
  const paint: (() => void)[] = [];
  let y = padding;
  function text(value: string, font: string, color: string, leading: number, x = padding, available = contentWidth) {
    for (const line of wrap(ctx!, value, font, available)) {
      const top = y;
      paint.push(() => {
        ctx!.font = font;
        ctx!.fillStyle = color;
        ctx!.fillText(line, x, top);
      });
      y += leading;
    }
  }
  function box(x: number, top: number, w: number, h: number, color: string) {
    paint.push(() => { ctx!.fillStyle = color; ctx!.fillRect(x, top, w, h); });
  }
  const artwork = new Map<SquadExportRow, HTMLImageElement | undefined>();
  text(localize("GUNDAM HANGAR / SQUAD EXPORT"), regular, accent, 32);
  text(data.name, title, ink, 62);
  text(data.composition, regular, muted, 29);
  y += 22;
  for (const [label, rows, withImage] of [
    ["Units", data.units, true],
    [data.deckName ? `Tactics · ${data.deckName}` : "Tactics", data.tactics, false],
  ] as const) {
    text(localize(label), heading, accent, 42);
    if (!rows.length) text(localize(withImage ? "No units selected." : data.deckName ? "No Tactics selected." : "No linked Tactics deck."), regular, muted, 32);
    for (const row of rows) {
      const top = y;
      box(padding, top, contentWidth, 1, "#51404a");
      y += 14;
      const inset = withImage ? 150 : 0;
      text(`${row.quantity}×  ${row.name}`, rowTitle, ink, 34, padding + inset, contentWidth - inset);
      text(row.details, regular, muted, 29, padding + inset, contentWidth - inset);
      if (withImage) {
        box(padding, top + 12, 130, 90, "#2b2228");
        paint.push(() => {
          const image = artwork.get(row);
          if (image) drawArtwork(ctx, image, row.image?.rotation ?? 0, padding, top + 12);
          else {
            ctx.fillStyle = muted;
            ctx.font = '600 14px "DM Sans", sans-serif';
            ctx.fillText(localize("NO IMAGE"), padding + 28, top + 48);
          }
        });
        y = Math.max(y, top + 104);
      }
      y += 12;
    }
    y += 18;
  }
  text(localize("Generated with Gundam Hangar"), regular, muted, 28);
  const height = y + padding;
  if (height > maxHeight) throw new Error("This squad is too long for a readable PNG. Use Copy as Text or Print Squad.");
  await Promise.all(data.units.map(async row => artwork.set(row, await loadArtwork(row))));
  const scale = Math.min(2, maxHeight / height);
  canvas.width = Math.floor(width * scale);
  canvas.height = Math.floor(height * scale);
  ctx.scale(scale, scale);
  ctx.textBaseline = "top";
  ctx.fillStyle = "#171416";
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, width, 5);
  paint.forEach(draw => draw());
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(result => result ? resolve(result) : reject(new Error("The browser could not generate a PNG.")), "image/png");
  });
  return { blob, missingImages: data.units.filter(row => !artwork.get(row)).length };
}
