import { useMemo } from "react";

/**
 * Google Maps preview using Maps Embed API.
 * Configure VITE_GOOGLE_MAPS_API_KEY in frontend/.env.
 */
export default function GoogleMapPreview({ query, title = "Location on Google Maps" }) {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
  const src = useMemo(() => {
    if (!query || !apiKey) return "";
    return `https://www.google.com/maps/embed/v1/place?key=${encodeURIComponent(apiKey)}&q=${encodeURIComponent(query)}`;
  }, [query, apiKey]);

  if (!query) return null;
  return (
    <section style={{ marginTop: 18 }}>
      <h3>{title}</h3>
      {src ? (
        <iframe title={title} src={src} width="100%" height="300"
          style={{ border: 0, borderRadius: 12 }} loading="lazy"
          referrerPolicy="no-referrer-when-downgrade" allowFullScreen />
      ) : (
        <p>Google Maps preview ke liye frontend/.env mein VITE_GOOGLE_MAPS_API_KEY add karein.</p>
      )}
      <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`}
        target="_blank" rel="noreferrer">Open in Google Maps</a>
    </section>
  );
}
