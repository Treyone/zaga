// Coiffe ZAGA : coiffe d'origine (source/1_demi_sphere_1.stl) + caisson électronique sous la
// plateforme, platine amovible, prises statiques et gravure « ZAGA ».
//
//   yarn cad   ->  cad/nosecone/stl/*.stl  et  cad/nosecone/preview/*
//
// Repère du fichier d'origine (conservé) : plateforme du nez à z = 0, la coiffe s'élargit vers z+
// (côté bouteille). Les portes du parachute sont à 0° et 180°, les charnières au bord de la plateforme.
// La coiffe d'origine n'est jamais modifiée en dehors des perçages des prises statiques et de la gravure :
// le script le vérifie et s'arrête en erreur sinon.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Module from 'manifold-3d';
import { components, DUPONT, S3 } from '../components/build.mjs';
import { section, writeSvg } from '../lib/preview.mjs';
import { renderPng } from '../lib/render.mjs';
import { manifoldToTriangles, readStl, toBinaryStl, trianglesToMesh } from '../lib/stl.mjs';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const SOURCE = path.join(DIR, 'source', '1_demi_sphere_1.stl');
const OUT = path.join(DIR, 'stl');
const PREVIEW = path.join(DIR, 'preview');

const wasm = await Module();
wasm.setup();
const { Manifold, CrossSection } = wasm;

const SEG = 180; // segments des pièces de révolution
const DEG = Math.PI / 180;

// ---------------------------------------------------------------------------------------------
// 1. Coiffe d'origine et relevé de sa paroi
// ---------------------------------------------------------------------------------------------

const sourceTris = readStl(SOURCE);
const original = new Manifold(trianglesToMesh(wasm.Mesh, sourceTris));
check(original.status() === 'NoError', `coiffe d'origine non étanche (${original.status()})`);

// Rayons intérieur / extérieur de la paroi à la cote z, mesurés à 90° et 270° (loin des portes)
function measureWall(z) {
  let rin = Infinity;
  let rout = 0;
  for (const t of sourceTris)
    for (let e = 0; e < 3; e++) {
      const a = t[e];
      const c = t[(e + 1) % 3];
      if ((a[2] - z) * (c[2] - z) >= 0) continue;
      const s = (z - a[2]) / (c[2] - a[2]);
      const x = a[0] + s * (c[0] - a[0]);
      const y = a[1] + s * (c[1] - a[1]);
      const r = Math.hypot(x, y);
      if (r < 30 || Math.abs(x) > Math.abs(y) * Math.tan(8 * DEG)) continue;
      rin = Math.min(rin, r);
      rout = Math.max(rout, r);
    }
  return { rin, rout };
}
const PROFILE = [];
for (let z = 1.8; z <= 71.8; z += 0.5) PROFILE.push({ z, ...measureWall(z) });
function lerpProfile(z, key) {
  if (z <= PROFILE[0].z) return PROFILE[0][key];
  for (let i = 1; i < PROFILE.length; i++)
    if (z <= PROFILE[i].z) {
      const a = PROFILE[i - 1];
      const b = PROFILE[i];
      return a[key] + ((z - a.z) / (b.z - a.z)) * (b[key] - a[key]);
    }
  return PROFILE.at(-1)[key];
}
const rInSrc = (z) => lerpProfile(z, 'rin');
const rOutSrc = (z) => lerpProfile(z, 'rout');

// Cotes relevées sur la coiffe d'origine (contrôlées : si le fichier source change, on s'arrête)
const Z_PLAT = 1.6; // épaisseur de la plateforme du nez
const R_SLOT_IN = 24.9; // fentes de la baïonnette de la lampe : r 24,9 → 30,15
const R_SLOT_OUT = 30.15;
const R_CYL_IN = 44.2; // partie cylindrique (z > 30) : Øint 88,4, Øext 90,4
const R_CYL_OUT = 45.2;
const platformTop = Math.max(...sourceTris.flat().filter(([x, y]) => Math.hypot(x, y) < 20).map((p) => p[2]));
check(Math.abs(platformTop - Z_PLAT) < 0.05, `plateforme : z max ${platformTop}`);
check(Math.abs(rInSrc(45) - R_CYL_IN) < 0.1 && Math.abs(rOutSrc(45) - R_CYL_OUT) < 0.1, `paroi cylindrique : ${rInSrc(45)} / ${rOutSrc(45)}`);

// ---------------------------------------------------------------------------------------------
// 2. Bague du caisson électronique, sous les portes
//    La coiffe est coupée à z = Z_CUT (partie cylindrique, sous les pointes des portes) ; la jupe
//    (z Z_CUT → 72) est descendue de H_EXT et une bague cylindrique de même diamètre comble l'écart.
//    Le caisson est dans cette bague : tout le dôme reste libre pour le parachute.
// ---------------------------------------------------------------------------------------------

const Z_CUT = 60; // coupe : les portes s'arrêtent à z ≈ 57
const INTO_WALL = 0.3; // ancrage des ajouts dans la paroi de la coiffe (épaisseur 1 mm)
const R_BAY = R_CYL_IN - 1; // la bague est épaissie à 2 mm à l'intérieur : Øint 86,4
const LEDGE = 3; // largeur du rebord d'appui de la cloison
const Z_LEDGE = Z_CUT + 5.5; // face (côté bouteille) du rebord
const CLOISON = 2; // cloison collée contre le rebord, ferme le caisson côté parachute
const FIT = 0.3; // jeu radial de la cloison et de la platine dans la bague
const Z_CAV = Z_LEDGE + CLOISON; // plafond du caisson
const CAV_H = 29; // hauteur utile du caisson
const Z_BOT = Z_CAV + CAV_H; // fond du caisson = face supérieure de la platine
const SLED = 2.5; // épaisseur de la platine
const LEVER = 2; // le levier de l'interrupteur dépasse de 2 mm sous la platine
const H_EXT = Math.ceil(Z_BOT + SLED + LEVER + 0.5 - Z_CUT); // hauteur de la bague
const Z_END = 72 + H_EXT; // bord de la jupe

// Rayons intérieur / extérieur de la coque (avant ajouts), sur toute la hauteur
const rIn = (z) => (z <= Z_CUT ? rInSrc(z) : R_CYL_IN);
const rOut = (z) => (z <= Z_CUT ? rOutSrc(z) : R_CYL_OUT);

