// pages/MapView.js - real OpenStreetMap (Leaflet): colour-coded markers, popups, fit-to-issues
import React, { useState, useEffect, useMemo } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "../utils/leafletFix";
import { issuesAPI } from "../utils/api";
import { CATEGORIES } from "../utils/constants";
import { getMarkerColor, getCategoryColor, getStatusColor } from "../utils/helpers";
import StatusIcon from "../components/common/StatusIcon";
import PriorityBadge from "../components/common/PriorityBadge";
import { MapSkeleton } from "../components/common/Skeleton";

const iconFor = (issue) => {
  const size = issue.priority === "Critical" ? 34 : issue.priority === "High" ? 30 : 26;
  const ring = issue.status === "Resolved" ? "#16a34a" : "#fff";
  return L.divIcon({
    className: "",
    html: `<div style="width:${size}px;height:${size}px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:${getMarkerColor(issue.category)};border:3px solid ${ring};box-shadow:0 2px 6px rgba(0,0,0,.45);opacity:${issue.status === "Resolved" ? 0.6 : 1}"></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size],
    popupAnchor: [0, -size],
  });
};

function FitBounds({ issues, focus }) {
  const map = useMap();
  useEffect(() => {
    // NOTE: never return a value here - React treats it as the effect's cleanup function
    if (focus) {
      map.setView([focus.latitude, focus.longitude], 16, { animate: false });
    } else if (issues.length) {
      map.fitBounds(issues.map((i) => [i.latitude, i.longitude]), { padding: [40, 40], maxZoom: 15, animate: false });
    }
  }, [issues, focus, map]);
  return null;
}

export default function MapView() {
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState("all");
  const [focus, setFocus] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await issuesAPI.getAll({ limit: 100, sortBy: "priority" });
        if (res.ok) setIssues((await res.json()).issues);
      } catch (e) {
        console.error("Failed to fetch issues for map:", e);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // Only issues with real GPS coordinates go on the map (no fake positions)
  const mapped = useMemo(
    () => issues.filter((i) => Number.isFinite(i.latitude) && Number.isFinite(i.longitude) && (category === "all" || i.category === category)),
    [issues, category]
  );
  const unmapped = issues.length - issues.filter((i) => Number.isFinite(i.latitude) && Number.isFinite(i.longitude)).length;

  if (loading) return <MapSkeleton />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl sm:text-2xl font-bold text-gray-900">Issue Map</h2>
        <span className="text-sm text-gray-600">{mapped.length} on map{unmapped > 0 && ` · ${unmapped} without GPS`}</span>
      </div>

      <div className="bg-white rounded-xl shadow-sm overflow-hidden">
        <div className="p-3 border-b bg-gray-50 flex flex-wrap gap-2">
          {["all", ...CATEGORIES].map((c) => (
            <button key={c} onClick={() => { setCategory(c); setFocus(null); }} aria-pressed={category === c}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs border transition ${category === c ? "bg-blue-600 text-white border-blue-600" : "bg-white text-gray-700 border-gray-300 hover:bg-gray-100"}`}>
              {c !== "all" && <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: getMarkerColor(c) }} />}
              {c === "all" ? "All" : c}
            </button>
          ))}
        </div>

        <div className="map-box">
          <MapContainer center={[30.7333, 76.7794]} zoom={12} style={{ height: "100%", width: "100%" }} scrollWheelZoom>
            <TileLayer attribution='&copy; OpenStreetMap contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            <FitBounds issues={mapped} focus={focus} />
            {mapped.map((issue) => (
              <Marker key={issue.id} position={[issue.latitude, issue.longitude]} icon={iconFor(issue)}>
                <Popup>
                  <div className="space-y-2" style={{ minWidth: 190 }}>
                    <p className="font-semibold text-gray-900">{issue.title}</p>
                    <div className="flex flex-wrap gap-1">
                      <PriorityBadge priority={issue.priority} score={issue.priorityScore} />
                      <span className={`px-2 py-0.5 rounded text-xs ${getStatusColor(issue.status)}`}>{issue.status}</span>
                      <span className={`px-2 py-0.5 rounded text-xs ${getCategoryColor(issue.category)}`}>{issue.category}</span>
                    </div>
                    <p className="text-xs text-gray-600">{issue.location}</p>
                    <p className="text-xs text-gray-500">{issue.voteCount} votes</p>
                  </div>
                </Popup>
              </Marker>
            ))}
          </MapContainer>
        </div>
        <p className="p-3 text-xs text-gray-500 text-center bg-gray-50 border-t">Bigger pins = higher AI priority · green ring = resolved</p>
      </div>

      <div className="bg-white rounded-xl shadow-sm p-4 sm:p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">All Issues</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {issues.map((issue) => {
            const hasGps = Number.isFinite(issue.latitude) && Number.isFinite(issue.longitude);
            return (
              <button key={issue.id} disabled={!hasGps} onClick={() => { setCategory("all"); setFocus(issue); window.scrollTo({ top: 0, behavior: "smooth" }); }}
                className="text-left flex items-center justify-between gap-2 p-3 border rounded-lg hover:bg-gray-50 disabled:opacity-60 disabled:cursor-default">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: getMarkerColor(issue.category) }} />
                  <div className="min-w-0">
                    <p className="font-medium text-gray-900 text-sm truncate">{issue.title}</p>
                    <p className="text-xs text-gray-600 truncate">{hasGps ? issue.location : "No GPS pin - not shown on map"}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <span className="text-xs text-gray-500">{issue.voteCount}</span>
                  <StatusIcon status={issue.status} />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
