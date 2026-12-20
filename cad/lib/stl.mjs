// Lecture / écriture de fichiers STL (sans dépendance).
// Un « soup » est une liste de triangles [[x,y,z],[x,y,z],[x,y,z]].
import fs from 'node:fs';

/** Lit un STL binaire ou ASCII et renvoie la liste des triangles. */
export function readStl(file) {
  const b = fs.readFileSync(file);
  const n = b.length >= 84 ? b.readUInt32LE(80) : 0;
  if (b.length === 84 + n * 50) {
    const tris = new Array(n);
    for (let i = 0; i < n; i++) {
      const o = 84 + i * 50 + 12;
      tris[i] = [0, 1, 2].map((v) => [0, 1, 2].map((k) => b.readFloatLE(o + v * 12 + k * 4)));
    }
    return tris;
  }
  const nums = [...b.toString('utf8').matchAll(/vertex\s+(\S+)\s+(\S+)\s+(\S+)/g)].map((m) => m.slice(1).map(Number));
  const tris = [];
  for (let i = 0; i + 2 < nums.length; i += 3) tris.push([nums[i], nums[i + 1], nums[i + 2]]);
  return tris;
}

function normal([a, b, c]) {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const l = Math.hypot(...n) || 1;
  return n.map((k) => k / l);
}

/** STL ASCII (lisible, utilisé pour les petits modèles de composants). */
export function toAsciiStl(name, triangles) {
  const f = (p) => p.map((k) => k.toFixed(3)).join(' ');
  const body = triangles
    .map(
      (t) =>
        `facet normal ${f(normal(t))}\n outer loop\n  vertex ${f(t[0])}\n  vertex ${f(t[1])}\n  vertex ${f(t[2])}\n endloop\nendfacet`,
    )
    .join('\n');
  return `solid ${name}\n${body}\nendsolid ${name}\n`;
}

/** STL binaire (compact, pour les pièces à imprimer). */
export function toBinaryStl(name, triangles) {
  const b = Buffer.alloc(84 + triangles.length * 50);
  b.write(name.slice(0, 79), 0, 'ascii');
  b.writeUInt32LE(triangles.length, 80);
  triangles.forEach((t, i) => {
    const o = 84 + i * 50;
    [normal(t), ...t].forEach((p, j) => p.forEach((k, c) => b.writeFloatLE(k, o + j * 12 + c * 4)));
  });
  return b;
}

/** Triangles d'un Manifold (manifold-3d). */
export function manifoldToTriangles(manifold) {
  const mesh = manifold.getMesh();
  const { vertProperties: vp, triVerts: tv, numProp } = mesh;
  const tris = new Array(tv.length / 3);
  for (let i = 0; i < tris.length; i++) {
    tris[i] = [0, 1, 2].map((k) => {
      const v = tv[i * 3 + k] * numProp;
      return [vp[v], vp[v + 1], vp[v + 2]];
    });
  }
  return tris;
}

/** Mesh manifold-3d à partir d'une liste de triangles (sommets fusionnés). */
export function trianglesToMesh(Mesh, triangles) {
  const index = new Map();
  const verts = [];
  const triVerts = new Uint32Array(triangles.length * 3);
  triangles.forEach((t, i) =>
    t.forEach((p, k) => {
      const key = p.map((c) => Math.round(c * 1e4)).join(',');
      let id = index.get(key);
      if (id === undefined) {
        id = verts.length / 3;
        index.set(key, id);
        verts.push(...p);
      }
      triVerts[i * 3 + k] = id;
    }),
  );
  return new Mesh({ numProp: 3, vertProperties: new Float32Array(verts), triVerts });
}
