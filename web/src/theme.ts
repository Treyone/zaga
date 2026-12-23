import { useEffect, useState } from 'react';

export type ThemeChoice = 'auto' | 'light' | 'dark';

const STORAGE_KEY = 'zaga-theme';
const darkQuery = () => matchMedia('(prefers-color-scheme: dark)');

function storedChoice(): ThemeChoice {
  const v = localStorage.getItem(STORAGE_KEY);
  return v === 'light' || v === 'dark' ? v : 'auto';
}

// Pose data-theme="light" | "dark" sur <html> ; les variables CSS en dépendent.
// (index.html fait la même chose avant le premier rendu pour éviter un flash.)
function apply(choice: ThemeChoice) {
  const dark = choice === 'dark' || (choice === 'auto' && darkQuery().matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
}

// Choix du thème, mémorisé dans le navigateur ; « auto » suit le système.
export function useTheme(): [ThemeChoice, (c: ThemeChoice) => void] {
  const [choice, setChoice] = useState(storedChoice);

  useEffect(() => {
    apply(choice);
    if (choice === 'auto') localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, choice);
    if (choice !== 'auto') return;
    const mq = darkQuery();
    const update = () => apply('auto');
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, [choice]);

  return [choice, setChoice];
}

const TOKENS = [
  '--series-1',
  '--series-2',
  '--series-3',
  '--warn',
  '--grid',
  '--muted',
  '--surface',
  '--text',
] as const;
type Colors = Record<typeof TOKENS[number], string>;

function read(): Colors {
  const style = getComputedStyle(document.documentElement);
  return Object.fromEntries(TOKENS.map((t) => [t, style.getPropertyValue(t).trim()])) as Colors;
}

// Les graphiques SVG ont besoin de vraies couleurs : on lit les variables CSS
// et on les relit à chaque changement de data-theme sur <html>.
export function useThemeColors(): Colors {
  const [colors, setColors] = useState(read);
  useEffect(() => {
    const obs = new MutationObserver(() => setColors(read()));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    setColors(read());
    return () => obs.disconnect();
  }, []);
  return colors;
}
