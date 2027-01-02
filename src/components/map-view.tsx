"use client";

import type { FeatureCollection } from "geojson";
import * as maplibregl from "maplibre-gl";
import type { Map as MLMap, Marker } from "maplibre-gl";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { BusLine, LngLat } from "@/lib/domain";
import { MotionModel } from "@/lib/motion";
import { isMobileViewport as isMobile, sheet } from "./sheet-store";
import { requestLocation } from "./location-store";
import { useSettings } from "./settings-store";
import { mapActions } from "./ui-store";
import { useTransit } from "./transit-context";
import { asset, stopHref, useDetail } from "@/lib/routes";

// MapLibre 6 loads its worker from a separate file; it is served from /maplibre/ (see
// scripts/copy-maplibre-worker.mjs). The version query busts caches when the library updates.
maplibregl.setWorkerUrl(asset(`/maplibre/maplibre-gl-worker.js?v=${maplibregl.getVersion()}`));

/** Free vector tiles built from OpenStreetMap, no key needed. */
const STYLE = process.env.NEXT_PUBLIC_MAP_STYLE ?? "https://tiles.openfreemap.org/styles/positron";
/** Touch radius around a tap that still counts as tapping a stop (a fingertip is ~44 px). */
const STOP_HIT_PX = 26;

/**
 * Quiet the base map so the bus lines lead: paper ground, white streets, soft water and parks,
 * Spanish names, no road shields. Only touches layers that exist, so another style still works.
 */
const LIGHT: Record<string, Record<string, string>> = {
  background: { "background-color": "#eef0ec" },
  landuse_residential: { "fill-color": "#eef0ec" },
  park: { "fill-color": "#e2e8de" },
  landcover_wood: { "fill-color": "#dfe6db" },
  water: { "fill-color": "#cdd8e1" },
  waterway: { "line-color": "#c6d2dc" },
  building: { "fill-color": "#e5e7e2", "fill-outline-color": "#d9dcd6" },
  highway_path: { "line-color": "#f7f8f5" },
  highway_minor: { "line-color": "#ffffff" },
  highway_major_casing: { "line-color": "#e1e4de" },
  highway_major_inner: { "line-color": "#ffffff" },
  highway_motorway_casing: { "line-color": "#dcdfd9" },
  highway_motorway_inner: { "line-color": "#ffffff" },
  railway: { "line-color": "#d9dcd6" },
  railway_transit: { "line-color": "#d9dcd6" },
  "highway-name-minor": { "text-color": "#8a9096" },
  "highway-name-major": { "text-color": "#7a8087" },
  water_name_line_label: { "text-color": "#7b8c9c" },
  water_name_point_label: { "text-color": "#7b8c9c" },
  label_village: { "text-color": "#4a5056" },
  label_town: { "text-color": "#4a5056" },
  label_city: { "text-color": "#1c2023" },
  label_other: { "text-color": "#6b7177" },
};

/** The same map at night: near-black ground, streets a step lighter, labels in grey. */
const DARK: Record<string, Record<string, string>> = {
  background: { "background-color": "#0f1216" },
  landuse_residential: { "fill-color": "#12161b" },
  park: { "fill-color": "#142019" },
  landcover_wood: { "fill-color": "#13201a" },
  water: { "fill-color": "#16232f" },
  waterway: { "line-color": "#1b2a38" },
  building: { "fill-color": "#181d23", "fill-outline-color": "#20262d" },
  highway_path: { "line-color": "#1d2228" },
  highway_minor: { "line-color": "#23292f" },
  highway_major_casing: { "line-color": "#1a1f25" },
  highway_major_inner: { "line-color": "#2b3239" },
  highway_motorway_casing: { "line-color": "#1a1f25" },
  highway_motorway_inner: { "line-color": "#323a42" },
  railway: { "line-color": "#262c33" },
  railway_transit: { "line-color": "#262c33" },
  "highway-name-minor": { "text-color": "#7d858e" },
  "highway-name-major": { "text-color": "#8a929b" },
  water_name_line_label: { "text-color": "#6f8296" },
  water_name_point_label: { "text-color": "#6f8296" },
  label_village: { "text-color": "#a7afb7" },
  label_town: { "text-color": "#a7afb7" },
  label_city: { "text-color": "#e6eaee" },
  label_other: { "text-color": "#8e969f" },
};