const revolve = (polygon, degrees = 360) => Manifold.revolve(new CrossSection([polygon], 'EvenOdd'), SEG, degrees);
const along = (z0, z1, f) => {
  const pts = [];
  const n = Math.max(1, Math.ceil(Math.abs(z1 - z0) / 0.5));
  for (let i = 0; i <= n; i++) {
    const z = z0 + ((z1 - z0) * i) / n;
    pts.push([f(z), z]);
  }
  return pts;
};
const slab = (z0, z1) => Manifold.cylinder(z1 - z0, 80, 80, 8).translate([0, 0, z0]);

// Coque rallongée
const upper = original.intersect(slab(-5, Z_CUT));
const lower = original.intersect(slab(Z_CUT, 80)).translate([0, 0, H_EXT]);
const tube = revolve([
  [R_CYL_IN, Z_CUT - 0.1],
  [R_CYL_OUT, Z_CUT - 0.1],
  [R_CYL_OUT, Z_CUT + H_EXT + 0.1],
  [R_CYL_IN, Z_CUT + H_EXT + 0.1],
]);
const shell = Manifold.union([upper, tube, lower]);

// Surépaisseur de la bague et rebord de la cloison (dessous à 45° : imprimable plateforme en bas)
const bayWall = revolve([
  [R_CYL_IN + INTO_WALL, Z_CUT + 0.2],
  [R_BAY - LEDGE, Z_CUT + 0.2 + (R_CYL_IN + INTO_WALL - R_BAY + LEDGE)],
  [R_BAY - LEDGE, Z_LEDGE],
  [R_BAY, Z_LEDGE],
  [R_BAY, Z_CUT + H_EXT],
  [R_CYL_IN + INTO_WALL, Z_CUT + H_EXT],
]);
check(Z_CUT + 0.2 + (R_CYL_IN + INTO_WALL - R_BAY + LEDGE) < Z_LEDGE, 'rebord : chanfrein trop haut');

const cavity = Manifold.cylinder(Z_BOT + 1 - Z_CAV, R_BAY, R_BAY, SEG).translate([0, 0, Z_CAV]);
const cloison = Manifold.cylinder(CLOISON - 0.02, R_BAY - FIT, R_BAY - FIT, SEG).translate([0, 0, Z_LEDGE + 0.01]);

// Platine tenue par 4 vis M3 radiales : trou Ø3 dans la bague, insert laiton Ø4 × 6 dans le rebord de la platine
const SCREW_ANGLES = [0, 90, 180, 270]; // entre les prises statiques
const RIM = { w: 7, h: 4 }; // blocs des inserts de la platine (profondeur radiale, hauteur)
const SCREW_H = (RIM.h - SLED) / 2; // axe des vis, repère platine
const Z_SCREW = Z_BOT - SCREW_H;
const radial = (r0, r1, radius, z) =>
  Manifold.cylinder(r1 - r0, radius, radius, 24).rotate([0, 90, 0]).translate([r0, 0, z]);
const screwHoles = Manifold.union(SCREW_ANGLES.map((a) => radial(R_BAY - 1, R_CYL_OUT + 1, 1.5, Z_SCREW).rotate([0, 0, a])));

// Prises statiques : 4 trous Ø1,2 à travers la bague, qui sert de chambre statique au BMP280
const PORT_Z = Z_CAV + 6;
const PORT_ANGLES = [60, 120, 240, 300];
const portHoles = Manifold.union(PORT_ANGLES.map((a) => radial(R_BAY - 1, R_CYL_OUT + 1, 0.6, PORT_Z).rotate([0, 0, a])));

// ---------------------------------------------------------------------------------------------
// 3. Gravure « ZAGA » (deux fois, entre les portes)
// ---------------------------------------------------------------------------------------------

const TEXT_ANGLES = [90, 270];
const TEXT_Z = 44; // centre du texte
const TEXT_H = 12;
const ENGRAVE = 0.8;
// Lettres bâton, 9 × 12 mm (u vers la droite, v vers le haut = vers le nez)
const GLYPHS = {
  Z: [[[0, 12], [9, 12], [9, 10], [2.8, 2], [9, 2], [9, 0], [0, 0], [0, 2], [6.2, 10], [0, 10]]],
  A: [
    [[0, 0], [3.4, 12], [5.6, 12], [9, 0], [6.9, 0], [6.0, 3.2], [3.0, 3.2], [2.1, 0]],
    [[3.57, 5.2], [5.43, 5.2], [4.5, 8.47]],
  ],
  G: [[[0, 0], [9, 0], [9, 6.5], [4.5, 6.5], [4.5, 4.5], [6.8, 4.5], [6.8, 2.2], [2.2, 2.2], [2.2, 9.8], [9, 9.8], [9, 12], [0, 12]]],
};
const ADVANCE = 11.5;
const word = 'ZAGA';
const textWidth = (word.length - 1) * ADVANCE + 9;
const textPolys = [...word].flatMap((ch, i) =>
  GLYPHS[ch].map((poly) => poly.map(([u, v]) => [u + i * ADVANCE - textWidth / 2, v - TEXT_H / 2])),
);
const flatText = Manifold.extrude(new CrossSection(textPolys, 'EvenOdd'), ENGRAVE + 1).refineToLength(0.8);
// Enroulement sur le cylindre : lecture de gauche à droite vue de l'extérieur, nez en haut
const engraving = Manifold.union(
  TEXT_ANGLES.map((theta) =>
    flatText.warp((p) => {
      const [u, v, w] = p;
      const a = theta * DEG - u / R_CYL_OUT;
      const r = R_CYL_OUT - ENGRAVE + w;
      p[0] = r * Math.cos(a);
      p[1] = r * Math.sin(a);
      p[2] = TEXT_Z - v;
    }),
  ),
);
const textHalfAngle = (textWidth / 2 / R_CYL_OUT) / DEG + 4;
// Renfort intérieur derrière le texte (la paroi ne fait que 1 mm)
const padTemplate = revolve(
  [
    [R_CYL_IN + INTO_WALL, TEXT_Z - TEXT_H / 2 - 2.5],
    [R_CYL_IN - 1, TEXT_Z - TEXT_H / 2 - 1.5],
    [R_CYL_IN - 1, TEXT_Z + TEXT_H / 2 + 1.5],
    [R_CYL_IN + INTO_WALL, TEXT_Z + TEXT_H / 2 + 2.5],
  ],
  2 * textHalfAngle,
);
const pads = Manifold.union(TEXT_ANGLES.map((t) => padTemplate.rotate([0, 0, t - textHalfAngle])));

