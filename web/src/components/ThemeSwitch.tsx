import { useT } from '../i18n';
import { useTheme, type ThemeChoice } from '../theme';

const OPTIONS: { value: ThemeChoice; label: 'themeAuto' | 'themeLight' | 'themeDark' }[] = [
  { value: 'auto', label: 'themeAuto' },
  { value: 'light', label: 'themeLight' },
  { value: 'dark', label: 'themeDark' },
];

export function ThemeSwitch() {
  const t = useT();
  const [choice, setChoice] = useTheme();
  return (
    <div className="theme-switch" role="group" aria-label={t.theme}>
      {OPTIONS.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={choice === o.value}
          onClick={() => setChoice(o.value)}
        >
          {t[o.label]}
        </button>
      ))}
    </div>
  );
}
