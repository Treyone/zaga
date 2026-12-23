import { setLang, useLang, useT, type Lang } from '../i18n';

const OPTIONS: Lang[] = ['fr', 'en'];

export function LangSwitch() {
  const t = useT();
  const lang = useLang();
  return (
    <div className="theme-switch" role="group" aria-label={t.language}>
      {OPTIONS.map((l) => (
        <button key={l} type="button" lang={l} aria-pressed={lang === l} onClick={() => setLang(l)}>
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