// ---------------------------------------------------------------------------------------------
// 4. Assemblage de la coiffe
// ---------------------------------------------------------------------------------------------

// Tous les ajouts sont rognés à 0,3 mm dans l'épaisseur de la paroi : rien ne peut dépasser à l'extérieur
const withinWall = revolve([[0, Z_PLAT - 1], ...along(Z_PLAT - 1, Z_END, (z) => rIn(z) + INTO_WALL), [0, Z_END]]);
const additions = Manifold.union([bayWall, pads]).intersect(withinWall);
const removals = Manifold.union([portHoles, screwHoles, engraving]);
const coiffe = shell.add(additions).subtract(removals);

// ---------------------------------------------------------------------------------------------
// 5. Platine (fond amovible) et placement des composants
//    Repère platine : (x, y, h), h vers le nez ; dessus de la platine à h = 0.
//    Dans la coiffe : (x, y, h) -> (x, -y, Z_BOT - h).
// ---------------------------------------------------------------------------------------------

const toCoiffe = (m) => m.rotate([180, 0, 0]).translate([0, 0, Z_BOT]);
const box = (x0, y0, h0, x1, y1, h1) => Manifold.cube([x1 - x0, y1 - y0, h1 - h0]).translate([x0, y0, h0]);
const R_SLED = R_BAY - FIT;

// Disposition (cotes de cad/components ; repère platine, h vers le nez) :
// - la carte ESP32-S3 est surélevée sur 3 piliers : ses broches (soudées vers le bas) entrent dans des
//   fentes, et les broches utilisées restent libres pour des fiches Dupont (14 mm + 4 mm pour couder le fil) ;
// - sous la carte, entre les 2 rangées de broches : la LiPo, à plat, collée à l'adhésif double face mousse ;
// - à côté de la carte, à plat, broches vers le haut : l'ICM-20649 (axe z = axe de la fusée) et le BMP280 ;
// - de l'autre côté, debout dans un berceau : le shield batterie.
const PITCH = 2.54;
const PIN_SLOT_DEPTH = 6.5; // broches de 6 mm sous le support plastique du header
// Chaque pilier = 2 parois verticales de part et d'autre de la rangée de broches, avec un vide de 2,2 mm entre elles,
// du fond de la platine jusqu'en haut et ouvert aux 2 bouts : les fils y passent jusqu'à la platine.
const POST = { gap: 2.2, inner: 1.1, outer: 1.8 }; // vide, paroi côté LiPo (limitée par la LiPo), paroi côté extérieur
const H_BOARD = 2.5 + DUPONT.length + DUPONT.bend + 0.5; // dessous du circuit de la carte
const POST_TOP = H_BOARD - 2.5; // dessus des piliers = dessous du support plastique des headers
const S3_POS = { x: -(S3.length + S3.antenna + 1) / 2 + 1, y: -S3.width / 2, h: H_BOARD };
const ROW_Y = S3.rowSpacing / 2; // rangées de broches à y = ±12,7
// Abscisse de la broche n (1 = côté antenne, 22 = côté USB) ; rangée y+ : 3V3 … 5Vin GND, rangée y- : GND TX … GND GND
const pinX = (n) => S3_POS.x + S3.firstPin + (22 - n) * PITCH;
const S3_DUPONT = { [ROW_Y]: [1, 2, 12, 15, 21, 22], [-ROW_Y]: [21, 22] }; // 3V3 ×2, IO8, IO9, 5Vin, GND ; GND ×2
const S3_POSTS = { [ROW_Y]: [[3, 11], [16, 20]], [-ROW_Y]: [[1, 20]] }; // broches portées par les piliers
const LIPO = { x: -30, y: -10, h: 0 }; // 60 × 20 × 6, sous la carte
const SENSOR_H = 3; // plots des capteurs : les broches dépassent de 2,5 mm sous leur circuit
const IMU = { x: -12.85, y: -33.5, h: SENSOR_H, w: 25.7 }; // header côté carte
const BARO = { x: 13.3, y: -28.8, h: SENSOR_H, w: 18 }; // header côté carte
// Fixation des capteurs (repère du capteur, à vérifier au pied à coulisse) : vis autotaraudeuses dans des pré-trous
// borgnes à travers les plots. ICM-20649 : 2 trous Ø2,5 (M2,5) du côté opposé au header (ceux du côté header sont sous
// les fiches Dupont) ; BMP280 : 2 trous Ø1 (M1) à 7,5 mm d'entraxe, le long du bord opposé au header, à 1,7 mm du bord.
const IMU_SCREWS = { holes: [[2.5, 2.5], [IMU.w - 2.5, 2.5]], pilot: 2.1 };
const BARO_SCREWS = { holes: [[BARO.w / 2 - 3.75, 1.7], [BARO.w / 2 + 3.75, 1.7]], pilot: 0.9, boss: 3 };
const PILOT_BOTTOM = -SLED + 0.6; // les pré-trous ne traversent pas la platine (chambre statique)
const SHIELD = { x: -17.1, y: 25.2 }; // debout : circuit de y = 24 à 25,2, composants vers la carte
// SS12D00G3 : levier de 3 mm. Le corps est enfoncé de 1,5 mm dans la platine pour que le levier dépasse de 2 mm dessous.
const SWITCH = { x: -26, y: -26, w: 8.5, d: 3.6, hBody: 3.5, pocket: 1.5 };
const TIE_X = [12, -17]; // tunnels des 2 colliers qui tiennent la carte sur ses piliers

// Fiche Dupont enfichée sur une broche : boîtier + coude du fil, vers y = sy (sy = ±1)
function dupont(x, y, h0, dir, sy) {
  const s = DUPONT.side / 2 + 0.05;
  const h1 = h0 + dir * DUPONT.length;
  const h2 = h1 + dir * DUPONT.bend;
  const yb = y + sy * (s + DUPONT.bend);
  return [
    box(x - s, y - s, Math.min(h0, h1), x + s, y + s, Math.max(h0, h1)),
    box(x - s, Math.min(y - s, yb), Math.min(h1, h2), x + s, Math.max(y + s, yb), Math.max(h1, h2)),
  ];
}

