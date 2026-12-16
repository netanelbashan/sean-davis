// The building. Every part carries its tax life, and parts that move together are merged
// into one mesh per material, so the whole drawing is about 50 draw calls instead of 800.
import {
  BoxGeometry, BufferGeometry, Color, CylinderGeometry, EdgesGeometry, ExtrudeGeometry, Group, IcosahedronGeometry,
  LineBasicMaterial, LineSegments, Matrix4, Mesh, MeshBasicMaterial, Object3D, Path, Quaternion, Shape, Vector3, Euler,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

type Role = "structure" | "facade" | "five" | "fifteen" | "ground" | "asphalt" | "line";
export type Anchor = "shell" | "cabinets" | "carpet" | "lighting" | "parking";

const H = 1.5, W = 9, D = 6, N = 4;

const FILL: Record<Role, string> = { structure: "#ffffff", facade: "#ffffff", five: "#0827c7", fifteen: "#55dcac", ground: "#e6ebfa", asphalt: "#d3dbf6", line: "#0827c7" };
const EDGE: Partial<Record<Role, [string, number]>> = { structure: ["#0827c7", 1], facade: ["#0827c7", 0.72], five: ["#b9c5ff", 0.85], fifteen: ["#0827c7", 0.5], ground: ["#0827c7", 0.5] };

// Hundreds of parts share a few dozen shapes, so each shape and its outline are worked out once.
const boxes = new Map<string, BoxGeometry>(), outlines = new Map<BufferGeometry, EdgesGeometry>();
const boxOf = (w: number, h: number, d: number) => { const k = `${w.toFixed(3)},${h.toFixed(3)},${d.toFixed(3)}`; let g = boxes.get(k); if (!g) boxes.set(k, (g = new BoxGeometry(w, h, d))); return g; };
const outlineOf = (g: BufferGeometry) => { let e = outlines.get(g); if (!e) outlines.set(g, (e = new EdgesGeometry(g, 20))); return e; };

/** Collects boxes and shapes for one moving unit, then merges them by role. */
class Unit {
  group = new Group();
  private solids = new Map<Role, BufferGeometry[]>();
  private edges = new Map<Role, BufferGeometry[]>();

  add(geo: BufferGeometry, role: Role, x: number, y: number, z: number, rotZ = 0, scale = 1) {
    const m = new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(0, 0, rotZ)), new Vector3(scale, scale, scale));
    const solid = (geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(m);
    solid.deleteAttribute("uv"); solid.deleteAttribute("normal");
    push(this.solids, role, solid);
    if (EDGE[role]) push(this.edges, role, outlineOf(geo).clone().applyMatrix4(m));
  }
  /** y is the bottom of the box, which keeps stacking readable */
  box(role: Role, w: number, h: number, d: number, x: number, y: number, z: number) {
    this.add(boxOf(w, h, d), role, x, y + h / 2, z);
  }
  build(fill: Record<Role, MeshBasicMaterial>, line: Partial<Record<Role, LineBasicMaterial>>) {
    this.solids.forEach((g, r) => this.group.add(new Mesh(mergeGeometries(g)!, fill[r])));
    this.edges.forEach((g, r) => this.group.add(new LineSegments(mergeGeometries(g)!, line[r]!)));
    return this.group;
  }
}
const push = (m: Map<Role, BufferGeometry[]>, r: Role, g: BufferGeometry) => { const a = m.get(r); if (a) a.push(g); else m.set(r, [g]); };

function wall(u: Unit, len: number, alongX: boolean) {
  const h = H - 0.16, n = Math.round(len / 1.5);
  for (let i = 0; i <= n; i++) { const p = -len / 2 + (i * len) / n; u.box("facade", alongX ? 0.09 : 0.12, h, alongX ? 0.12 : 0.09, alongX ? p : 0, 0, alongX ? 0 : p); }
  for (const y of [0, h * 0.28, h - 0.08]) u.box("facade", alongX ? len : 0.08, 0.08, alongX ? 0.08 : len, 0, y, 0);
}

