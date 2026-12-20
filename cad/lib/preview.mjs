// Coupes 2D en SVG d'une liste de triangles, pour contrôler un modèle sans logiciel de CAO.
import fs from 'node:fs';

/** Segments de l'intersection avec le plan axe = valeur, projetés sur les axes (u, v). */
export function section(triangles, axis, value, u, v) {
  const segs = [];
  for (const t of triangles) {
    const pts = [];
    for (let e = 0; e < 3; e++) {
      const a = t[e];
      const c = t[(e + 1) % 3];
      if ((a[axis] - value) * (c[axis] - value) < 0) {
        const s = (value - a[axis]) / (c[axis] - a[axis]);
        pts.push([a[u] + s * (c[u] - a[u]), a[v] + s * (c[v] - a[v])]);
      }
    }
    if (pts.length === 2) segs.push(pts);
  }
  return segs;
}

/**
 * Écrit un SVG : chaque calque est { segs, color }. Grille tous les 10 mm.
 * flipV : l'axe v vers le haut (vue en plan) ; sinon vers le bas (coupe verticale, nez en haut).
 */
export function writeSvg(file, layers, { minU, maxU, minV, maxV, flipV = true, title = '' }) {
  const S = 8;
  const W = (maxU - minU) * S;
  const H = (maxV - minV) * S;
  const X = (x) => ((x - minU) * S).toFixed(1);
  const Y = (y) => (flipV ? (maxV - y) * S : (y - minV) * S).toFixed(1);
  let grid = '';
  for (let x = Math.ceil(minU / 10) * 10; x <= maxU; x += 10)
    grid += `<line x1="${X(x)}" y1="0" x2="${X(x)}" y2="${H}" stroke="${x === 0 ? '#e99' : '#ddd'}"/><text x="${X(x)}" y="14">${x}</text>`;
  for (let y = Math.ceil(minV / 10) * 10; y <= maxV; y += 10)
    grid += `<line x1="0" y1="${Y(y)}" x2="${W}" y2="${Y(y)}" stroke="${y === 0 ? '#e99' : '#ddd'}"/><text x="2" y="${Y(y)}">${y}</text>`;
  const body = layers
    .map(
      ({ segs, color }) =>
        `<g stroke="${color}" stroke-width="1.6">` +
        segs.map(([p, q]) => `<line x1="${X(p[0])}" y1="${Y(p[1])}" x2="${X(q[0])}" y2="${Y(q[1])}"/>`).join('') +
        '</g>',
    )
    .join('');
  fs.writeFileSync(
    file,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" font-family="sans-serif" font-size="12">` +
      `<rect width="100%" height="100%" fill="#fff"/>${grid}${body}` +
      `<text x="10" y="${H - 10}" font-size="16">${title}</text></svg>`,
  );
}