const sledBlocks = Manifold.union(
  SCREW_ANGLES.map((a) => box(R_SLED - RIM.w, -5, 0, R_SLED + 1, 5, RIM.h).rotate([0, 0, a])),
).intersect(Manifold.cylinder(RIM.h + 1, R_SLED, R_SLED, SEG));
const postSpan = (row, [a, b]) => [pinX(b) - 1, pinX(a) + 1]; // x de la broche b à la broche a (a < b)
const sledParts = [
  Manifold.cylinder(SLED, R_SLED, R_SLED, SEG).translate([0, 0, -SLED]),
  // 4 blocs qui reçoivent les inserts des vis radiales
  sledBlocks,
  // piliers sous les headers de la carte (le support plastique repose dessus)
  ...Object.entries(S3_POSTS).flatMap(([y, spans]) =>
    spans.map((span) => {
      const [x0, x1] = postSpan(+y, span);
      const s = Math.sign(+y); // vers l'extérieur
      const [ya, yb] = [+y - s * (POST.gap / 2 + POST.inner), +y + s * (POST.gap / 2 + POST.outer)];
      return box(x0, Math.min(ya, yb), 0, x1, Math.max(ya, yb), POST_TOP);
    }),
  ),
  // ICM-20649 : 4 plots aux coins
  ...[
    [0, 0],
    [IMU.w - 3.5, 0],
    [0, 14.3],
    [IMU.w - 3.5, 14.3],
  ].map(([dx, dy]) => box(IMU.x + dx, IMU.y + dy, 0, IMU.x + dx + 3.5, IMU.y + dy + 3.5, IMU.h)),
  // BMP280 : 2 plots aux extrémités (le couvrir d'un morceau de mousse)
  // (les broches du header dépassent de 2,5 mm sous le circuit, de x = 2,3 à 15,7)
  box(BARO.x, BARO.y, 0, BARO.x + 1.9, BARO.y + 11.5, BARO.h),
  box(BARO.x + BARO.w - 1.9, BARO.y, 0, BARO.x + BARO.w, BARO.y + 11.5, BARO.h),
  // BMP280 : 2 bossages sous ses trous de fixation
  ...BARO_SCREWS.holes.map(([dx, dy]) =>
    Manifold.cylinder(BARO.h, BARO_SCREWS.boss / 2, BARO_SCREWS.boss / 2, 24).translate([BARO.x + dx, BARO.y + dy, 0]),
  ),
  // berceau du shield debout : dosseret derrière le circuit, butée devant, sous les composants
  box(-15, SHIELD.y + 0.2, 0, 15, SHIELD.y + 1.6, 8),
  box(-15, SHIELD.y - 2.6, 0, 15, SHIELD.y - 1.4, 5),
  // interrupteur SS12D00G3 tête-bêche, levier à travers la platine
  box(SWITCH.x - 1, SWITCH.y - 1, 0, SWITCH.x + SWITCH.w + 1, SWITCH.y, SWITCH.hBody),
  box(SWITCH.x - 1, SWITCH.y + SWITCH.d, 0, SWITCH.x + SWITCH.w + 1, SWITCH.y + SWITCH.d + 1, SWITCH.hBody),
];
const sledHoles = [
  // inserts laiton M3 Ø4 × 6, radiaux, dans les blocs
  ...SCREW_ANGLES.map((a) => radial(R_SLED - 6, R_SLED + 1, 2, SCREW_H).rotate([0, 0, a])),
  // vide entre les 2 parois de chaque pilier, jusqu'au fond de la platine
  ...Object.entries(S3_POSTS).flatMap(([y, spans]) =>
    spans.map((span) => {
      const [x0, x1] = postSpan(+y, span);
      return box(x0 - 1, +y - POST.gap / 2, 0, x1 + 1, +y + POST.gap / 2, POST_TOP + 1);
    }),
  ),
  // trous des colliers à travers les parois des piliers, sous le bout des broches : le collier passe sous la carte et l'enserre
  ...TIE_X.map((x) => box(x - 1.8, -20, POST_TOP - PIN_SLOT_DEPTH - 4, x + 1.8, 20, POST_TOP - PIN_SLOT_DEPTH - 1.5)),
  // pré-trous des vis des capteurs (M2,5 pour l'ICM-20649, M1 pour le BMP280)
  ...[
    ...IMU_SCREWS.holes.map(([dx, dy]) => [IMU.x + dx, IMU.y + dy, IMU_SCREWS.pilot]),
    ...BARO_SCREWS.holes.map(([dx, dy]) => [BARO.x + dx, BARO.y + dy, BARO_SCREWS.pilot]),
  ].map(([x, y, d]) => Manifold.cylinder(SENSOR_H + 1 - PILOT_BOTTOM, d / 2, d / 2, 16).translate([x, y, PILOT_BOTTOM])),
  // poche du corps de l'interrupteur et fente du levier
  box(SWITCH.x - 0.1, SWITCH.y - 0.1, -SWITCH.pocket, SWITCH.x + SWITCH.w + 0.1, SWITCH.y + SWITCH.d + 0.1, 1),
  box(SWITCH.x + SWITCH.w / 2 - 2.75, SWITCH.y + SWITCH.d / 2 - 1, -SLED - 1, SWITCH.x + SWITCH.w / 2 + 2.75, SWITCH.y + SWITCH.d / 2 + 1, 1),
  // 2 fentes d'un collier autour du shield
  box(-1.6, SHIELD.y - 4.4, -SLED - 1, 1.6, SHIELD.y - 3.2, 1),
  box(-1.6, SHIELD.y + 2.2, -SLED - 1, 1.6, SHIELD.y + 3.4, 1),
];
const sled = Manifold.union(sledParts).subtract(Manifold.union(sledHoles));

// Composants (modèles de cad/components), en primitives convexes
function convexParts(tris) {
  const parent = new Map();
  const key = (p) => p.map((c) => Math.round(c * 1000)).join(',');
  const find = (k) => {
    while (parent.get(k) !== k) k = parent.get(k);
    return k;
  };
  for (const t of tris) for (const p of t) if (!parent.has(key(p))) parent.set(key(p), key(p));
  for (const t of tris) {
    const a = find(key(t[0]));
    for (const p of t.slice(1)) parent.set(find(key(p)), a);
  }
  const groups = new Map();
  for (const t of tris) {
    const g = find(key(t[0]));
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push(...t);
  }
  return [...groups.values()].map((pts) => Manifold.hull(pts));
}
const place = (name, { x, y, h }, filter = () => true) =>
  convexParts(components[name].filter(filter)).map((m) => m.translate([x, y, h]));
