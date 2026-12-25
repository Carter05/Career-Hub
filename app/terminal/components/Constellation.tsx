"use client";
// 3D constellation of companies linked by theme and supply chain (3d-force-graph, MIT). Click a company to open it.
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

export type CNode = { id: string; label: string; kind: "company" | "theme" | "supplier"; ticker?: string; covered?: boolean; color: string; val: number };
export type CLink = { source: string; target: string; kind: "theme" | "supply" };

export function Constellation({ nodes, links }: { nodes: CNode[]; links: CLink[] }) {
  const el = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    let dead = false, ro: ResizeObserver | undefined, graph: any; // eslint-disable-line @typescript-eslint/no-explicit-any
    (async () => {
      try {
        const { default: ForceGraph3D } = await import("3d-force-graph");
        if (dead || !el.current) return;
        graph = new ForceGraph3D(el.current, { controlType: "orbit" })
          .backgroundColor("rgba(0,0,0,0)").showNavInfo(false)
          .graphData({ nodes: nodes.map((n) => ({ ...n })), links: links.map((l) => ({ ...l })) })
          .nodeLabel((n: any) => `<b>${n.label}</b><br/><span style="opacity:.7">${n.kind === "company" ? (n.covered ? "Covered · click to open" : "Company") : n.kind}</span>`) // eslint-disable-line @typescript-eslint/no-explicit-any
          .nodeColor("color").nodeVal("val").nodeOpacity(0.95).nodeResolution(20)
          .linkColor((l: any) => (l.kind === "supply" ? "rgba(34,211,238,0.6)" : "rgba(132,148,184,0.35)")) // eslint-disable-line @typescript-eslint/no-explicit-any
          .linkWidth((l: any) => (l.kind === "supply" ? 0.8 : 0.3)) // eslint-disable-line @typescript-eslint/no-explicit-any
          .linkDirectionalParticles((l: any) => (l.kind === "supply" ? 3 : 0)).linkDirectionalParticleWidth(1.6).linkDirectionalParticleSpeed(0.006) // eslint-disable-line @typescript-eslint/no-explicit-any
          .onNodeClick((n: any) => { if (n.covered && n.ticker) router.push(`/terminal/${n.ticker.toLowerCase()}/`); }) // eslint-disable-line @typescript-eslint/no-explicit-any
          .cooldownTicks(120);
        graph.d3Force("charge")?.strength(-90);
        const fit = () => el.current && graph.width(el.current.clientWidth).height(el.current.clientHeight);
        fit(); ro = new ResizeObserver(fit); ro.observe(el.current);
        if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
          let a = 0; const spin = () => { if (dead) return; a += 0.0015; graph.cameraPosition({ x: 260 * Math.sin(a), z: 260 * Math.cos(a) }); requestAnimationFrame(spin); };
          setTimeout(spin, 1500);
        }
      } catch (e) { setErr(String(e)); }
    })();
    return () => { dead = true; ro?.disconnect(); graph?._destructor?.(); };
  }, [nodes, links, router]);
  return (
    <div className="relative">
      <div ref={el} className="h-[560px] w-full" role="img" aria-label="Network of companies, themes and suppliers; the same links are listed beside it" />
      {err && <p className="p-4 down">The constellation needs WebGL, which this browser did not provide. The list beside it has the same links.</p>}
    </div>
  );
}
