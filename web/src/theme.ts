import { useEffect, useState } from 'react';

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
// et on suit le passage clair/sombre du système.
export function useThemeColors(): Colors {
  const [colors, setColors] = useState(read);
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const update = () => setColors(read());
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  return colors;
}