const lipoBody = (t) => t.every(([x]) => x <= 60.01); // sans les fils
const switchModel = convexParts(components['switch-ss12d00']).map((m) =>
  m.mirror([0, 1, 0]).mirror([0, 0, 1]).translate([SWITCH.x, SWITCH.y + SWITCH.d, SWITCH.hBody - SWITCH.pocket]),
);
const shieldModel = convexParts(components['battery-shield']).map((m) => m.rotate([90, 0, 0]).translate([SHIELD.x, SHIELD.y, 0]));
const partsOnSled = {
  s3: place('esp32-s3-devkitc', S3_POS),
  lipo: place('lipo-602060', LIPO, lipoBody),
  shield: shieldModel,
  imu: place('icm20649-ada4464', IMU),
  baro: place('bmp280-sen0372', BARO),
  switch: switchModel,
  // fiches Dupont : sous la carte et au-dessus des capteurs, fils coudés vers l'extérieur
  's3-dupont': Object.entries(S3_DUPONT).flatMap(([y, pins]) =>
    pins.flatMap((n) => dupont(pinX(n), +y, POST_TOP, -1, Math.sign(+y))),
  ),
  'imu-dupont': [0, 2, 3, 4].flatMap((i) => dupont(IMU.x + 3.96 + i * PITCH, IMU.y + 16.5, IMU.h + 1.6 + 2.5, 1, -1)),
  'baro-dupont': [0, 1, 2, 3].flatMap((i) => dupont(BARO.x + 2.65 + i * PITCH, BARO.y + 10.2, BARO.h + 1 + 2.5, 1, -1)),
};
const OWNER = { 's3-dupont': 's3', 'imu-dupont': 'imu', 'baro-dupont': 'baro' };

// ---------------------------------------------------------------------------------------------
// 6. Portes du parachute (générées à partir de la coiffe d'origine)
//    Chaque porte remplit l'ouverture en pentagone de la paroi (|y| ≤ 24, bord haut à z = 9,05,
//    pointe en V à z = 55,95), avec 0,4 mm de jeu. En haut, 2 bras portent les charnières, de part et
//    d'autre de celle de la coiffe : axe commun Ø1,9 (filament de 1,75 mm).
//    En bas, un aileron en chevron : à la montée, le vent relatif le pousse vers l'arrière et plaque
//    la porte ; à la descente, l'air le prend par-dessous et ouvre la porte. 2 crochets intérieurs
//    tirent alors le parachute.
//    Repère : porte à 0° (x > 0), la seconde est tournée de 180°.
// ---------------------------------------------------------------------------------------------

const DOOR = { gap: 0.4, yHalf: 24, zTop: 9.05, zTip: 55.95 };
const HINGE = { x: 37.94, z: 2.88, r: 2.25, hole: 0.95, yIn: 6, yOut: 12.5 }; // charnière de la coiffe : |y| ≤ 6
const LIP = { over: 2, gap: 0.2, t: 1 }; // rebord extérieur : recouvrement, jeu sur la coiffe, épaisseur
const FIN = { h: 3, t: 1.6 }; // aileron : saillie radiale (depuis la paroi), épaisseur
const HOOK = { y: 10, z: 38, reach: 7, tip: 4.5, w: 4, t: 2 }; // crochets : position, longueur, bec vers le nez, largeur, épaisseur
const Z_DOOR = DOOR.zTop + DOOR.gap; // bord haut de la coque de porte

// Prisme (y, z) extrudé selon x, côté x > 0
const prismX = (poly) =>
  Manifold.extrude(new CrossSection([poly], 'EvenOdd'), 40).warp((p) => {
    const [u, v, w] = p;
    p[0] = w + 15;
    p[1] = u;
    p[2] = v;
  });
const doorYH = DOOR.yHalf - DOOR.gap;
const doorTip = DOOR.zTip - DOOR.gap * Math.SQRT2;
const doorV = doorTip - doorYH; // début du V
const outline = (top, yh, tip) => [
  [-yh, top],
  [yh, top],
  [yh, tip - yh],
  [0, tip],
  [-yh, tip - yh],
];
const doorPrism = prismX(outline(Z_DOOR, doorYH, doorTip));

// Coque : la paroi d'origine dans l'ouverture
const doorSkin = revolve([...along(Z_DOOR, 57, rInSrc), ...along(57, Z_DOOR, rOutSrc)]);
// Dégagement au-dessus de l'ouverture : la porte reste à 0,4 mm de la coiffe
const doorClear = revolve([[0, -1], ...along(-1, Z_DOOR, (z) => rOutSrc(z) + DOOR.gap), [0, Z_DOOR]]);

// Rebord extérieur : la porte déborde de 2 mm sur les côtés et le V, à 0,2 mm de la coiffe, et ne peut
// donc pas passer à l'intérieur. Pas de rebord en haut : la charnière y retient la porte (et un rabat
// au-dessus de l'ouverture frotterait sur le cône en s'ouvrant).
const lipYH = DOOR.yHalf + LIP.over;
const lipTip = DOOR.zTip + LIP.over * Math.SQRT2;
const lipR0 = (z) => rOutSrc(z) + LIP.gap;
const lip = Manifold.union([
  revolve([...along(Z_DOOR, 60, lipR0), ...along(60, Z_DOOR, (z) => lipR0(z) + LIP.t)]).intersect(prismX(outline(Z_DOOR, lipYH, lipTip))),
  // liaison avec la coque, dans l'ouverture
  revolve([...along(Z_DOOR, 57, (z) => rOutSrc(z) - 0.1), ...along(57, Z_DOOR, (z) => lipR0(z) + 0.1)]).intersect(doorPrism),
]);

