import { useId, useState } from "react";
import { Layers, Shield, ZoomIn, ZoomOut } from "lucide-react";
import type { Card, CardImage } from "../domain/schemas";

function Artwork({ image, onError }: { image: CardImage; onError: () => void }) {
  if (image.rotation === -90) {
    // Display the photographed card upright without changing the archived original.
    return (
      <svg role="img" aria-label={image.alt} viewBox={`0 0 ${image.height} ${image.width}`}>
        <image href={image.src} width={image.width} height={image.height}
          transform={`translate(0 ${image.width}) rotate(-90)`} onError={onError} />
      </svg>
    );
  }
  return <img src={image.src} alt={image.alt} width={image.width} height={image.height}
    loading="lazy" decoding="async" onError={onError} />;
}

function ArtworkFrame({ card, detail }: { card: Card; detail: boolean }) {
  const [failed, setFailed] = useState(false);
  const image = card.images?.[0];
  return (
    <div className={`card-art${detail ? " card-art-detail" : ""}${image && !failed ? " has-image" : ""}`}>
      {image && !failed ? <Artwork image={image} onError={() => setFailed(true)} /> : <>
        {card.kind === "unit" ? <Shield size={48} strokeWidth={0.7} aria-hidden="true" />
          : <Layers size={48} strokeWidth={0.7} aria-hidden="true" />}
        <span>Image unavailable</span>
      </>}
    </div>
  );
}

export function CardArtwork({ card, detail = false }: { card: Card; detail?: boolean }) {
  return <ArtworkFrame key={`${card.id}-${card.images?.[0]?.src ?? "missing"}`} card={card} detail={detail} />;
}

export function CardImageDetails({ card }: { card: Card }) {
  const [zoomed, setZoomed] = useState(false);
  const imageId = useId();
  const image = card.images?.[0];
  if (!image) return <CardArtwork card={card} detail />;
  const filename = `${(card.code ?? card.id).replace(/[^a-zA-Z0-9_-]/g, "_")}.${image.src.startsWith("data:image/jpeg") ? "jpg" : image.src.startsWith("data:image/webp") || image.src.endsWith(".webp") ? "webp" : "png"}`;
  return (
    <figure className={`card-image-details${zoomed ? " is-enlarged" : ""}`}>
      <button type="button" className="text-link card-image-zoom" aria-expanded={zoomed} aria-controls={imageId}
        onClick={() => setZoomed(previous => !previous)}>
        {zoomed ? <ZoomOut size={17} /> : <ZoomIn size={17} />}
        {zoomed ? "Fit card to view" : "Enlarge card image"}
      </button>
      <div id={imageId} className="card-image-viewport" tabIndex={zoomed ? 0 : undefined}
        role={zoomed ? "region" : undefined} aria-label={zoomed ? "Enlarged card image. Scroll to inspect." : undefined}>
        <CardArtwork card={card} detail />
      </div>
      <figcaption>
        <details className="card-image-credits">
          <summary>Image credits & downloads</summary>
          <span className="badge">{image.category === "official-bandai" ? "OFFICIAL BANDAI IMAGE"
            : image.category === "local-card-scan" ? "SCAN OF PRINTED CARD" : "PERSONAL IMAGE"}</span>
          <p>{image.caption}</p>
          <div className="card-image-links">
            <a className="text-link" href={image.src} download={filename}>Download image</a>
            <a className="text-link" href={image.sourceUrl} target="_blank" rel="noreferrer">Image source</a>
            {card.images?.slice(1).filter(item => item.category === "local-card-scan").map(item =>
              <a key={item.id} className="text-link" href={item.src} target="_blank" rel="noreferrer">{item.alt}</a>,
            )}
          </div>
        </details>
      </figcaption>
    </figure>
  );
}
