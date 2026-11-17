// Génère les modèles STL simplifiés des composants à loger dans la coiffe.
// Ce sont des volumes d'encombrement (pas des modèles détaillés) : ils servent
// à concevoir le berceau. Cotes en mm, à vérifier au pied à coulisse.
//
//   npm run cad   ->  cad/components/stl/*.stl
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'stl');

// --- primitives : chaque solide est une liste de triangles ---

function box(x, y, z, w, d, h) {
  const p = [
    [x, y, z],
    [x + w, y, z],
    [x + w, y + d, z],
    [x, y + d, z],
    [x, y, z + h],
    [x + w, y, z + h],
    [x + w, y + d, z + h],
    [x, y + d, z + h],
  ];
  const quads = [
    [0, 3, 2, 1], // dessous
    [4, 5, 6, 7], // dessus
    [0, 1, 5, 4], // avant
    [2, 3, 7, 6], // arrière
    [1, 2, 6, 5], // droite
    [3, 0, 4, 7], // gauche
  ];
  return quads.flatMap(([a, b, c, e]) => [
    [p[a], p[b], p[c]],
    [p[a], p[c], p[e]],
  ]);
}

// Cylindre vertical (axe z)
function cylinder(cx, cy, z, r, h, segments = 24) {
  const tris = [];
  for (let i = 0; i < segments; i++) {
    const a0 = (i / segments) * 2 * Math.PI;
    const a1 = ((i + 1) / segments) * 2 * Math.PI;
    const b0 = [cx + r * Math.cos(a0), cy + r * Math.sin(a0)];
    const b1 = [cx + r * Math.cos(a1), cy + r * Math.sin(a1)];
    tris.push([
      [cx, cy, z],
      [b1[0], b1[1], z],
      [b0[0], b0[1], z],
    ]);
    tris.push([
      [cx, cy, z + h],
      [b0[0], b0[1], z + h],
      [b1[0], b1[1], z + h],
    ]);
    tris.push([
      [b0[0], b0[1], z],
      [b1[0], b1[1], z],
      [b1[0], b1[1], z + h],
    ]);
    tris.push([
      [b0[0], b0[1], z],
      [b1[0], b1[1], z + h],
      [b0[0], b0[1], z + h],
    ]);
  }
  return tris;
}

// Rangée de broches verticales le long de x (header : support plastique + broches)
function pins(x, y, z, count, length) {
  const pitch = 2.54;
  const parts = box(x - pitch / 2, y - pitch / 2, z, count * pitch, pitch, 2.5);
  for (let i = 0; i < count; i++) {
    parts.push(...box(x + i * pitch - 0.32, y - 0.32, z, 0.64, 0.64, length));
  }
  return parts;
}

const move = (tris, dx, dy, dz) => tris.map((t) => t.map(([x, y, z]) => [x + dx, y + dy, z + dz]));

function normal([a, b, c]) {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const l = Math.hypot(...n) || 1;
  return n.map((k) => k / l);
}

function toStl(name, triangles) {
  const f = (p) => p.map((k) => k.toFixed(3)).join(' ');
  const body = triangles
    .map(
      (t) =>
        `facet normal ${f(normal(t))}\n outer loop\n  vertex ${f(t[0])}\n  vertex ${f(t[1])}\n  vertex ${f(
          t[2]
        )}\n endloop\nendfacet`
    )
    .join('\n');
  return `solid ${name}\n${body}\nendsolid ${name}\n`;
}

// --- composants ---

const PCB = 1.2;

const components = {
  // D1 mini ESP32 : 39 × 31 mm, module ESP32-WROOM blindé au-dessus,
  // micro-USB (programmation) sur le petit côté gauche
  'd1-mini-esp32': [
    ...box(0, 0, 0, 39, 31, PCB),
    ...box(13, 3, PCB, 25.5, 18, 3.2), // module ESP32 (antenne côté x = 39)
    ...box(-1, 11.5, PCB, 6, 8, 3), // micro-USB
    ...box(6, 22, PCB, 5, 5, 1.2), // convertisseur USB-série
  ],

  // Shield batterie Wemos : 34,2 × 25,6 mm, connecteur JST-PH 2 broches,
  // micro-USB de charge sur le petit côté
  'battery-shield': [
    ...box(0, 0, 0, 34.2, 25.6, PCB),
    ...box(-1, 9, PCB, 5.5, 7.5, 2.7), // micro-USB de charge
    ...box(24, 9, PCB, 6, 8, 4.5), // JST-PH batterie
    ...box(10, 8, PCB, 5, 5, 1.2), // circuit de charge
    // headers mâles vers le haut, enfichés dans la D1 mini posée au-dessus
    ...pins(8.2, 1.27, PCB, 8, 10),
    ...pins(8.2, 24.33, PCB, 8, 10),
  ],

  // GY-BMP280 : 15 × 11,5 mm, capteur 2 × 2,5 mm, 6 broches
  'bmp280-gy': [
    ...box(0, 0, 0, 15, 11.5, 1),
    ...box(8, 4.5, 1, 2.5, 2, 0.95), // capteur (orifice de pression au-dessus)
    ...cylinder(3, 8.5, -0.01, 1.5, 1.02, 16), // repère du trou de fixation Ø3
  ],

  // GY-521 (MPU6050) : 21 × 16 mm, 2 trous de fixation Ø3, 8 broches
  'mpu6050-gy521': [
    ...box(0, 0, 0, 21, 16, 1.6),
    ...box(8.5, 6, 1.6, 4, 4, 0.9), // MPU6050
    ...box(3, 6, 1.6, 2, 2, 1), // régulateur
  ],

  // LiPo 1S 502535 (400 mAh) : 5 × 25 × 35 mm + circuit de protection
  'lipo-502535': [
    ...box(0, 0, 0, 35, 25, 5),
    ...box(35, 2, 0.5, 3, 21, 4), // protection repliée
    ...box(38, 10, 1.5, 30, 5, 2), // fils + JST (souple)
  ],

  // Interrupteur à glissière SS12D00 (option) : 8,5 × 3,6 mm
  'switch-ss12d00': [
    ...box(0, 0, 0, 8.5, 3.6, 3.5),
    ...box(3.25, 1.05, 3.5, 2, 1.5, 4), // levier
  ],
};

// Proposition d'agencement (à adapter à la coiffe) :
// - LiPo à plat tout en bas (6 mm de mousse comprise) ;
// - shield batterie, puis D1 mini ESP32 enfichée dessus, les deux micro-USB du même côté (x = 0) ;
// - capteurs à côté de la pile, au même niveau que le shield, reliés par 4 fils I2C.
// Encombrement ≈ 41 × 50 × 22 mm (hors fils de la batterie).
components['assembly-proposal'] = [
  ...move(components['lipo-502535'], 2, 3, 0),
  ...move(components['battery-shield'], 2.4, 2.7, 6),
  ...move(components['d1-mini-esp32'], 0, 0, 6 + PCB + 10),
  ...move(components['mpu6050-gy521'], 0, 34, 6),
  ...move(components['bmp280-gy'], 24, 36, 6),
];

fs.mkdirSync(OUT, { recursive: true });
for (const [name, tris] of Object.entries(components)) {
  fs.writeFileSync(path.join(OUT, `${name}.stl`), toStl(name, tris));
  console.log(`${name}.stl (${tris.length} triangles)`);
}
