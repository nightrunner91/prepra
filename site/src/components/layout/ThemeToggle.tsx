import { Moon, Sun } from '@phosphor-icons/react';
import { useEffect, useState } from 'react';

export function ThemeToggle() {
  const [dark, setDark] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem('theme');
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const isDark = stored === 'dark' || (!stored && prefersDark);
    setDark(isDark);
    document.documentElement.classList.toggle('dark', isDark);
    // Включаем переходы после синхронизации с темой страницы,
    // чтобы на загрузке в тёмной теме иконка не мигала.
    const frame = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  const toggle = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle('dark', next);
    localStorage.setItem('theme', next ? 'dark' : 'light');
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', next ? '#0A0A0A' : '#F2F2EC');
  };

  return (
    <button
      type="button"
      onClick={toggle}
      className={`icon-btn${ready ? ' theme-toggle-ready' : ''}`}
      aria-label={dark ? 'Включить светлую тему' : 'Включить тёмную тему'}
      title={dark ? 'Светлая тема' : 'Тёмная тема'}
    >
      <span className="theme-toggle-icons" aria-hidden="true">
        <span className={`theme-toggle-icon theme-toggle-sun${dark ? ' is-active' : ''}`}>
          <Sun size={18} weight="bold" />
        </span>
        <span className={`theme-toggle-icon theme-toggle-moon${dark ? '' : ' is-active'}`}>
          <Moon size={18} weight="bold" />
        </span>
      </span>
    </button>
  );
}