// Charnières : 2 nœuds sur l'axe de la coiffe, reliés au rabat
const yAxis = (y0, y1, r) => Manifold.cylinder(y1 - y0, r, r, 40).rotate([-90, 0, 0]).translate([HINGE.x, y0, HINGE.z]);
const knuckles = Manifold.union(
  [-1, 1].map((s) => {
    const [y0, y1] = s > 0 ? [HINGE.yIn + DOOR.gap, HINGE.yOut] : [-HINGE.yOut, -HINGE.yIn - DOOR.gap];
    const k = yAxis(y0, y1, HINGE.r);
    // bras étroit jusqu'au bord haut de la coque (un rabat plus large frotterait sur le cône en s'ouvrant)
    return Manifold.hull([k, k.translate([0.8, 0, Z_DOOR - HINGE.z + 1])]).subtract(doorClear).add(k);
  }),
);
const pinHole = yAxis(-HINGE.yOut - 1, HINGE.yOut + 1, HINGE.hole);
const hingeNotch = box(30, -HINGE.yIn - DOOR.gap, -1, 46, HINGE.yIn + DOOR.gap, 6.5); // place du nœud de la coiffe

// Aileron en chevron le long des bords en V du rebord, en saillie de 3 mm sur la paroi
const finD = FIN.t * Math.SQRT2;
const lipV = lipTip - lipYH;
const fin = prismX([
  [-lipYH, lipV],
  [0, lipTip],
  [lipYH, lipV],
  [lipYH, lipV - finD],
  [0, lipTip - finD],
  [-lipYH, lipV - finD],
]).intersect(revolve([...along(25, 60, (z) => lipR0(z) + 0.1), ...along(60, 25, (z) => rOutSrc(z) + FIN.h)]));

// Crochets intérieurs : tige radiale, bec tourné vers le nez, renfort côté arrière (imprimable pointe en bas)
const hooks = Manifold.union(
  [-1, 1].map((s) => {
    const y = s * HOOK.y;
    const xw = Math.sqrt(rInSrc(HOOK.z) ** 2 - y ** 2);
    const x1 = xw - HOOK.reach;
    const [ya, yb] = [y - HOOK.w / 2, y + HOOK.w / 2];
    const [za, zb] = [HOOK.z - HOOK.t / 2, HOOK.z + HOOK.t / 2];
    return Manifold.union([
      box(x1, ya, za, xw + 0.5, yb, zb),
      // renfort à 45° : imprimable sans support, pointe en bas
      Manifold.hull([box(xw - 0.5, ya, za, xw + 0.5, yb, zb + HOOK.reach - 3), box(x1 + 1.5, ya, za, x1 + 2.5, yb, zb)]),
      box(x1, ya, za - HOOK.tip, x1 + HOOK.t, yb, zb),
    ]);
  }),
);

const door = Manifold.union([doorSkin.intersect(doorPrism), lip, knuckles, fin, hooks])
  .subtract(hingeNotch)
  .subtract(pinHole);
const doorPair = Manifold.union([door, door.rotate([0, 0, 180])]);
// Porte ouverte de a degrés autour de son axe (le bas s'écarte de la coiffe)
const openDoor = (a) => door.translate([-HINGE.x, 0, -HINGE.z]).rotate([0, a, 0]).translate([HINGE.x, 0, HINGE.z]);

// ---------------------------------------------------------------------------------------------
// 7. Contrôles
// ---------------------------------------------------------------------------------------------

function check(ok, message) {
  if (!ok) {
    console.error(`ÉCHEC : ${message}`);
    process.exit(1);
  }
}
const vol = (m) => m.volume();
// Boîte englobante calculée sur les triangles (celle de manifold peut inclure des sommets inutilisés)
function bounds(m) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const p of manifoldToTriangles(m).flat())
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k], p[k]);
      max[k] = Math.max(max[k], p[k]);
    }
  return { min, max };
}
const EPS = 0.02; // mm³
// Contrôle d'intersection vide, avec la position du défaut en cas d'échec
function checkEmpty(m, message) {
  if (vol(m) < EPS) return;
  const pieces = m.decompose().map((p) => {
    const { min, max } = bounds(p);
    return `${vol(p).toFixed(2)} mm³ dans [${min.map((k) => k.toFixed(1))}] → [${max.map((k) => k.toFixed(1))}]`;
  });
  check(false, `${message} : ${pieces.slice(0, 6).join(' ; ')}`);
}

check(coiffe.status() === 'NoError' && coiffe.decompose().length === 1, 'la coiffe doit être une seule pièce étanche');

// a) rien n'est ajouté au-delà de la peau intérieure de la paroi (extérieur, charnières, bords des portes)
const outerSkin = revolve([
  [rIn(Z_PLAT) + INTO_WALL + 0.1, -1],
  [70, -1],
  [70, Z_END + 2],
  ...along(Z_END + 1, Z_PLAT, (z) => rIn(z) + INTO_WALL + 0.1),
]);
checkEmpty(additions.intersect(outerSkin), 'un ajout dépasse la face intérieure de la paroi');

// b) le dôme reste libre pour le parachute : au-dessus de la coupe, la coiffe est l'originale,
//    à part les renforts de la gravure ; les ouvertures des portes restent dégagées sur 2,8 mm
const dome = slab(-5, Z_CUT);
// (les booléens laissent des éclats numériques de quelques 1/10 000 mm³ le long de la paroi : tolérés)
{
  const extra = coiffe.intersect(dome).subtract(original).subtract(pads);
  const worst = Math.max(0, ...extra.decompose().map(vol));
  check(vol(extra) < 0.5 && worst < 0.01, `un ajout encombre le dôme du parachute (${vol(extra).toFixed(2)} mm³)`);
}
const doorKeep = revolve([...along(8.5, 57, (z) => rIn(z) - 2.8), ...along(57, 8.5, () => 60)], 80);
const doors = Manifold.union([doorKeep.rotate([0, 0, -40]), doorKeep.rotate([0, 0, 140])]);
checkEmpty(additions.intersect(doors), 'un ajout empiète sur une ouverture de porte');

// c) plateforme, fentes de la baïonnette et jupe d'emboîtement inchangées
const platform = Manifold.cylinder(Z_PLAT - 0.02, rIn(Z_PLAT) + 0.5, rIn(Z_PLAT) + 0.5, SEG).translate([0, 0, 0.01]);
check(Math.abs(vol(coiffe.intersect(platform)) - vol(original.intersect(platform))) < EPS, 'plateforme modifiée');
const skirt = slab(Z_CUT + H_EXT + 0.2, Z_END + 1); // au-delà du recouvrement de 0,1 mm avec la bague
check(Math.abs(vol(coiffe.intersect(skirt)) - vol(lower.intersect(skirt))) < EPS, `jupe modifiée (${vol(coiffe.intersect(skirt))} / ${vol(lower.intersect(skirt))})`);

