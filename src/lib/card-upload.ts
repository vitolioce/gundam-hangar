import type { CardImage } from "../domain/schemas";
const MAX_IMAGE_BYTES = 1_500_000;
export async function readCardUpload(file: File, name: string, sourceUrl: string): Promise<CardImage> {
  if (file.size > MAX_IMAGE_BYTES) throw new Error("Image too large: maximum 1.5 MB. Use a smaller file.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const png = [137,80,78,71,13,10,26,10].every((value, i) => bytes[i] === value);
  const jpeg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  const webp = new TextDecoder().decode(bytes.slice(0,4)) === "RIFF" && new TextDecoder().decode(bytes.slice(8,12)) === "WEBP";
  if (!png && !jpeg && !webp) throw new Error("Unsupported format: choose a valid PNG, JPEG, or WebP image.");
  const src = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Unable to read the image."));
    reader.readAsDataURL(new Blob([bytes], { type: png ? "image/png" : jpeg ? "image/jpeg" : "image/webp" }));
  });
  const dimensions = await new Promise<{ width: number; height: number }>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve({ width: image.naturalWidth, height: image.naturalHeight });
    image.onerror = () => reject(new Error("The file does not contain a readable image."));
    image.src = src;
  });
  return { id: `upload-${crypto.randomUUID()}`, src, alt: name || file.name, ...dimensions, sourceUrl, category: "user-provided", caption: "Image added by the local administrator.", rotation: 0 };
}