function refineBaseMap(map: maplibregl.Map, dark = false) {
  const paint = dark ? DARK : LIGHT;
  for (const [id, props] of Object.entries(paint)) {
    if (!map.getLayer(id)) continue;
    for (const [k, v] of Object.entries(props)) map.setPaintProperty(id, k as keyof maplibregl.AllPaintProperties, v);
  }
  const hide = ["highway-shield-non-us", "highway-shield-us-interstate", "road_shield_us", "highway-name-path", "airport"];
  for (const id of hide) if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", "none");
  // Spanish names where OpenStreetMap has them ("río Ebro", not "Ebro river").
  for (const layer of map.getStyle().layers ?? []) {
    if (layer.type === "symbol" && layer.id !== "stops-label") {
      map.setPaintProperty(layer.id, "text-halo-color", dark ? "rgba(15, 18, 22, 0.85)" : "rgba(255, 255, 255, 0.8)");
    }
    if (layer.type !== "symbol" || !layer.layout || !("text-field" in layer.layout)) continue;
    if (JSON.stringify(layer.layout["text-field"]).includes("name")) {
      map.setLayoutProperty(layer.id, "text-field", ["coalesce", ["get", "name:es"], ["get", "name"]]);
    }
  }
}
const LOGRONO: LngLat = [-2.4449, 42.4627];

/**
 * Colour-blind mode: a dash pattern per line (in line widths) so lines that share a hue for some
 * eyes (green 1 and red 4, blue 9 and purple 3) still look different, plus the number on the line.
 */
const CVD_PATTERNS: number[][] = [
  [1, 0],
  [3, 1.4],
  [0.4, 1.6],
  [5, 1.2, 0.4, 1.2],
  [1.6, 1.6],
  [6, 2],
  [3, 1, 0.4, 1, 0.4, 1],
  [2.2, 0.8],
  [0.4, 1, 3, 1],
  [8, 1.5],
];

function widthExpr(scale: number, focus?: maplibregl.ExpressionSpecification): maplibregl.ExpressionSpecification {
  if (focus) {
    return ["interpolate", ["linear"], ["zoom"], 11, ["case", focus, 2.4 * scale, 1 * scale], 16, ["case", focus, 5.5 * scale, 2.6 * scale]];
  }
  return ["interpolate", ["linear"], ["zoom"], 11, 1 * scale, 13, 1.6 * scale, 16, 3.2 * scale];
}

