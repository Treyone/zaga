// Génère les modèles STL simplifiés des composants à loger dans la coiffe.
// Ce sont des volumes d'encombrement (pas des modèles détaillés) : ils servent
// à concevoir la platine de la coiffe (cad/nosecone). Cotes en mm, à vérifier au pied à coulisse.
//
//   yarn cad   ->  cad/components/stl/*.stl
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { toAsciiStl } from '../lib/stl.mjs';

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

// Header mâle soudé sous une carte : support plastique de 2,5 mm sous le PCB, broches de 6 mm
// au-dessous et 2,5 mm au-dessus du PCB (rangée le long de x, premier picot en x)
function headerDown(x, y, count) {
  const pitch = 2.54;
  const parts = box(x - pitch / 2, y - pitch / 2, -2.5, count * pitch, pitch, 2.5);
  for (let i = 0; i < count; i++) parts.push(...box(x + i * pitch - 0.32, y - 0.32, -8.5, 0.64, 0.64, 12.6));
  return parts;
}

// Header mâle soudé broches vers le haut sur une carte d'épaisseur pcb : support plastique de 2,5 mm
// sur le PCB, broches de 6 mm au-dessus (rangée le long de x, premier picot en x)
function headerUp(x, y, count, pcb) {
  const pitch = 2.54;
  const parts = box(x - pitch / 2, y - pitch / 2, pcb, count * pitch, pitch, 2.5);
  for (let i = 0; i < count; i++) parts.push(...box(x + i * pitch - 0.32, y - 0.32, -2.5, 0.64, 0.64, pcb + 11));
  return parts;
}

// Même header, broches alignées selon y
function headerUpY(x, y, count, pcb) {
  const pitch = 2.54;
  const parts = box(x - pitch / 2, y - pitch / 2, pcb, pitch, count * pitch, 2.5);
  for (let i = 0; i < count; i++) parts.push(...box(x - 0.32, y + i * pitch - 0.32, -2.5, 0.64, 0.64, pcb + 11));
  return parts;
}

// Fiche Dupont femelle (mesurée) : boîtier 2,54 × 2,54 × 14 mm enfilé sur la broche
const DUPONT = { side: 2.54, length: 14, bend: 4 }; // + 4 mm pour couder le fil en sortie

// Carte ESP32-S3 HW678 / YD-ESP32-S3 (mesurée) : circuit 56 × 28 mm, rangées à 25,4 mm (10 pas)
const S3 = { length: 56, width: 28, antenna: 6.4, rowSpacing: 25.4, pinsBelow: 8.5 };
S3.firstPin = (S3.length - 21 * 2.54) / 2;

const move = (tris, dx, dy, dz) => tris.map((t) => t.map(([x, y, z]) => [x + dx, y + dy, z + dz]));

// --- composants ---

const PCB = 1.2;

