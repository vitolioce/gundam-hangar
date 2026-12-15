import { t, label as localize } from "../i18n";
import { useLocale } from "../i18n/react";
import { useId, useState } from "react";
import { Layers, Shield, ZoomIn, ZoomOut } from "lucide-react";
import type { Card, CardImage } from "../domain/schemas";
import { displayCardImage } from "../domain/card-artwork";

function Artwork({ image, onError }: { image: CardImage; onError: () => void }) {
  useLocale();
  if (image.rotation === -90) {
    // Display the photographed card upright without changing the archived original.
    return (
      <svg role="img" aria-label={localize(image.alt)} viewBox={`0 0 ${image.height} ${image.width}`}>
        <image href={image.src} width={image.width} height={image.height}
          transform={`translate(0 ${image.width}) rotate(-90)`} onError={onError} />
      </svg>
    );
  }
  return <img src={image.src} alt={localize(image.alt)} width={image.width} height={image.height}
    loading="lazy" decoding="async" onError={onError} />;
}

function ArtworkFrame({ card, image, detail }: { card: Card; image?: CardImage; detail: boolean }) {
  useLocale();
  const [failed, setFailed] = useState(false);
  return (
    <div className={`card-art${detail ? " card-art-detail" : ""}${image && !failed ? " has-image" : ""}`}>
      {image && !failed ? <Artwork image={image} onError={() => setFailed(true)} /> : <>
        {card.kind === "unit" ? <Shield size={48} strokeWidth={0.7} aria-hidden="true" />
          : <Layers size={48} strokeWidth={0.7} aria-hidden="true" />}
        <span>{t("cardartwork.image.unavailable")}</span>
      </>}
    </div>
  );
}

export function CardArtwork({ card, detail = false }: { card: Card; detail?: boolean }) {
  useLocale();
  const image = displayCardImage(card);
  return <ArtworkFrame key={image?.src ?? card.id} card={card} image={image} detail={detail} />;
}

export function CardImageDetails({ card }: { card: Card }) {
  useLocale();
  const [zoomed, setZoomed] = useState(false);
  const [side, setSide] = useState<"front" | "back">("front");
  const imageId = useId();
  const back = displayCardImage(card, "back");
  const showingBack = side === "back" && Boolean(back);
  const current = showingBack ? back : displayCardImage(card);
  if (!current) return <CardArtwork card={card} detail />;
  const image = showingBack ? { ...current, alt: t("cardartwork.back.of.p0", { p0: card.name }) } : current;
  const upgraded = image.src !== card.images?.[0]?.src;
  const filename = `${(card.code ?? card.id).replace(/[^a-zA-Z0-9_-]/g, "_")}${showingBack ? "-back" : ""}.${image.src.startsWith("data:image/jpeg") ? "jpg" : image.src.startsWith("data:image/webp") || image.src.endsWith(".webp") ? "webp" : "png"}`;
  return (
    <figure className={`card-image-details${zoomed ? " is-enlarged" : ""}`}>
      <div className="card-image-controls">
        {back && <button type="button" className="text-link card-image-zoom" aria-pressed={showingBack} aria-controls={imageId}
          onClick={() => { setSide(showingBack ? "front" : "back"); setZoomed(false); }}>
          {t("cardartwork.show.card.back")}
        </button>}
        <button type="button" className="text-link card-image-zoom" aria-expanded={zoomed} aria-controls={imageId}
          onClick={() => setZoomed(previous => !previous)}>
          {zoomed ? <ZoomOut size={17} /> : <ZoomIn size={17} />}
          {localize(zoomed ? "Fit card to view" : "Enlarge card image")}
        </button>
      </div>
      <div id={imageId} className="card-image-viewport" tabIndex={zoomed ? 0 : undefined}
        role={zoomed ? "region" : undefined} aria-label={localize(zoomed ? "Enlarged card image. Scroll to inspect." : undefined)}>
        <ArtworkFrame key={image.src} card={card} image={image} detail />
      </div>
      <figcaption>
        <details className="card-image-credits">
          <summary>{t("cardartwork.image.credits.downloads")}</summary>
          <span className="badge">{upgraded ? t("cardartwork.supplied.image") : localize(image.category === "official-bandai" ? "OFFICIAL BANDAI IMAGE"
            : image.category === "local-card-scan" ? "SCAN OF PRINTED CARD" : "PERSONAL IMAGE")}</span>
          {!upgraded && <p>{localize(image.caption)}</p>}
          <div className="card-image-links">
            <a className="text-link" href={image.src} download={filename}>{t("cardartwork.download.image")}</a>
            <a className="text-link" href={image.sourceUrl} target="_blank" rel="noreferrer">{t(upgraded ? "cardartwork.reference.image" : "cardartwork.image.source")}</a>
            {card.images?.slice(1).filter(item => item.category === "local-card-scan").map(item =>
              <a key={item.id} className="text-link" href={item.src} target="_blank" rel="noreferrer">{localize(item.alt)}</a>,
            )}
          </div>
        </details>
      </figcaption>
    </figure>
  );
}