function isPale(hex: string): boolean {
  const m = hex.replace("#", "").match(/^([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (!m) return false;
  const [r, g, b] = m.slice(1).map((x) => parseInt(x, 16));
  return 0.299 * r + 0.587 * g + 0.114 * b > 200;
}

function routeFeatures(lines: BusLine[]): FeatureCollection {
  return {
    type: "FeatureCollection",
    features: lines.flatMap((l) =>
      l.directions.map((d) => ({
        type: "Feature" as const,
        properties: {
          lineId: l.id,
          code: l.code,
          // Colour-blind mode: each line gets its own dash pattern (by its order in the network).
          pattern: lines.indexOf(l) % CVD_PATTERNS.length,
          dir: d.id,
          colour: l.colour.official,
          night: l.isNight,
          // Pale lines (yellow 2, 11) vanish on a light map: they get a soft dark edge instead.
          casing: isPale(l.colour.official) ? "rgba(28, 32, 35, 0.32)" : "#f6f7f4",
        },
        geometry: { type: "LineString" as const, coordinates: d.shape },
      })),
    ),
  };
}

function bounds(points: LngLat[]): maplibregl.LngLatBounds | null {
  if (points.length === 0) return null;
  const b = new maplibregl.LngLatBounds(points[0], points[0]);
  for (const p of points) b.extend(p);
  return b;
}

/** Width of the desktop panel (--sidebar in globals.css). */
const SIDEBAR_PX = 400;

/** Frame things in the part of the map the person can actually see. */
function padding() {
  // Desktop: the panel floats over the left of the map, so frame things to its right.
  if (!isMobile()) return { top: 64, bottom: 64, left: SIDEBAR_PX + 16 + 48, right: 64 };
  const bottom = Math.min(window.innerHeight * 0.75, sheet.height + 24);
  return { top: 88, bottom: Math.round(bottom), left: 28, right: 28 };
}

/** Dark when chosen in Ajustes, or when "auto" and the phone is in dark mode. */
function prefersDark(): boolean {
  if (typeof window === "undefined") return false;
  const forced = document.documentElement.dataset.theme;
  if (forced) return forced === "dark";
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

/** Our own layers' colours for each theme (routes, stops, stop names). */
function paintOwnLayers(map: maplibregl.Map, dark: boolean) {
  if (!map.getLayer("route-casing")) return;
  map.setPaintProperty("route-casing", "line-color", dark ? "#0f1216" : ["get", "casing"]);
  map.setPaintProperty("stops-dot", "circle-color", dark ? "#e9edf1" : "#ffffff");
  map.setPaintProperty("stops-dot", "circle-stroke-color", dark ? "rgba(10, 12, 15, 0.85)" : "rgba(28, 32, 35, 0.7)");
  map.setPaintProperty("stops-label", "text-color", dark ? "#e6eaee" : "#1c2023");
  map.setPaintProperty("stops-label", "text-halo-color", dark ? "#0f1216" : "#ffffff");
  map.setPaintProperty("stop-selected", "circle-color", dark ? "#0f1216" : "#ffffff");
  map.setPaintProperty("stop-selected", "circle-stroke-color", dark ? "#8c9bff" : "#2e47e8");
}

export function MapView() {
  const { cvd, theme } = useSettings();
  const colourBlind = cvd !== "off";
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const markers = useRef(new Map<string, { marker: Marker; el: HTMLDivElement }>());
  const motion = useRef<MotionModel | null>(null);
  const frame = useRef<number | null>(null);
  const [ready, setReady] = useState(false);
  // Goes up when the layout switches (unfolding, turning): the open stop or line is framed again.
  const [layout, setLayout] = useState(0);
  const router = useRouter();
  const {
    network,
    lineById,
    stopById,
    vehicles,
    hiddenLines,
    selectedVehicleId,
    selectVehicle,
    lineDirection,
    vehiclesUpdatedAt,
    mode,
  } = useTransit();
  const vehiclesRef = useRef(vehicles);
  vehiclesRef.current = vehicles;

  const detail = useDetail();
  const selectedLineId = detail.kind === "line" ? detail.id : null;
  const selectedStopId = detail.kind === "stop" ? detail.id : null;

  // Create the map once.
  useEffect(() => {
    if (!container.current) return;
    const map = new maplibregl.Map({
      container: container.current,
      style: STYLE,
      center: LOGRONO,
      zoom: 13,
      minZoom: 11,
      maxBounds: [
        [-2.75, 42.33],
        [-2.2, 42.6],
      ],
      attributionControl: false,
      cooperativeGestures: false,
      locale: {
        "GeolocateControl.FindMyLocation": "Mostrar mi ubicación",
        "GeolocateControl.LocationNotAvailable": "Ubicación no disponible",
        "NavigationControl.ZoomIn": "Acercar",
        "NavigationControl.ZoomOut": "Alejar",
        "NavigationControl.ResetBearing": "Orientar al norte",
        "AttributionControl.ToggleAttribution": "Créditos del mapa",
        "Marker.Title": "Marcador",
      },
      // Pinch-rotating a city bus map only gets people lost.
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
    });
    map.touchZoomRotate.disableRotation();
    // On phones people pinch to zoom: globals.css hides the +/- buttons there. Always added, so they
    // are ready when a folding phone opens into the wide layout.
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    const geolocate = new maplibregl.GeolocateControl({
      positionOptions: { enableHighAccuracy: true },
      trackUserLocation: true,
    });
    map.addControl(geolocate, "top-right");
    // On phones the floating glass button triggers it (MapLibre's own button is hidden there).
    mapActions.locate = () => {
      geolocate.trigger();
      // The same tap also turns on "¿Me da tiempo?" and the nearest stop.
      requestLocation();
    };
    const credit = new maplibregl.AttributionControl({ compact: true });
    const foldCredit = () =>
      container.current?.querySelector(".maplibregl-ctrl-attrib")?.classList.remove("maplibregl-compact-show");
    map.addControl(credit, isMobile() ? "top-right" : "bottom-right");
    // Unfolding or turning the phone switches layout without a reload: the credit moves with it.
    const wide = window.matchMedia("(min-width: 768px)");
    let reframe = 0;
    let settling = 0;
    // Once the sheet has its new height: the map is framed above it.
    const reframeSoon = () => {
      window.clearTimeout(reframe);
      reframe = window.setTimeout(() => setLayout((n) => n + 1), 350);
    };
    const onLayout = () => {
      map.removeControl(credit);
      map.addControl(credit, isMobile() ? "top-right" : "bottom-right");
      foldCredit();
      settling = Date.now() + 4000;
      reframeSoon();
    };
    // Safari's bars keep moving for a moment after folding: frame again with the final size.
    const onResize = () => {
      if (Date.now() < settling) reframeSoon();
    };
    wide.addEventListener("change", onLayout);
    map.on("resize", onResize);
    map.on("load", () => {
      refineBaseMap(map, prefersDark());
      // The compact credit starts unfolded; on a phone that covers the top of the map.
      foldCredit();
      setReady(true);
    });
    mapRef.current = map;
    // Test hook for the automated checks; off in normal builds.
    if (process.env.NEXT_PUBLIC_EXPOSE_MAP) (window as unknown as { __map: maplibregl.Map }).__map = map;
    return () => {
      mapActions.locate = () => {};
      wide.removeEventListener("change", onLayout);
      window.clearTimeout(reframe);
      map.remove();
      mapRef.current = null;
      markers.current.clear();
    };
  }, []);

  // Network layers: routes and stops.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !network) return;
    const stopsData: FeatureCollection = {
      type: "FeatureCollection",
      features: network.stops.map((s) => ({
        type: "Feature",
        properties: { id: s.id, name: s.name },
        geometry: { type: "Point", coordinates: [s.lon, s.lat] },
      })),
    };
    // A fresh network replacing the copy saved on the device only updates the data.
    const existing = map.getSource<maplibregl.GeoJSONSource>("routes");
    if (existing) {
      existing.setData(routeFeatures(network.lines));
      map.getSource<maplibregl.GeoJSONSource>("stops")?.setData(stopsData);
      return;
    }

    // Keep the map on Logroño: the network's extent plus about a kilometre around it, and no
    // zooming out past the point where the whole network fills the screen.
    const net = new maplibregl.LngLatBounds();
    for (const s of network.stops) net.extend([s.lon, s.lat]);
    for (const l of network.lines) for (const d of l.directions) for (const p of d.shape) net.extend(p);
    if (!net.isEmpty()) {
      const padLat = 0.009;
      const padLon = 0.012;
      const box = new maplibregl.LngLatBounds(
        [net.getWest() - padLon, net.getSouth() - padLat],
        [net.getEast() + padLon, net.getNorth() + padLat],
      );
      const fit = map.cameraForBounds(box);
      if (fit?.zoom !== undefined) map.setMinZoom(Math.max(10, fit.zoom - 0.2));
      map.setMaxBounds(box);
    }

    map.addSource("routes", { type: "geojson", data: routeFeatures(network.lines) });
    map.addSource("stops", { type: "geojson", data: stopsData });

    map.addLayer({
      id: "route-casing",
      type: "line",
      source: "routes",
      layout: { "line-join": "round", "line-cap": "round" },
      // A thin paper-coloured edge so crossing lines stay apart without a heavy white halo.
      paint: { "line-color": ["get", "casing"], "line-width": ["interpolate", ["linear"], ["zoom"], 11, 2, 13, 3, 16, 5.4] },
    });
    map.addLayer({
      id: "route-line",
      type: "line",
      source: "routes",
      layout: { "line-join": "round", "line-cap": "round" },
      paint: {
        "line-color": ["get", "colour"],
        "line-width": ["interpolate", ["linear"], ["zoom"], 11, 1, 13, 1.6, 16, 3.2],
        "line-dasharray": ["case", ["get", "night"], ["literal", [2.2, 1.8]], ["literal", [1, 0]]],
      },
    });
    map.addLayer({
      id: "route-labels",
      type: "symbol",
      source: "routes",
      layout: {
        visibility: "none",
        "symbol-placement": "line",
        "symbol-spacing": 220,
        "text-field": ["get", "code"],
        "text-font": ["Noto Sans Bold"],
        "text-size": 12,
        "text-keep-upright": true,
        "text-allow-overlap": false,
      },
      paint: {
        "text-color": ["get", "colour"],
        "text-halo-color": "#1c2023",
        "text-halo-width": 2.2,
      },
    });
    map.addLayer({
      id: "stops-dot",
      type: "circle",
      source: "stops",
      minzoom: 13,
      paint: {
        // Big enough to see and aim at (about 2× the first version); the tap radius is larger still.
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 13, 3, 14.5, 4.5, 16, 6, 18, 8],
        "circle-color": "#ffffff",
        "circle-stroke-color": "rgba(28, 32, 35, 0.7)",
        "circle-stroke-width": ["interpolate", ["linear"], ["zoom"], 13, 1.4, 16, 2, 18, 2.4],
      },
    });
    map.addLayer({
      id: "stops-label",
      type: "symbol",
      source: "stops",
      minzoom: 16,
      layout: {
        "text-field": ["get", "name"],
        "text-size": 12,
        "text-offset": [0, 1.3],
        "text-anchor": "top",
        "text-optional": true,
      },
      paint: { "text-color": "#1c2023", "text-halo-color": "#ffffff", "text-halo-width": 1.5 },
    });
    map.addLayer({
      id: "stop-selected",
      type: "circle",
      source: "stops",
      filter: ["==", ["get", "id"], ""],
      paint: {
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 13, 7, 16, 9, 18, 11],
        "circle-color": "#ffffff",
        "circle-stroke-color": "#2e47e8",
        "circle-stroke-width": 3.5,
      },
    });

    paintOwnLayers(map, prefersDark());

    // Stops are small dots: a tap anywhere within a finger's width picks the closest one.
    const stopNear = (p: maplibregl.Point): string | null => {
      const r = STOP_HIT_PX;
      const hits = map.queryRenderedFeatures(
        [
          [p.x - r, p.y - r],
          [p.x + r, p.y + r],
        ],
        { layers: ["stops-dot"] },
      );
      let best: { id: string; d: number } | null = null;
      for (const f of hits) {
        if (f.geometry.type !== "Point") continue;
        const q = map.project(f.geometry.coordinates as [number, number]);
        const d = Math.hypot(q.x - p.x, q.y - p.y);
        if (d <= r && (!best || d < best.d)) best = { id: String(f.properties?.id), d };
      }
      return best?.id ?? null;
    };
    map.on("mousemove", (e) => {
      map.getCanvas().style.cursor = stopNear(e.point) ? "pointer" : "";
    });
    map.on("click", (e) => {
      const id = stopNear(e.point);
      if (id) {
        router.push(stopHref(id));
        return;
      }
      {
        selectVehicle(null);
        // Tapping the map on a phone means "let me see the map".
        if (isMobile() && sheet.snap !== "hidden") sheet.request("peek");
      }
    });
  }, [ready, network, router, selectVehicle]);

  // Follow the theme live (phone setting or Ajustes), without rebuilding the map.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      refineBaseMap(map, prefersDark());
      paintOwnLayers(map, prefersDark());
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [ready, theme]);

  // Highlight the selected line (and direction) or stop; hide toggled-off lines.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !map.getLayer("route-line")) return;
    const hidden = [...hiddenLines];
    const visible: maplibregl.FilterSpecification = ["!", ["in", ["get", "lineId"], ["literal", hidden]]];
    map.setFilter("route-line", visible);
    map.setFilter("route-casing", visible);

    const line = selectedLineId ? lineById.get(selectedLineId) : undefined;
    if (line) {
      const isFocus: maplibregl.ExpressionSpecification = [
        "all",
        ["==", ["get", "lineId"], line.id],
        ["==", ["get", "dir"], lineDirection],
      ];
      map.setPaintProperty("route-line", "line-opacity", ["case", isFocus, 1, 0.1]);
      map.setPaintProperty("route-casing", "line-opacity", ["case", isFocus, 1, 0]);
      map.setPaintProperty("route-line", "line-width", widthExpr(colourBlind ? 1.6 : 1, isFocus));
      const dir = line.directions.find((d) => d.id === lineDirection) ?? line.directions[0];
      const stopIds = dir?.stopIds ?? [];
      map.setFilter("stops-dot", ["in", ["get", "id"], ["literal", stopIds]]);
      map.setLayerZoomRange("stops-dot", 11, 24);
      const b = bounds(dir?.shape ?? []);
      if (b) map.fitBounds(b, { padding: padding(), maxZoom: 15.5, duration: 600 });
    } else {
      map.setPaintProperty("route-line", "line-opacity", selectedStopId ? 0.5 : 0.85);
      map.setPaintProperty("route-casing", "line-opacity", 1);
      map.setPaintProperty("route-line", "line-width", widthExpr(colourBlind ? 1.6 : 1));
      map.setFilter("stops-dot", null);
      map.setLayerZoomRange("stops-dot", 13, 24);
    }

    map.setFilter("stop-selected", ["==", ["get", "id"], selectedStopId ?? ""]);
    const stop = selectedStopId ? stopById.get(selectedStopId) : undefined;
    if (stop) {
      map.easeTo({
        center: [stop.lon, stop.lat],
        zoom: Math.max(map.getZoom(), 15.5),
        padding: padding(),
        duration: 600,
      });
    }
    // Colour-blind mode: patterns and numbers on the lines.
    map.setPaintProperty(
      "route-line",
      "line-dasharray",
      colourBlind
        ? ([
            "match",
            ["get", "pattern"],
            ...CVD_PATTERNS.flatMap((p, i) => [i, ["literal", p]]),
            ["literal", [1, 0]],
          ] as unknown as maplibregl.ExpressionSpecification)
        : ["case", ["get", "night"], ["literal", [2.2, 1.8]], ["literal", [1, 0]]],
    );
    map.setLayoutProperty("route-labels", "visibility", colourBlind ? "visible" : "none");
    map.setFilter("route-labels", selectedLineId ? ["==", ["get", "lineId"], selectedLineId] : visible);
  }, [ready, selectedLineId, selectedStopId, lineDirection, hiddenLines, lineById, stopById, colourBlind, layout]);

  // Between fixes, live buses advance along their route (see lib/motion.ts for the field test).
  // Not in demo mode (a recording does not move) nor with reduced motion.
  useEffect(() => {
    if (!network || mode !== "live" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      motion.current = null;
      return;
    }
    motion.current = new MotionModel(network.lines, network.stops);
  }, [network, mode]);

  const animate = () => {
    if (frame.current !== null) return;
    const step = () => {
      frame.current = null;
      const m = motion.current;
      if (!m) return;
      const now = performance.now();
      for (const v of vehiclesRef.current) {
        const entry = markers.current.get(v.id);
        const d = entry && m.draw(v, now);
        if (!entry || !d) continue;
        entry.marker.setLngLat(d.lngLat);
        const heading = entry.el.querySelector<HTMLElement>(".heading");
        if (heading && d.bearing !== null) {
          heading.style.display = "";
          heading.style.transform = `rotate(${d.bearing}deg)`;
        }
      }
      if (m.isAnimating(now)) frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  };

  useEffect(() => {
    if (!motion.current || !vehiclesUpdatedAt) return;
    motion.current.update(vehicles, Date.parse(vehiclesUpdatedAt), performance.now());
    // Declared before the marker effect, so new markers are placed with the updated model.
    animate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vehicles, vehiclesUpdatedAt]);

  useEffect(
    () => () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
    },
    [],
  );

  // Vehicles as DOM markers: line badge + heading arrow.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const seen = new Set<string>();
    for (const v of vehicles) {
      const line = lineById.get(v.lineId);
      if (!line) continue;
      seen.add(v.id);
      let entry = markers.current.get(v.id);
      if (!entry) {
        const el = document.createElement("div");
        el.className = "bus-marker";
        el.setAttribute("role", "button");
        el.tabIndex = 0;
        el.innerHTML = `<span class="heading"></span><span class="badge" data-night="${line.isNight}" style="background:${line.colour.fill};color:${line.colour.onFill}">${line.code}</span>`;
        const id = v.id;
        el.addEventListener("click", (e) => {
          e.stopPropagation();
          selectVehicle(id);
        });
        el.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            selectVehicle(id);
          }
        });
        const marker = new maplibregl.Marker({ element: el }).setLngLat([v.lon, v.lat]).addTo(map);
        entry = { marker, el };
        markers.current.set(v.id, entry);
      }
      // A bus the motion model is tracking keeps its estimated position; the loop moves it.
      const drawn = motion.current?.draw(v, performance.now());
      entry.marker.setLngLat(drawn ? drawn.lngLat : [v.lon, v.lat]);
      const { el } = entry;
      el.setAttribute(
        "aria-label",
        `Autobús de la línea ${line.code}${v.state === "stale" ? ", posición sin actualizar" : v.offRoute ? ", fuera de su recorrido" : ""}`,
      );
      // An off-route bus is shown like a stale one: present, but not to be trusted for planning.
      el.dataset.stale = String(v.state === "stale" || v.offRoute);
      el.dataset.selected = String(v.id === selectedVehicleId);
      // On a line page only that line's buses show; the other direction is dimmed.
      const hidden = hiddenLines.has(v.lineId) || (selectedLineId !== null && v.lineId !== selectedLineId);
      const dimmed = selectedLineId !== null && v.direction !== null && v.direction !== lineDirection;
      el.dataset.dimmed = String(dimmed);
      el.style.display = hidden ? "none" : "";
      const heading = el.querySelector<HTMLElement>(".heading");
      const bearing = drawn?.bearing ?? v.bearing;
      if (heading) {
        heading.style.display = bearing === null ? "none" : "";
        heading.style.transform = `rotate(${bearing ?? 0}deg)`;
      }
    }
    for (const [id, entry] of markers.current) {
      if (!seen.has(id)) {
        entry.marker.remove();
        markers.current.delete(id);
      }
    }
  }, [ready, vehicles, lineById, selectedVehicleId, hiddenLines, selectedLineId, lineDirection, selectVehicle]);

  return (
    // MapLibre sets `position: relative` on its container, so the absolute frame is a separate wrapper.
    <div className="absolute inset-0">
      <div ref={container} className="h-full w-full" role="region" aria-label="Mapa de autobuses de Logroño" />
    </div>
  );
}