const components = {
  // Shield batterie Wemos (pour D1 mini) utilisé seul, sans headers : 34,2 × 25,6 mm,
  // relié à la carte ESP32-S3 par 2 fils 5V / GND ; JST-PH batterie, micro-USB de charge sur le petit côté
  'battery-shield': [
    ...box(0, 0, 0, 34.2, 25.6, PCB),
    ...box(-1, 9, PCB, 5.5, 7.5, 2.7), // micro-USB de charge
    ...box(24, 9, PCB, 6, 8, 4.5), // JST-PH batterie
    ...box(10, 8, PCB, 5, 5, 1.2), // circuit de charge
  ],

  // Carte ESP32-S3 HW678 (YD-ESP32-S3, module ESP32-S3-N16R8) : 56 × 28 mm,
  // module dont l'antenne dépasse de 6,4 mm (côté x+), 2 USB-C côté x = 0,
  // 2 × 22 broches au pas de 2,54 mm (rangées à 25,4 mm), headers mâles soudés vers le bas.
  // Rangée y+ (vue de dessus, antenne à droite) : 3V3, 3V3, RST, 4 … 14, 5Vin, GND depuis l'antenne ;
  // rangée y- : GND, TX, RX, 1 … 20, 19, GND, GND
  'esp32-s3-devkitc': [
    ...box(0, 0, 0, S3.length, S3.width, 1.6),
    ...box(S3.length + S3.antenna - 25.5, (S3.width - 18) / 2, 1.6, 25.5, 18, 3.1), // module
    ...box(-1, S3.width / 2 - 11, 1.6, 9, 9, 3.3), // USB-C « COM »
    ...box(-1, S3.width / 2 + 2, 1.6, 9, 9, 3.3), // USB-C « USB »
    ...headerDown(S3.firstPin, S3.width / 2 - S3.rowSpacing / 2, 22),
    ...headerDown(S3.firstPin, S3.width / 2 + S3.rowSpacing / 2, 22),
  ],

  // DFRobot BMP280 (SEN0372, Gotronic) : 18 × 11,5 mm, capteur 2 × 2,5 mm,
  // header de 4 broches soudé broches vers le haut le long d'un petit côté (x = 1,3),
  // 2 trous Ø1,2 le long de l'autre petit côté (x = 16,3), à 7,5 mm d'entraxe
  'bmp280-sen0372': [
    ...box(0, 0, 0, 18, 11.5, 1),
    ...box(9.5, 3.5, 1, 2.5, 2, 0.95), // capteur (orifice de pression au-dessus)
    ...headerUpY(1.3, 11.5 / 2 - 1.5 * 2.54, 4, 1),
  ],

  // Adafruit ICM-20649 (4464) : 25,7 × 17,8 mm, accéléromètre ±30 g + gyroscope,
  // trous de fixation Ø2,5 dans les coins (position à vérifier sur la carte), STEMMA QT sur les petits côtés
  'icm20649-ada4464': [
    ...box(0, 0, 0, 25.7, 17.8, 1.6),
    ...box(11.35, 7.4, 1.6, 3, 3, 0.9), // ICM-20649
    ...box(0.3, 5.9, 1.6, 4.3, 6, 3), // STEMMA QT (JST-SH)
    ...box(21.1, 5.9, 1.6, 4.3, 6, 3), // STEMMA QT
    ...cylinder(2.5, 2.5, -0.01, 1.25, 1.62, 16), // repères des trous Ø2,5
    ...cylinder(23.2, 2.5, -0.01, 1.25, 1.62, 16),
    ...cylinder(2.5, 15.3, -0.01, 1.25, 1.62, 16),
    ...cylinder(23.2, 15.3, -0.01, 1.25, 1.62, 16),
    ...headerUp(3.96, 16.5, 8, 1.6), // Vin, 3Vo, GND, SCL, SDA, DO, CS, INT (broches vers le haut)
  ],

  // LiPo 1S 510 mAh (Hackspark) : 6 × 20 × 60 mm, protection comprise, fils sortant d'un petit côté
  'lipo-602060': [
    ...box(0, 0, 0, 60, 20, 6),
    ...box(60, 8, 2, 30, 4, 2), // fils (souples, prise 2,54 remplacée)
  ],

  // Interrupteur à glissière SS12D00G3 (option) : 8,5 × 3,6 mm, levier de 3 mm
  'switch-ss12d00': [
    ...box(0, 0, 0, 8.5, 3.6, 3.5),
    ...box(3.25, 1.05, 3.5, 2, 1.5, 3), // levier
  ],
};

export { components, box, cylinder, move, PCB, S3, DUPONT };

// Exécuté directement (yarn cad) : écrit les STL
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  for (const [name, tris] of Object.entries(components)) {
    fs.writeFileSync(path.join(OUT, `${name}.stl`), toAsciiStl(name, tris));
    console.log(`${name}.stl (${tris.length} triangles)`);
  }
}