// d) la matière retirée se limite à la gravure, aux prises statiques et aux trous de vis, loin des zones protégées
checkEmpty(shell.subtract(coiffe).subtract(removals), 'matière retirée hors gravure, prises et vis');
checkEmpty(removals.intersect(Manifold.union([doors, platform, skirt])), 'gravure ou perçage dans une zone protégée');
check(vol(shell.subtract(coiffe)) > 0.9 * vol(shell.intersect(removals)), 'gravure ou perçage manquant');

// f) portes : une pièce, fermées sans toucher la coiffe, au-dessus de la bague, couvrant l'ouverture,
//    et libres de s'ouvrir d'au moins 90° autour de l'axe de la charnière de la coiffe
check(door.status() === 'NoError' && door.decompose().length === 1, 'la porte doit être une seule pièce');
check(
  vol(original.intersect(yAxis(-5.5, 5.5, 0.8))) < EPS && vol(original.intersect(yAxis(-5.5, 5.5, HINGE.r - 0.3))) > 10,
  'charnière de la coiffe introuvable à l\'emplacement attendu',
);
checkEmpty(doorPair.intersect(coiffe), 'une porte fermée touche la coiffe');
check(bounds(doorPair).max[2] < Z_CUT, 'les portes descendent dans la bague');
// la porte poussée vers l'intérieur bute sur la coiffe par son rebord (sur les côtés et le V)
{
  const pushed = door.translate([-0.5, 0, 0]).intersect(original);
  check(vol(pushed.intersect(slab(25, Z_CUT))) > 5, `la porte peut entrer dans la coiffe (${vol(pushed).toFixed(1)} mm³ d'appui)`);
}
const doorCover = (() => {
  const opening = revolve([...along(DOOR.zTop, 57, rInSrc), ...along(57, DOOR.zTop, rOutSrc)])
    .intersect(prismX(outline(DOOR.zTop, DOOR.yHalf, DOOR.zTip)))
    .subtract(original);
  return vol(opening.intersect(door)) / vol(opening);
})();
check(doorCover > 0.9, `la porte ne couvre que ${(100 * doorCover).toFixed(0)} % de l'ouverture`);
let doorFree = 0;
for (let a = 5; a <= 150; a += 5) {
  if (vol(openDoor(a).intersect(coiffe)) > EPS) break;
  doorFree = a;
}
{
  const hit = openDoor(doorFree + 5).intersect(coiffe);
  const b = vol(hit) > 0 ? bounds(hit) : null;
  check(doorFree >= 90, `la porte ne s'ouvre que de ${doorFree}° (${vol(hit).toFixed(1)} mm³ dans ${b && b.min.map((v) => v.toFixed(1))} → ${b && b.max.map((v) => v.toFixed(1))})`);
}

// e) la cloison, la platine et les composants tiennent dans la bague, sans collision
checkEmpty(cloison.intersect(coiffe), 'la cloison touche la coiffe');
const sledInCoiffe = toCoiffe(sled);
checkEmpty(sledInCoiffe.intersect(coiffe), 'la platine touche la coiffe');
checkEmpty(sledInCoiffe.intersect(cloison), 'la platine touche la cloison');
// la cloison passe dans la bague et la jupe (insertion côté bouteille) et appuie sur le rebord
check(R_BAY - FIT < R_CYL_IN && R_BAY - FIT > R_BAY - LEDGE + 1, 'cloison : appui insuffisant sur le rebord');
const placed = Object.fromEntries(Object.entries(partsOnSled).map(([n, p]) => [n, Manifold.union(p)]));
for (const [name, m0] of Object.entries(placed)) {
  const m = toCoiffe(m0);
  checkEmpty(m.intersect(coiffe), `${name} touche la coiffe`);
  checkEmpty(m.intersect(cloison), `${name} touche la cloison`);
  if (name === 'switch') continue;
  // simple appui sur la platine (plots, piliers, berceau) toléré, pas d'interpénétration
  check(vol(m0.intersect(sled)) < 0.5, `${name} entre dans la platine (${vol(m0.intersect(sled)).toFixed(2)} mm³)`);
  checkEmpty(m.subtract(cavity), `${name} sort du caisson`);
  let clearance = Infinity;
  for (const [x, y, z] of manifoldToTriangles(m).flat()) clearance = Math.min(clearance, R_BAY - Math.hypot(x, y), z - Z_CAV);
  check(clearance > 0.5, `${name} : jeu de ${clearance.toFixed(2)} mm seulement`);
}
// aucune collision entre composants (une fiche Dupont est enfichée sur les broches de son composant)
{
  const names = Object.keys(placed);
  for (let i = 0; i < names.length; i++)
    for (let j = i + 1; j < names.length; j++) {
      const [a, b] = [names[i], names[j]];
      if (OWNER[a] === b || OWNER[b] === a) continue;
      checkEmpty(placed[a].intersect(placed[b]), `${a} touche ${b}`);
    }
}
// le levier de l'interrupteur ne dépasse pas dans la jupe (la bouteille s'y emboîte)
check(bounds(toCoiffe(Manifold.union(partsOnSled.switch))).max[2] < Z_CUT + H_EXT, 'le levier dépasse dans la jupe');

// ---------------------------------------------------------------------------------------------
// 8. Fichiers
// ---------------------------------------------------------------------------------------------

