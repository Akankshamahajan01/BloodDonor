import { useEffect, useRef, useState } from "react";

export default function GoogleMapPreview({ query, title = "Nearby donors map", donors = [], userCoordinates = null, radiusKm = 10 }) {
  const mapElement = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef([]);
  const hospitalMarkerRef = useRef(null);
  const radiusRef = useRef(null);
  const directionsRef = useRef(null);
  const [mapError, setMapError] = useState("");
  const [mapReadyVersion, setMapReadyVersion] = useState(0);

  useEffect(() => {
    const key = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
    if (!key || !mapElement.current) {
      setMapError("Google Maps API key missing. Add VITE_GOOGLE_MAPS_API_KEY to frontend/.env.");
      return undefined;
    }
    let cancelled = false;
    let initialized = false;
    const callbackName = "__bloodConnectGoogleMapsReady";
    const initialize = () => {
      if (cancelled || initialized || !window.google?.maps || !mapElement.current) return;
      initialized = true;
      const map = new window.google.maps.Map(mapElement.current, {
        center: { lat: 20.5937, lng: 78.9629 }, zoom: 5,
        mapTypeControl: false, streetViewControl: false, fullscreenControl: true,
      });
      mapRef.current = map;
      directionsRef.current = new window.google.maps.DirectionsRenderer({ map, suppressMarkers: true });
      setMapError("");
      setMapReadyVersion((version) => version + 1);
    };

    if (window.google?.maps) initialize();
    else {
      const existingScript = document.querySelector('script[data-bloodconnect-google-maps="true"]');
      if (existingScript) {
        existingScript.addEventListener("load", initialize, { once: true });
        existingScript.addEventListener("error", () => {
          if (!cancelled) setMapError("Google Maps failed to load. Check API key, billing and Maps JavaScript API.");
        }, { once: true });
      } else {
        window[callbackName] = initialize;
        const script = document.createElement("script");
        script.dataset.bloodconnectGoogleMaps = "true";
        script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&callback=${callbackName}`;
        script.async = true;
        script.defer = true;
        script.onerror = () => {
          if (!cancelled) setMapError("Google Maps failed to load. Check API key, billing and Maps JavaScript API.");
        };
        document.head.appendChild(script);
      }
    }
    return () => {
      cancelled = true;
      if (window[callbackName] === initialize) delete window[callbackName];
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !window.google?.maps) return;
    if (hospitalMarkerRef.current) {
      hospitalMarkerRef.current.setMap(null);
      hospitalMarkerRef.current = null;
    }
    if (!query) return undefined;
    let active = true;
    new window.google.maps.Geocoder().geocode({ address: query }, (results, status) => {
      if (!active || status !== "OK" || !results?.[0]) return;
      const place = results[0].geometry.location;
      hospitalMarkerRef.current = new window.google.maps.Marker({
        map, position: place, title: "Hospital / search location", label: "H",
      });
      if (!userCoordinates) { map.setCenter(place); map.setZoom(12); }
    });
    return () => { active = false; };
  }, [query, mapReadyVersion, userCoordinates]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !window.google?.maps) return;
    markersRef.current.forEach((marker) => marker.setMap(null));
    markersRef.current = [];
    if (radiusRef.current) { radiusRef.current.setMap(null); radiusRef.current = null; }

    if (userCoordinates) {
      const center = { lat: Number(userCoordinates.lat), lng: Number(userCoordinates.lng) };
      if (Number.isFinite(center.lat) && Number.isFinite(center.lng)) {
        radiusRef.current = new window.google.maps.Circle({
          map, center, radius: Number(radiusKm) * 1000,
          fillColor: "#2563eb", fillOpacity: 0.08,
          strokeColor: "#2563eb", strokeOpacity: 0.65, strokeWeight: 1,
        });
        map.setCenter(center);
        map.setZoom(11);
      }
    }

    donors.forEach((donor) => {
      const coords = donor.locationCoordinates?.coordinates;
      if (!Array.isArray(coords) || coords.length !== 2) return;
      const position = { lat: Number(coords[1]), lng: Number(coords[0]) };
      if (!Number.isFinite(position.lat) || !Number.isFinite(position.lng)) return;
      const marker = new window.google.maps.Marker({
        map, position, title: donor.name || "Blood donor", label: donor.bloodGroup || "D",
      });
      const safeText = (value) => String(value || "").replace(/[&<>"']/g, (character) => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
      })[character]);
      const info = new window.google.maps.InfoWindow({
        content: `<div><strong>${safeText(donor.name || "Blood donor")}</strong><br/>${safeText(donor.bloodGroup)}<br/>${safeText(donor.location)}${Number.isFinite(Number(donor.distanceKm)) ? `<br/>${Number(donor.distanceKm)} km away` : ""}</div>`,
      });
      marker.addListener("click", () => {
        info.open({ map, anchor: marker });
        if (userCoordinates && window.google.maps.DirectionsService) {
          new window.google.maps.DirectionsService().route({
            origin: { lat: Number(userCoordinates.lat), lng: Number(userCoordinates.lng) },
            destination: position, travelMode: window.google.maps.TravelMode.DRIVING,
          }, (result, status) => {
            if (status === "OK") directionsRef.current?.setDirections(result);
          });
        }
      });
      markersRef.current.push(marker);
    });
  }, [donors, userCoordinates, radiusKm, mapReadyVersion]);

  return (
    <section style={{ marginTop: 18 }}>
      <h3>{title}</h3>
      {mapError && <p role="status" style={{ color: "#b45309" }}>{mapError}</p>}
      <div ref={mapElement} role="region" aria-label="Interactive map showing hospital and donor locations"
        style={{ width: "100%", height: 360, borderRadius: 12, background: "#eef2f7" }} />
      <p style={{ fontSize: 13, color: "#64748b" }}>
        Donor markers appear for registered donors who shared GPS coordinates.
        Select a marker to view donor details and driving directions from your GPS location.
        A circle shows your selected search radius.
      </p>
      {query && <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`} target="_blank" rel="noreferrer">Open location in Google Maps</a>}
    </section>
  );
}
