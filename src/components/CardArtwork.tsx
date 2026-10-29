import { useState } from "react";
import { Layers, Shield } from "lucide-react";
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
        <span>Immagine non disponibile</span>
      </>}
    </div>
  );
}

export function CardArtwork({ card, detail = false }: { card: Card; detail?: boolean }) {
  return <ArtworkFrame key={`${card.id}-${card.images?.[0]?.src ?? "missing"}`} card={card} detail={detail} />;
}

export function CardImageDetails({ card }: { card: Card }) {
  const image = card.images?.[0];
  if (!image) return <CardArtwork card={card} detail />;
  const filename = `${(card.code ?? card.id).replace(/[^a-zA-Z0-9_-]/g, "_")}.${image.src.startsWith("data:image/jpeg") ? "jpg" : image.src.startsWith("data:image/webp") || image.src.endsWith(".webp") ? "webp" : "png"}`;
  return (
    <figure className="card-image-details">
      <a href={image.src} download={filename} aria-label={`Scarica immagine originale di ${card.name}`}>
        <CardArtwork card={card} detail />
      </a>
      <figcaption>
        <span className="badge">{image.category === "official-bandai" ? "IMMAGINE UFFICIALE BANDAI" : "IMMAGINE PERSONALE"}</span>
        <p>{image.caption}</p>
        <div className="card-image-links">
          <a className="text-link" href={image.src} download={filename}>Scarica immagine</a>
          <a className="text-link" href={image.sourceUrl} target="_blank" rel="noreferrer">Fonte dell’immagine</a>
        </div>
      </figcaption>
    </figure>
  );
}
