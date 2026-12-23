import { useSyncExternalStore } from 'react';

export type Lang = 'fr' | 'en';

const STORAGE_KEY = 'zaga-lang';

const fr = {
  subtitle: 'fusée à eau',
  pageTitle: 'ZAGA — télémétrie',
  live: 'En direct',
  loading: 'Chargement…',
  computing: 'Calcul…',
  error: (status: number) => `Erreur ${status}`,

  // Thème et langue
  theme: 'Thème',
  themeAuto: 'Auto',
  themeLight: 'Clair',
  themeDark: 'Sombre',
  language: 'Langue',

  // Barre d'état
  serverConnected: 'Serveur connecté',
  serverDisconnected: 'Serveur déconnecté',
  rocketConnected: 'Fusée connectée',
  rocketOffline: 'Fusée hors ligne',
  rocketCatchingUp: (s: number) => `Fusée en rattrapage (${s} s de retard)`,
  samples: (n: number) => `${n} mesures`,
  firmware: (v: string) => `firmware ${v}`,
  sizeKb: (kb: number) => `${kb} Ko`,

  // Réglages
  settings: 'Réglages',
  sendInterval: "Intervalle d'envoi (ms)",
  sampleHz: 'Fréquence de mesure (Hz)',
  rocketAxis: 'Axe du capteur vers le nez',
  save: 'Enregistrer',
  sentToRocket: 'Envoyé à la fusée',

  // Lancement
  launch: 'Lancement',
  recordingNow: 'En cours :',
  recording: 'enregistrement',
  stopHint:
    'Une fois la fusée récupérée, arrête le lancement : le fichier CSV est finalisé et apparaît dans la liste.',
  stopLaunch: 'Arrêter le lancement',
  noLaunch: "Aucun lancement en cours : les mesures s'affichent mais ne sont pas enregistrées.",
  startHint:
    'Pose la fusée sur le pas de tir, attends 2 secondes sans bouger, puis déclare le lancement : la pression actuelle devient l\'altitude 0.',
  nameOptional: 'Nom (facultatif)',
  namePlaceholder: 'ex. essai 1 bar 4',
  newLaunch: 'Nouveau lancement',

  // Liste des lancements
  savedLaunches: 'Lancements enregistrés',
  refresh: 'Actualiser',
  noFiles: "Aucun fichier pour l'instant.",
  inProgress: 'en cours',
  view: 'Voir',
  close: 'Fermer',

  // Graphiques
  noSamples: "Aucune mesure pour l'instant. Connecte le PC au WiFi « ZAGA ».",
  maxAltitude: 'Altitude max',
  maxVspeed: 'Vitesse verticale max',
  maxAccel: 'Accélération max',
  saturatedWarn: "L'accéléromètre a saturé (±30 g) : l'accélération réelle était plus forte.",
  altitude: 'Altitude',
  acceleration: 'Accélération',
  vspeed: 'Vitesse verticale',
  saturation: 'saturation',

  // Trajectoire
  trajectory: 'Trajectoire estimée',
  apogee: 'Apogée',
  apogeeAt: (s: string) => `m à ${s} s`,
  launchAngle: 'Angle au départ',
  fromVertical: '° de la verticale',
  landingDistance: "Distance à l'arrivée",
  distance: 'Distance',
  distanceAt: (m: string) => `Distance ${m} m`,
  trajectoryNote:
    'Estimation : altitude par le baromètre, direction par le gyroscope. La distance horizontale est approximative, surtout pendant la descente sous parachute.',

  // Erreurs renvoyées par le serveur (champ code)
  serverErrors: {
    invalid_send_interval: "L'intervalle d'envoi doit être un entier entre 50 et 10000 ms",
    invalid_sample_hz: 'La fréquence de mesure doit être un entier entre 1 et 100 Hz',
    invalid_rocket_axis: "L'axe de la fusée n'est pas valide",
    no_active_launch: 'Aucun lancement en cours',
    launch_not_found: 'Lancement introuvable',
    no_liftoff: 'Aucun décollage détecté dans ce lancement',
  } as Record<string, string>,
};

export type Messages = typeof fr;