export function createBuilding() {
  const root = new Group();
  const fill = {} as Record<Role, MeshBasicMaterial>, line: Partial<Record<Role, LineBasicMaterial>> = {};
  (Object.keys(FILL) as Role[]).forEach((r) => {
    fill[r] = new MeshBasicMaterial({ color: FILL[r], polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
    const e = EDGE[r]; if (e) line[r] = new LineBasicMaterial({ color: e[0], transparent: true, opacity: e[1] });
  });
  const anchors = {} as Record<Anchor, Object3D>;
  const mark = (name: Anchor, parent: Object3D, x: number, y: number, z: number) => { const o = new Object3D(); o.position.set(x, y, z); parent.add(o); anchors[name] = o; };

  const floors = Array.from({ length: N }, (_, i) => {
    const u = new Unit(), front = new Unit(), right = new Unit();
    u.box("structure", W + 0.2, 0.16, D + 0.2, 0, 0, 0);
    for (const x of [-W / 2 + 0.3, -1.5, 1.5, W / 2 - 0.3]) for (const z of [-D / 2 + 0.3, D / 2 - 0.3]) u.box("structure", 0.2, H - 0.16, 0.2, x, 0.16, z);
    u.box("structure", 2.2, H - 0.16, 1.3, -1.2, 0.16, -D / 2 + 0.95); // stair and lift core
    u.box("five", 4.2, 0.035, 3.2, 2, 0.16, 0.9); // carpet
    u.box("five", 2.2, 0.035, 2, -3.1, 0.16, 1.5);
    const z0 = i % 2 ? 0.3 : 0.5;
    for (let a = 0; a < 3; a++) for (const z of [z0, z0 + 1.25]) {
      const x = 0.7 + a * 1.35;
      u.box("five", 0.95, 0.05, 0.5, x, 0.5, z);
      for (const s of [-0.42, 0.42]) u.box("five", 0.05, 0.34, 0.46, x + s, 0.16, z);
    }
    for (let a = 0; a < 5; a++) u.box("five", 0.56, 0.72, 0.42, 0.9 + a * 0.6, 0.16, -D / 2 + 0.5); // cabinets
    u.box("five", 1.5, 0.34, 0.6, -3.1, 0.16, 1.9); u.box("five", 1.5, 0.62, 0.14, -3.1, 0.16, 2.25);
    for (let a = 0; a < 3; a++) { u.box("five", 0.9, 0.05, 0.12, 0.75 + a * 1.35, H - 0.42, 1); u.box("five", 0.02, 0.34, 0.02, 0.75 + a * 1.35, H - 0.38, 1); } // lighting
    const g = u.build(fill, line);
    const fixed = (len: number, alongX: boolean, x: number, z: number) => { const w = new Unit(); wall(w, len, alongX); const o = w.build(fill, line); o.position.set(x, 0.16, z); g.add(o); return o; };
    fixed(W, true, 0, -D / 2 - 0.04); fixed(D, false, -W / 2 - 0.04, 0);
    wall(front, W, true); wall(right, D, false);
    const f = front.build(fill, line), r = right.build(fill, line);
    f.position.set(0, 0.16, D / 2 + 0.04); r.position.set(W / 2 + 0.04, 0.16, 0); g.add(f, r);
    root.add(g);
    return { g, f, r };
  });
  mark("cabinets", floors[2].g, 3.3, 0.9, -D / 2 + 0.7);
  mark("carpet", floors[1].g, 3.9, 0.2, 2.3);
  mark("lighting", floors[3].g, 3.45, H - 0.4, 1);

  // The sloped roof is the silhouette of the Madison mark
  const top = new Unit(), ang = Math.atan2(1.6, W);
  top.box("structure", W + 0.2, 0.16, D + 0.2, 0, 0, 0);
  const s = new Shape(); s.moveTo(-W / 2, 0); s.lineTo(W / 2, 0); s.lineTo(W / 2, 0.5); s.lineTo(-W / 2, 2.1); s.closePath();
  for (let a = 0; a < 5; a++) {
    const l = -W / 2 + 0.12 + a * 1.77, r = l + 1.62, y = (x: number) => 0.3 + ((W / 2 - x) / W) * 1.6, p = new Path();
    p.moveTo(l, 0.12); p.lineTo(l, y(l)); p.lineTo(r, y(r)); p.lineTo(r, 0.12); p.closePath(); s.holes.push(p);
  }
  const gable = new ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: false });
  top.add(gable, "facade", 0, 0.16, D / 2 - 0.05); top.add(gable, "facade", 0, 0.16, -D / 2 - 0.05);
  top.add(new BoxGeometry(Math.hypot(1.6, W) + 0.2, 0.12, D + 0.3), "structure", 0, 1.53, 0, -ang);
  for (let a = 0; a < 4; a++) { const x = -2.9 + a * 1.95; top.add(new BoxGeometry(1.6, 0.05, 1.9), "facade", x, 1.63 - (x / W) * 1.6, 0.9, -ang); }
  const roof = top.build(fill, line); root.add(roof); mark("shell", roof, W / 2 - 0.6, 0.9, D / 2);

  // 15-year site work
  const land = new Unit(), SW = 17, SD = 13, sx = 1.6, sz = 1.4;
  land.box("ground", SW, 0.25, SD, sx, -0.25, sz);
  land.box("fifteen", W + 2, 0.06, D + 1.6, 0, 0, 0);
  land.box("asphalt", 4, 0.03, SD - 0.8, SW / 2 + sx - 2.4, 0, sz);
  for (let a = 0; a < 8; a++) land.box("line", 1.7, 0.012, 0.07, SW / 2 + sx - 1.4, 0.03, sz - SD / 2 + 1.3 + a * 1.5);
  land.box("asphalt", SW - 4.6, 0.03, 1.7, sx - 2, 0, SD / 2 + sz - 1.3);
  for (let a = 0; a < 7; a++) land.box("line", 0.8, 0.012, 0.07, sx - 7.6 + a * 1.75, 0.03, SD / 2 + sz - 1.3);
  const crown = new IcosahedronGeometry(0.62, 1), trunk = new CylinderGeometry(0.05, 0.06, 0.7, 6);
  ([[-6, 4.6, 1], [-4.3, 4.9, 0.8], [-2.4, 4.6, 1.1], [-0.6, 4.9, 0.85], [1.2, 4.6, 1], [3, 4.9, 0.8], [-6.1, 2, 0.9], [-6.2, -0.6, 1.1], [-6.1, -3, 0.85], [5.9, 4.8, 1]] as const).forEach(([x, z, k]) => {
    land.add(trunk, "line", x, 0.35, z); land.add(crown, "fifteen", x, 0.7 + 0.5 * k, z, 0, k);
  });
  for (const z of [-2.6, 1.6]) { land.box("line", 0.06, 2.1, 0.06, 6.1, 0, z); land.box("fifteen", 0.7, 0.06, 0.16, 6.35, 2.1, z); }
  const site = land.build(fill, line); root.add(site); mark("parking", site, SW / 2 + sx - 1.2, 0.1, 3.9);

  /** 0 = closed, 0.62 = the opening screen, 1 = fully apart */
  const open = (t: number) => {
    floors.forEach((o, i) => { o.g.position.y = i * (H + t * 1.15); o.f.position.z = D / 2 + 0.04 + t * (1.2 + i * 0.25); o.r.position.x = W / 2 + 0.04 + t * (1.3 + i * 0.25); });
    roof.position.y = N * H + (N - 1) * t * 1.15 + t * 1.7; site.position.y = -t * 0.5;
  };
  const c = { white: new Color("#ffffff"), blue: new Color("#0827c7"), pale: new Color("#b9c5ff"), mint: new Color("#55dcac"), paper: new Color("#f2f4fa"), road: new Color("#d3dbf6") };
  /** How much of the 5-year and 15-year key is colored in, 0 to 1 */
  const paint = (five: number, fifteen: number) => {
    fill.five.color.lerpColors(c.white, c.blue, five); line.five!.color.lerpColors(c.blue, c.pale, five);
    fill.fifteen.color.lerpColors(c.white, c.mint, fifteen); fill.asphalt.color.lerpColors(c.paper, c.road, fifteen);
  };
  const dispose = () => { root.traverse((o) => { if (o instanceof Mesh || o instanceof LineSegments) o.geometry.dispose(); }); Object.values(fill).forEach((m) => m.dispose()); Object.values(line).forEach((m) => m!.dispose()); };
  return { root, anchors, open, paint, dispose };
}
