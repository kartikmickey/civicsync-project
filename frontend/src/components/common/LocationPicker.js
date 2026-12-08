// components/common/LocationPicker.js - tap/click the real map to drop a pin
import React from "react";
import { MapContainer, TileLayer, Marker, useMapEvents, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "../../utils/leafletFix";

const pin = L.divIcon({
  className: "",
  html: '<div style="width:22px;height:22px;border-radius:50%;background:#2563eb;border:3px solid #fff;box-shadow:0 1px 6px rgba(0,0,0,.5)"></div>',
  iconSize: [22, 22],
  iconAnchor: [11, 11],
});

function Clicks({ onPick }) {
  useMapEvents({ click: (e) => onPick(e.latlng.lat, e.latlng.lng) });
  return null;
}

function Recenter({ lat, lng }) {
  const map = useMap();
  React.useEffect(() => {
    if (lat != null && lng != null) map.setView([lat, lng], Math.max(map.getZoom(), 16), { animate: false });
  }, [lat, lng, map]);
  return null;
}

export default function LocationPicker({ latitude, longitude, onPick }) {
  const has = latitude != null && longitude != null;
  const center = has ? [Number(latitude), Number(longitude)] : [30.7333, 76.7794];
  return (
    <div className="rounded-lg overflow-hidden border border-gray-300" style={{ height: 240 }}>
      <MapContainer center={center} zoom={has ? 16 : 12} style={{ height: "100%", width: "100%" }}>
        <TileLayer attribution='&copy; OpenStreetMap contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <Clicks onPick={onPick} />
        {has && <Marker position={center} icon={pin} />}
        {has && <Recenter lat={Number(latitude)} lng={Number(longitude)} />}
      </MapContainer>
    </div>
  );
}
