// utils/leafletFix.js
// Leaflet 1.9 bug: a mouse-wheel zoom (debounced) or a zoom animation can finish AFTER the map was
// removed (e.g. you scroll over the map and switch tab, or React remounts it). The callback then reads
// the destroyed map pane and throws "Cannot read properties of undefined (reading '_leaflet_pos')".
// These guards turn such late callbacks into no-ops.
import L from "leaflet";

let patched = false;

export function patchLeaflet() {
  if (patched) return;
  patched = true;

  const wheel = L.Map.ScrollWheelZoom && L.Map.ScrollWheelZoom.prototype;
  if (wheel && wheel._performZoom) {
    const original = wheel._performZoom;
    wheel._performZoom = function (...args) {
      if (!this._map || !this._map._mapPane) return;
      return original.apply(this, args);
    };
  }

  for (const name of ["_onZoomTransitionEnd", "_move", "_resetView", "_stop"]) {
    const original = L.Map.prototype[name];
    if (typeof original !== "function") continue;
    L.Map.prototype[name] = function (...args) {
      if (!this._mapPane) return this;
      return original.apply(this, args);
    };
  }
}

patchLeaflet();