const en: Messages = {
  subtitle: 'water rocket',
  pageTitle: 'ZAGA — telemetry',
  live: 'Live',
  loading: 'Loading…',
  computing: 'Computing…',
  error: (status) => `Error ${status}`,

  theme: 'Theme',
  themeAuto: 'Auto',
  themeLight: 'Light',
  themeDark: 'Dark',
  language: 'Language',

  serverConnected: 'Server connected',
  serverDisconnected: 'Server disconnected',
  rocketConnected: 'Rocket connected',
  rocketOffline: 'Rocket offline',
  rocketCatchingUp: (s) => `Rocket catching up (${s} s behind)`,
  samples: (n) => `${n} samples`,
  firmware: (v) => `firmware ${v}`,
  sizeKb: (kb) => `${kb} KB`,

  settings: 'Settings',
  sendInterval: 'Send interval (ms)',
  sampleHz: 'Sampling rate (Hz)',
  rocketAxis: 'Sensor axis pointing to the nose',
  save: 'Save',
  sentToRocket: 'Sent to the rocket',

  launch: 'Launch',
  recordingNow: 'In progress:',
  recording: 'recording',
  stopHint: 'Once the rocket is recovered, stop the launch: the CSV file is finalized and shows up in the list.',
  stopLaunch: 'Stop launch',
  noLaunch: 'No launch in progress: samples are displayed but not recorded.',
  startHint:
    'Put the rocket on the launch pad, wait 2 seconds without moving it, then declare the launch: the current pressure becomes altitude 0.',
  nameOptional: 'Name (optional)',
  namePlaceholder: 'e.g. test 1 bar 4',
  newLaunch: 'New launch',

  savedLaunches: 'Recorded launches',
  refresh: 'Refresh',
  noFiles: 'No files yet.',
  inProgress: 'in progress',
  view: 'View',
  close: 'Close',

  noSamples: 'No samples yet. Connect the computer to the “ZAGA” WiFi.',
  maxAltitude: 'Max altitude',
  maxVspeed: 'Max vertical speed',
  maxAccel: 'Max acceleration',
  saturatedWarn: 'The accelerometer saturated (±30 g): the actual acceleration was higher.',
  altitude: 'Altitude',
  acceleration: 'Acceleration',
  vspeed: 'Vertical speed',
  saturation: 'saturation',

  trajectory: 'Estimated trajectory',
  apogee: 'Apogee',
  apogeeAt: (s) => `m at ${s} s`,
  launchAngle: 'Launch angle',
  fromVertical: '° from vertical',
  landingDistance: 'Landing distance',
  distance: 'Distance',
  distanceAt: (m) => `Distance ${m} m`,
  trajectoryNote:
    'Estimate: altitude from the barometer, direction from the gyroscope. The horizontal distance is approximate, especially during the parachute descent.',

  serverErrors: {
    invalid_send_interval: 'The send interval must be an integer between 50 and 10000 ms',
    invalid_sample_hz: 'The sampling rate must be an integer between 1 and 100 Hz',
    invalid_rocket_axis: 'The rocket axis is not valid',
    no_active_launch: 'No launch in progress',
    launch_not_found: 'Launch not found',
    no_liftoff: 'No liftoff detected in this launch',
  },
};

const MESSAGES: Record<Lang, Messages> = { fr, en };

// Langue mémorisée, sinon celle du navigateur (français par défaut si ce n'est pas l'anglais)
function initialLang(): Lang {
  const v = localStorage.getItem(STORAGE_KEY);
  if (v === 'fr' || v === 'en') return v;
  return navigator.language.toLowerCase().startsWith('en') ? 'en' : 'fr';
}

let current: Lang = initialLang();
const listeners = new Set<() => void>();

function applyDocument() {
  document.documentElement.lang = current;
  document.title = MESSAGES[current].pageTitle;
}
applyDocument();

export function setLang(lang: Lang) {
  current = lang;
  localStorage.setItem(STORAGE_KEY, lang);
  applyDocument();
  listeners.forEach((l) => l());
}

export function getMessages(): Messages {
  return MESSAGES[current];
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useLang(): Lang {
  return useSyncExternalStore(subscribe, () => current);
}

export function useT(): Messages {
  return MESSAGES[useLang()];
}

// Erreur d'API : traduite au moment de l'affichage, pour suivre un changement de langue
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string
  ) {
    super(message);
  }
}

export function errorText(err: unknown, t: Messages): string {
  if (err instanceof ApiError) {
    if (err.code && t.serverErrors[err.code]) return t.serverErrors[err.code];
    return err.message || t.error(err.status);
  }
  return (err as Error)?.message ?? String(err);
}