fs.rmSync(OUT, { recursive: true, force: true });
fs.rmSync(PREVIEW, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(PREVIEW, { recursive: true });

const coiffeTris = manifoldToTriangles(coiffe);
const sledPrint = sled.translate([0, 0, SLED]); // à plat, composants vers le haut
const cloisonPrint = cloison.translate([0, 0, -Z_LEDGE - 0.01]);
const sledTris = manifoldToTriangles(sledInCoiffe.add(cloison));
const componentTris = manifoldToTriangles(toCoiffe(Manifold.union(Object.values(partsOnSled).flat())));
const doorTris = manifoldToTriangles(doorPair);
// porte à imprimer debout, pointe du V en bas, extérieur vers y+
const doorPrint = (() => {
  const m = door.rotate([0, 180, 0]).rotate([0, 0, -90]);
  const { min, max } = bounds(m);
  return m.translate([-(min[0] + max[0]) / 2, -(min[1] + max[1]) / 2, -min[2]]);
})();
fs.writeFileSync(path.join(OUT, 'zaga-coiffe.stl'), toBinaryStl('zaga-coiffe', coiffeTris));
fs.writeFileSync(path.join(OUT, 'zaga-platine.stl'), toBinaryStl('zaga-platine', manifoldToTriangles(sledPrint)));
fs.writeFileSync(path.join(OUT, 'zaga-porte.stl'), toBinaryStl('zaga-porte', manifoldToTriangles(doorPrint)));
fs.writeFileSync(path.join(OUT, 'zaga-cloison.stl'), toBinaryStl('zaga-cloison', manifoldToTriangles(cloisonPrint)));
fs.writeFileSync(
  path.join(OUT, 'zaga-assemblage.stl'),
  toBinaryStl('zaga-assemblage', [...coiffeTris, ...doorTris, ...sledTris, ...componentTris]),
);

// Coupes SVG : gris = coiffe d'origine, noir = coiffe ZAGA, vert = portes, bleu = platine et cloison, rouge = composants
const layersFor = (axis, value, u, v, rotate = 0) => {
  const rot = (tris) =>
    rotate
      ? tris.map((t) => t.map(([x, y, z]) => [x * Math.cos(rotate) + y * Math.sin(rotate), -x * Math.sin(rotate) + y * Math.cos(rotate), z]))
      : tris;
  return [
    { segs: section(rot(sourceTris), axis, value, u, v), color: '#bbb' },
    { segs: section(rot(coiffeTris), axis, value, u, v), color: '#000' },
    { segs: section(rot(doorTris), axis, value, u, v), color: '#2e7d32' },
    { segs: section(rot(sledTris), axis, value, u, v), color: '#1565c0' },
    { segs: section(rot(componentTris), axis, value, u, v), color: '#c62828' },
  ];
};
const plan = { minU: -48, maxU: 48, minV: -48, maxV: 48 };
const cuts = [1, 20, 44, Z_CUT + 3, PORT_Z, Math.round(Z_BOT - 8), Math.round(Z_SCREW)];
for (const z of cuts)
  writeSvg(path.join(PREVIEW, `coupe-z${z}.svg`), layersFor(2, z, 0, 1), { ...plan, title: `coupe à z = ${z} mm` });
const side = { minU: -48, maxU: 48, minV: -2, maxV: Z_END + 2, flipV: false };
writeSvg(path.join(PREVIEW, 'coupe-portes.svg'), layersFor(1, 0.01, 0, 2), { ...side, title: 'plan des portes et charnières (y = 0)' });
writeSvg(path.join(PREVIEW, 'coupe-zaga.svg'), layersFor(0, 0.01, 1, 2), { ...side, title: 'plan de la gravure (x = 0)' });
writeSvg(path.join(PREVIEW, 'coupe-prises.svg'), layersFor(1, 0.01, 0, 2, 60 * DEG), {
  ...side,
  title: 'plan des prises statiques (60° / 240°)',
});
writeSvg(path.join(PREVIEW, 'coupe-vis.svg'), layersFor(1, 0.01, 0, 2, 45 * DEG), {
  ...side,
  title: 'plan des vis de la platine (45° / 225°)',
});

// Aperçus PNG
const WHITE = [235, 235, 235];
const BLUE = [90, 140, 220];
const RED = [220, 80, 70];
const GREEN = [120, 190, 120];
renderPng(path.join(PREVIEW, 'coiffe-zaga.png'), [{ triangles: coiffeTris, color: WHITE }, { triangles: doorTris, color: GREEN }], {
  azimuth: 60,
  elevation: 12,
});
// une porte ouverte à 70°, l'autre fermée
renderPng(
  path.join(PREVIEW, 'coiffe-porte.png'),
  [
    { triangles: coiffeTris, color: WHITE },
    { triangles: manifoldToTriangles(Manifold.union([openDoor(70), door.rotate([0, 0, 180])])), color: GREEN },
  ],
  { azimuth: 25, elevation: 20 },
);
renderPng(path.join(PREVIEW, 'porte.png'), [{ triangles: manifoldToTriangles(door), color: GREEN }], { azimuth: 200, elevation: 15 });
renderPng(
  path.join(PREVIEW, 'coupe-assemblage.png'),
  [
    { triangles: coiffeTris, color: WHITE },
    { triangles: sledTris, color: BLUE },
    { triangles: componentTris, color: RED },
  ],
  { azimuth: -90, elevation: 15, clip: ([, y]) => y > 0 },
);
renderPng(
  path.join(PREVIEW, 'platine.png'),
  [
    { triangles: manifoldToTriangles(sledPrint), color: BLUE },
    { triangles: manifoldToTriangles(Manifold.union(Object.values(partsOnSled).flat()).translate([0, 0, SLED])), color: RED },
  ],
  { azimuth: -60, elevation: 50, upAxis: [0, 0, 1] },
);

const cm3 = (m) => (vol(m) / 1000).toFixed(1);
console.log(`zaga-coiffe.stl      ${coiffeTris.length} triangles, ${cm3(coiffe)} cm³ (origine ${cm3(original)} cm³)`);
console.log(`zaga-platine.stl     ${cm3(sled)} cm³`);
console.log(`zaga-porte.stl       ${cm3(door)} cm³ (×2), ouverture libre jusqu'à ${doorFree}°, ${(100 * doorCover).toFixed(0)} % de l'ouverture couverte`);
console.log(`zaga-cloison.stl     Ø${(2 * (R_BAY - FIT)).toFixed(1)} × ${CLOISON} mm`);
console.log(`hauteur : ${Z_END.toFixed(1)} mm (origine 72), bague de ${H_EXT} mm sous les portes (z ${Z_CUT} → ${Z_CUT + H_EXT})`);
console.log(`caisson : Ø ${(2 * R_BAY).toFixed(1)} mm, z ${Z_CAV.toFixed(1)} → ${Z_BOT.toFixed(1)} mm (${CAV_H} mm de haut)`);
console.log(`parachute : tout le dôme derrière les portes, z ${Z_PLAT} → ${Z_CUT} mm`);
console.log('contrôles OK');
