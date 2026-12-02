import type { Ref } from "@/lib/data";

/** Ethiopia's border, simplified (lon, lat): enough to place a route, light enough to inline in every tour page. */
const BORDER: [number, number][] = [
  [36.44, 14.42], [37.1, 14.6], [37.9, 14.9], [38.4, 14.42], [39.1, 14.74], [40.0, 14.52], [40.9, 14.1], [41.6, 13.45], [42.35, 12.55],
  [41.8, 11.72], [41.75, 11.1], [42.3, 11.0], [42.9, 11.0], [43.3, 10.3], [43.65, 9.5], [44.0, 9.0], [45.0, 8.4], [46.0, 8.0], [47.9, 8.0],
  [46.5, 6.6], [45.0, 5.05], [44.0, 4.95], [43.0, 4.45], [42.0, 4.05], [41.2, 3.95], [40.8, 4.25], [39.9, 3.85], [39.5, 3.45], [38.7, 3.6],
  [38.1, 3.6], [37.0, 4.4], [36.0, 4.45], [35.9, 4.62], [35.3, 5.45], [34.7, 6.6], [34.0, 7.25], [33.0, 7.85], [33.25, 8.4], [34.1, 8.6],
  [34.1, 9.5], [34.3, 10.6], [34.8, 10.9], [35.3, 12.1], [36.1, 12.7], [36.44, 14.42],
];
const W = 33, E = 48.3, N = 15.2, S = 3.2, K = 40;
const x = (lon: number) => (lon - W) * K;
const y = (lat: number) => (N - lat) * K;
const ADDIS = { name: "Addis Ababa", latitude: 9.03, longitude: 38.74 };

/**
 * The places a tour stays at, in order, joined on a simple map of Ethiopia. Drawn on the server as SVG: no map
 * service, no cookies, nothing to load. Places without a map point are left out; one place shows as a single pin.
 */
export function RouteMap({ stops, title, addisLabel }: { stops: Ref[]; title: string; addisLabel: string }) {
  const points = stops.filter((r) => r.latitude != null && r.longitude != null)
    .filter((r, i, all) => i === 0 || all[i - 1]!.slug !== r.slug)
    .map((r) => ({ name: r.name, slug: r.slug, cx: x(Number(r.longitude)), cy: y(Number(r.latitude)) }));
  if (points.length === 0) return null;
  const unique = points.filter((p, i, all) => all.findIndex((q) => q.slug === p.slug) === i);
  const showAddis = !unique.some((p) => Math.hypot(p.cx - x(ADDIS.longitude), p.cy - y(ADDIS.latitude)) < 12);
  const outline = BORDER.map(([lon, lat], i) => `${i ? "L" : "M"}${x(lon).toFixed(1)} ${y(lat).toFixed(1)}`).join(" ") + "Z";
  const route = points.map((p, i) => `${i ? "L" : "M"}${p.cx.toFixed(1)} ${p.cy.toFixed(1)}`).join(" ");
  return (
    <figure className="lw-route-map">
      <svg viewBox={`0 0 ${(E - W) * K} ${(N - S) * K}`} role="img" aria-labelledby="route-map-title">
        <title id="route-map-title">{`${title}: ${unique.map((p) => p.name).join(" → ")}`}</title>
        <path d={outline} className="lw-route-land" />
        {showAddis ? (
          <g className="lw-route-ref"><circle cx={x(ADDIS.longitude)} cy={y(ADDIS.latitude)} r="5" /><text x={x(ADDIS.longitude) + 10} y={y(ADDIS.latitude) + 4}>{addisLabel}</text></g>
        ) : null}
        {points.length > 1 ? <path d={route} className="lw-route-line" /> : null}
        {unique.map((p, i) => (
          <g key={p.slug} className="lw-route-stop">
            <circle cx={p.cx} cy={p.cy} r="13" />
            <text x={p.cx} y={p.cy + 4.5} textAnchor="middle" className="lw-route-num">{i + 1}</text>
            <text x={p.cx + (p.cx > 470 ? -20 : 20)} y={p.cy + 5} textAnchor={p.cx > 470 ? "end" : "start"} className="lw-route-name">{p.name}</text>
          </g>
        ))}
      </svg>
      <figcaption><ol>{unique.map((p) => <li key={p.slug}>{p.name}</li>)}</ol></figcaption>
    </figure>
  );
}
