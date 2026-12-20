// Rendu PNG très simple (projection orthographique, z-buffer, ombrage de Lambert), sans dépendance.
// Sert à générer des aperçus des pièces dans cad/nosecone/preview/.
import fs from 'node:fs';
import zlib from 'node:zlib';

const CRC = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
function crc32(buf) {
  let c = -1;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(width, height, rgb) {
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) rgb.copy(raw, y * (width * 3 + 1) + 1, y * width * 3, (y + 1) * width * 3);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/**
 * parts : [{ triangles, color: [r,g,b] }]
 * azimuth, elevation : position de la caméra en degrés ; upAxis : direction « haut » de l'image
 * ([0,0,-1] : nez de la coiffe en haut, comme en vol ; [0,0,1] : sens d'impression)
 * clip : fonction (p) => bool, les triangles dont un sommet est rejeté ne sont pas dessinés (vue en coupe)
 */
export function renderPng(file, parts, { azimuth = 30, elevation = 20, size = 900, upAxis = [0, 0, -1], clip = null } = {}) {
  const az = (azimuth * Math.PI) / 180;
  const el = (elevation * Math.PI) / 180;
  // position de la caméra (direction), puis direction de visée d = -caméra
  const cam = [0, 1, 2].map((k) => Math.cos(el) * [Math.cos(az), Math.sin(az), 0][k] + Math.sin(el) * upAxis[k]);
  const d = cam.map((k) => -k);
  const upW = upAxis;
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a) => {
    const l = Math.hypot(...a) || 1;
    return a.map((k) => k / l);
  };
  const right = norm(cross(d, upW));
  const up = norm(cross(right, d));
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const light = norm([-d[0] + up[0] * 0.6 + right[0] * 0.4, -d[1] + up[1] * 0.6 + right[1] * 0.4, -d[2] + up[2] * 0.6 + right[2] * 0.4]);

  let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
  const proj = parts.map(({ triangles, color }) => {
    const out = [];
    for (const t of triangles) {
      if (clip && t.some((p) => !clip(p))) continue;
      const q = t.map((p) => [dot(p, right), dot(p, up), dot(p, d)]);
      for (const [u, v] of q) {
        minU = Math.min(minU, u); maxU = Math.max(maxU, u);
        minV = Math.min(minV, v); maxV = Math.max(maxV, v);
      }
      const n = norm(cross(
        [t[1][0] - t[0][0], t[1][1] - t[0][1], t[1][2] - t[0][2]],
        [t[2][0] - t[0][0], t[2][1] - t[0][1], t[2][2] - t[0][2]],
      ));
      // faces vues de dos (intérieur d'une coupe) : un peu plus sombres
      const facing = dot(n, d) < 0;
      const shade = 0.25 + 0.75 * Math.abs(dot(n, light)) * (facing ? 1 : 0.6);
      out.push({ q, rgb: color.map((c) => Math.min(255, Math.round(c * shade))) });
    }
    return out;
  });
  const margin = 20;
  const scale = (size - 2 * margin) / Math.max(maxU - minU, maxV - minV);
  const W = Math.ceil((maxU - minU) * scale + 2 * margin);
  const H = Math.ceil((maxV - minV) * scale + 2 * margin);
  const zbuf = new Float64Array(W * H).fill(Infinity);
  const img = Buffer.alloc(W * H * 3, 255);
  for (const tris of proj)
    for (const { q, rgb } of tris) {
      const P = q.map(([u, v, w]) => [(u - minU) * scale + margin, (maxV - v) * scale + margin, w]);
      const x0 = Math.max(0, Math.floor(Math.min(P[0][0], P[1][0], P[2][0])));
      const x1 = Math.min(W - 1, Math.ceil(Math.max(P[0][0], P[1][0], P[2][0])));
      const y0 = Math.max(0, Math.floor(Math.min(P[0][1], P[1][1], P[2][1])));
      const y1 = Math.min(H - 1, Math.ceil(Math.max(P[0][1], P[1][1], P[2][1])));
      const area = (P[1][0] - P[0][0]) * (P[2][1] - P[0][1]) - (P[2][0] - P[0][0]) * (P[1][1] - P[0][1]);
      if (Math.abs(area) < 1e-9) continue;
      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++) {
          const px = x + 0.5, py = y + 0.5;
          const w0 = ((P[1][0] - px) * (P[2][1] - py) - (P[2][0] - px) * (P[1][1] - py)) / area;
          const w1 = ((P[2][0] - px) * (P[0][1] - py) - (P[0][0] - px) * (P[2][1] - py)) / area;
          const w2 = 1 - w0 - w1;
          if (w0 < 0 || w1 < 0 || w2 < 0) continue;
          const z = w0 * P[0][2] + w1 * P[1][2] + w2 * P[2][2];
          const i = y * W + x;
          if (z >= zbuf[i]) continue;
          zbuf[i] = z;
          img[i * 3] = rgb[0];
          img[i * 3 + 1] = rgb[1];
          img[i * 3 + 2] = rgb[2];
        }
    }
  fs.writeFileSync(file, png(W, H, img));
}
