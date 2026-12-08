import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  DEFAULT_THEME_CHOICE,
  THEME_STORAGE_KEY,
  isThemeId,
  resolveTheme,
  type ThemeChoice,
  type ThemeId,
} from './tokens';

interface ThemeContextValue {
  /** What the user picked: a theme id or `system`. */
  choice: ThemeChoice;
  /** Concrete theme currently applied to <html data-theme>. */
  theme: ThemeId;
  setChoice: (choice: ThemeChoice) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function readStoredChoice(): ThemeChoice {
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === 'system') return 'system';
    return isThemeId(raw) ? raw : DEFAULT_THEME_CHOICE;
  } catch {
    return DEFAULT_THEME_CHOICE;
  }
}

function systemPrefersDark(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-color-scheme: dark)').matches
    : true;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [choice, setChoiceState] = useState<ThemeChoice>(readStoredChoice);
  const [prefersDark, setPrefersDark] = useState<boolean>(systemPrefersDark);

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (event: MediaQueryListEvent) => setPrefersDark(event.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  const theme = resolveTheme(choice, prefersDark);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    root.style.colorScheme = theme === 'light' || theme === 'delirium' || theme === 'wildwood' || theme === 'kingsmarch' ? 'light' : 'dark';
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, choice);
    } catch {
      // localStorage can be unavailable (private mode); theme still applies for this session.
    }
  }, [choice, theme]);

  const setChoice = useCallback((next: ThemeChoice) => setChoiceState(next), []);

  const value = useMemo<ThemeContextValue>(() => ({ choice, theme, setChoice }), [choice, theme, setChoice]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const value = useContext(ThemeContext);
  if (!value) throw new Error('useTheme must be used inside <ThemeProvider>');
  return value;
}
