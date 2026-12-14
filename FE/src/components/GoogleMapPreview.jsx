
import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

export default function GoogleMapPreview({
  query,
  title = "Hospital and nearby donor locations",
  donors = [],
  userCoordinates = null,
  radiusKm = 10,
}) {
  const mapElement = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef([]);
  const hospitalMarkerRef = useRef(null);
  const userMarkerRef = useRef(null);
  const radiusRef = useRef(null);

  // Create map once
  useEffect(() => {
    if (!mapElement.current || mapRef.current) return;

    const map = L.map(mapElement.current, {
      zoomControl: true,
      scrollWheelZoom: true,
    }).setView([20.5937, 78.9629], 5);

    L.tileLayer(
      "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        maxZoom: 19,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }
    ).addTo(map);

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Hospital / search location
  useEffect(() => {
    const map = mapRef.current;

    if (!map) return;

    let cancelled = false;

    if (hospitalMarkerRef.current) {
      map.removeLayer(hospitalMarkerRef.current);
      hospitalMarkerRef.current = null;
    }

    if (!query) return;

    async function findHospital() {
      try {
        const url =
          `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`;

        const response = await fetch(url, {
          headers: {
            "Accept-Language": "en",
          },
        });

        if (!response.ok) {
          throw new Error("Location search failed");
        }

        const results = await response.json();

        if (cancelled || !results.length) return;

        const place = results[0];

        const lat = Number(place.lat);
        const lng = Number(place.lon);

        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

        const hospitalIcon = L.divIcon({
          className: "bloodconnect-map-icon",
          html: `
            <div style="
              background:#c62828;
              color:white;
              width:36px;
              height:36px;
              border-radius:50%;
              display:flex;
              align-items:center;
              justify-content:center;
              font-weight:bold;
              font-size:15px;
              border:3px solid white;
              box-shadow:0 2px 8px #777;
            ">H</div>
          `,
          iconSize: [36, 36],
          iconAnchor: [18, 18],
        });

        hospitalMarkerRef.current = L.marker(
          [lat, lng],
          { icon: hospitalIcon }
        )
          .addTo(map)
          .bindPopup("<b>Hospital / Search Location</b>");

        if (!userCoordinates) {
          map.setView([lat, lng], 13);
        }
      } catch (error) {
        console.error("Hospital location error:", error);
      }
    }

    findHospital();

    return () => {
      cancelled = true;
    };
  }, [query, userCoordinates]);

  // User GPS location and radius circle
  useEffect(() => {
    const map = mapRef.current;

    if (!map) return;

    if (radiusRef.current) {
      map.removeLayer(radiusRef.current);
      radiusRef.current = null;
    }

    if (userMarkerRef.current) {
      map.removeLayer(userMarkerRef.current);
      userMarkerRef.current = null;
    }

    if (!userCoordinates) return;

    const lat = Number(userCoordinates.lat);
    const lng = Number(userCoordinates.lng);

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

    const userIcon = L.divIcon({
      className: "bloodconnect-map-icon",
      html: `
        <div style="
          background:#2563eb;
          color:white;
          width:38px;
          height:38px;
          border-radius:50%;
          display:flex;
          align-items:center;
          justify-content:center;
          border:3px solid white;
          box-shadow:0 2px 8px #777;
          font-size:17px;
        ">📍</div>
      `,
      iconSize: [38, 38],
      iconAnchor: [19, 19],
    });

    userMarkerRef.current = L.marker(
      [lat, lng],
      { icon: userIcon }
    )
      .addTo(map)
      .bindPopup("<b>Your Current Location</b>");

    radiusRef.current = L.circle([lat, lng], {
      radius: Number(radiusKm) * 1000,
      color: "#2563eb",
      fillColor: "#2563eb",
      fillOpacity: 0.08,
      weight: 2,
    }).addTo(map);

    map.setView([lat, lng], 11);

  }, [userCoordinates, radiusKm]);

  // Registered donor markers
  useEffect(() => {
    const map = mapRef.current;

    if (!map) return;

    markersRef.current.forEach((marker) => {
      map.removeLayer(marker);
    });

    markersRef.current = [];

    donors.forEach((donor) => {
      const coords = donor.locationCoordinates?.coordinates;

      if (!Array.isArray(coords) || coords.length !== 2) return;

      // MongoDB GeoJSON uses [longitude, latitude]
      const lat = Number(coords[1]);
      const lng = Number(coords[0]);

      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

      const bloodGroup = String(donor.bloodGroup || "D")
        .replace(/[&<>"']/g, "");

      const donorIcon = L.divIcon({
        className: "bloodconnect-map-icon",
        html: `
          <div style="
            background:#c62828;
            color:white;
            min-width:38px;
            height:38px;
            padding:0 5px;
            border-radius:50%;
            display:flex;
            align-items:center;
            justify-content:center;
            font-size:12px;
            font-weight:bold;
            border:3px solid white;
            box-shadow:0 2px 8px #777;
          ">${bloodGroup}</div>
        `,
        iconSize: [42, 42],
        iconAnchor: [21, 21],
      });

      const marker = L.marker(
        [lat, lng],
        { icon: donorIcon }
      ).addTo(map);

      const popup = document.createElement("div");

      const heading = document.createElement("strong");
      heading.textContent = donor.name || "Blood Donor";

      const group = document.createElement("p");
      group.textContent = `Blood Group: ${donor.bloodGroup || "Unknown"}`;

      const location = document.createElement("p");
      location.textContent = `Location: ${donor.location || "Unknown"}`;

      popup.append(heading, group, location);

      if (
        donor.distanceKm !== undefined &&
        Number.isFinite(Number(donor.distanceKm))
      ) {
        const distance = document.createElement("p");
        distance.textContent = `${Number(donor.distanceKm)} km away`;
        popup.appendChild(distance);
      }

      if (userCoordinates) {
        const link = document.createElement("a");

        link.textContent = "Get Driving Directions";
        link.target = "_blank";
        link.rel = "noopener noreferrer";

        link.href =
          `https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=${Number(userCoordinates.lat)},${Number(userCoordinates.lng)};${lat},${lng}`;

        popup.appendChild(link);
      }

      marker.bindPopup(popup);

      markersRef.current.push(marker);
    });

  }, [donors, userCoordinates]);

  return (
    <section style={{ marginTop: 18 }}>
      <h3>{title}</h3>

      <div
        ref={mapElement}
        role="region"
        aria-label="Interactive map showing hospitals and blood donors"
        style={{
          width: "100%",
          height: 420,
          borderRadius: 12,
          overflow: "hidden",
          background: "#eef2f7",
          zIndex: 1,
        }}
      />

      <div
        style={{
          display: "flex",
          gap: 18,
          flexWrap: "wrap",
          marginTop: 12,
          fontSize: 13,
          color: "#475569",
        }}
      >
        <span>🔴 Registered Donor</span>
        <span>🔵 Your Location</span>
        <span>🔴 H = Hospital</span>
      </div>

      <p style={{ fontSize: 13, color: "#64748b" }}>
        Donor markers appear for registered donors who shared
        GPS coordinates. Select a marker to view donor details
        and driving directions. The blue circle represents
        your selected search radius.
      </p>

      {query && (
        <a
          href={`https://www.openstreetmap.org/search?query=${encodeURIComponent(query)}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          Open location in OpenStreetMap
        </a>
      )}
    </section>
  );
}
