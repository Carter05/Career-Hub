"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
// 3D globe, built fresh with globe.gl + three.js (MIT): hexagon-dot countries, company HQs, revenue towers by region,
// animated supply-chain arcs. Every item comes from data/terminal/geo.json, where each entry names its filing.
import { useEffect, useRef, useState } from "react";
import type { Geo } from "@/lib/terminal";
import { CO } from "./bits";

type Layer = "hq" | "revenue" | "supply";

export function GlobeView({ geo }: { geo: Geo }) {
  const el = useRef<HTMLDivElement>(null);
  const globe = useRef<any>(null); // eslint-disable-line @typescript-eslint/no-explicit-any
  const [on, setOn] = useState<Record<Layer, boolean>>({ hq: true, revenue: true, supply: true });
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let dead = false, ro: ResizeObserver | undefined;
    (async () => {
      try {
        const [{ default: Globe }, THREE, topo, world] = await Promise.all([
          import("globe.gl"), import("three"), import("topojson-client"), import("world-atlas/countries-110m.json"),
        ]);
        if (dead || !el.current) return;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const raw = (topo.feature(world.default as any, (world.default as any).objects.countries) as any).features;
        // The 110m outlines contain a few zero-area pieces (e.g. one part of North Korea is a single repeated point), which make the hexagon
        // library throw. Drop any piece whose outer ring has fewer than three distinct corners; every country still shows.
        const real = (poly: number[][][]) => new Set(poly[0].map((c) => c.join(","))).size >= 3;
        const countries = raw.map((f: any) => f.geometry?.type === "MultiPolygon" ? { ...f, geometry: { ...f.geometry, coordinates: f.geometry.coordinates.filter(real) } } : f)
          .filter((f: any) => f.geometry && (f.geometry.type !== "Polygon" || real(f.geometry.coordinates)));
        const g = new Globe(el.current, { rendererConfig: { antialias: true, alpha: true } })
          .backgroundColor("rgba(0,0,0,0)")
          .showAtmosphere(true).atmosphereColor("#22D3EE").atmosphereAltitude(0.18)
          .globeMaterial(new THREE.MeshPhongMaterial({ color: "#081326", emissive: "#04101F", shininess: 8 }))
          .hexPolygonsData(countries).hexPolygonResolution(3).hexPolygonMargin(0.35).hexPolygonUseDots(true)
          .hexPolygonColor(() => "rgba(110,160,230,0.55)")
          .pointOfView({ lat: 26, lng: -175, altitude: 2.4 });
        g.controls().autoRotate = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        g.controls().autoRotateSpeed = 0.45;
        globe.current = g;
        const fit = () => el.current && g.width(el.current.clientWidth).height(el.current.clientHeight);
        fit(); ro = new ResizeObserver(fit); ro.observe(el.current);
        setOn((s) => ({ ...s })); // trigger the layer effect now the globe exists
      } catch (e) { setErr(String(e)); }
    })();
    return () => { dead = true; ro?.disconnect(); globe.current?._destructor?.(); globe.current = null; };
  }, []);

  useEffect(() => {
    const g = globe.current;
    if (!g) return;
    const hqOf = (t: string) => geo.hq.find((h) => h.ticker === t);
    const maxRev = Math.max(...geo.revenue_by_region.flatMap((r) => (r.regions ?? []).map((x) => x.value)), 1);
    const towers = on.revenue ? geo.revenue_by_region.flatMap((r) => (r.regions ?? []).filter((x) => x.lat != null)
      .map((x) => ({ lat: x.lat! + (r.ticker === "UBER" ? -2.5 : 2.5), lng: x.lng!, alt: 0.05 + 0.55 * (x.value / maxRev), color: CO[r.ticker], r: 0.9,
        label: `<b>${r.ticker}</b> ${x.name}<br/>US$${(x.value / 1000).toFixed(1)}bn · ${r.period}<br/><span style="opacity:.7">${r.basis}</span>` }))) : [];
    const hqs = on.hq ? geo.hq.map((h) => ({ lat: h.lat, lng: h.lng, alt: 0.02, color: "#E8F4FF", r: 0.55, label: `<b>${h.label}</b><br/>Headquarters` })) : [];
    g.pointsData([...towers, ...hqs]).pointLat("lat").pointLng("lng").pointAltitude("alt").pointColor("color").pointRadius("r").pointLabel("label").pointsMerge(false);
    g.ringsData(on.hq ? geo.hq : []).ringLat("lat").ringLng("lng").ringColor(() => (t: number) => `rgba(34,211,238,${1 - t})`).ringMaxRadius(4).ringPropagationSpeed(1.6).ringRepeatPeriod(1400);
    const arcs = on.supply ? geo.supply_chain.map((s) => { const h = hqOf(s.from)!; return { startLat: h.lat, startLng: h.lng, endLat: s.lat, endLng: s.lng, color: [CO[s.from] ?? "#22D3EE", "#22D3EE"],
      label: `<b>${s.from} ← ${s.to}</b><br/>${s.role} · ${s.place}` }; }) : [];
    g.arcsData(arcs).arcColor("color").arcLabel("label").arcStroke(0.45).arcAltitudeAutoScale(0.45)
      .arcDashLength(0.35).arcDashGap(0.18).arcDashAnimateTime(2600);
    g.labelsData(on.supply ? geo.supply_chain : []).labelLat("lat").labelLng("lng").labelText("to").labelSize(0.9).labelDotRadius(0.25)
      .labelColor(() => "rgba(220,230,255,0.85)").labelResolution(2);
  }, [on, geo]);

  return (
    <div className="relative">
      <div className="absolute left-3 top-3 z-10 flex flex-wrap gap-3 rounded-md px-3 py-2" style={{ background: "#060A13cc", border: "1px solid var(--t-line)" }} role="group" aria-label="Globe layers">
        {([["hq", "Headquarters"], ["revenue", "Revenue by region"], ["supply", "Supply chain"]] as [Layer, string][]).map(([k, l]) => (
          <label key={k} className="mono flex cursor-pointer items-center gap-1.5 text-[12px]"><input type="checkbox" checked={on[k]} onChange={() => setOn((s) => ({ ...s, [k]: !s[k] }))} />{l}</label>
        ))}
      </div>
      <div className="absolute bottom-3 left-3 z-10 flex gap-3 text-[11.5px]">
        {Object.entries(CO).map(([t, c]) => <span key={t} className="mono flex items-center gap-1.5"><i className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: c }} />{t}</span>)}
      </div>
      <div ref={el} className="h-[560px] w-full cursor-grab active:cursor-grabbing" role="img" aria-label="Interactive globe; the same data is listed in the tables beside it" />
      {err && <p className="p-4 down">The globe needs WebGL, which this browser did not provide. The tables list the same data.</p>}
    </div>
  );
}
