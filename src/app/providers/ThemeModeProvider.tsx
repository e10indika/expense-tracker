import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { CssBaseline } from '@mui/material';
import { ThemeProvider } from '@mui/material/styles';
import { createAppTheme } from '@/theme/theme';
import { useSettings, useUpdateSettings } from '@/hooks/useSettings';
import type { ThemeMode } from '@/models/settings';

const THEME_MODE_KEY = 'theme-mode';

interface ThemeModeContextValue {
  mode: ThemeMode;
  effective: 'light' | 'dark';
  setMode: (mode: ThemeMode) => void;
}

const ThemeModeContext = createContext<ThemeModeContextValue | null>(null);

const isThemeMode = (value: string | null): value is ThemeMode =>
  value === 'light' || value === 'dark' || value === 'system';

const readStoredMode = (): ThemeMode => {
  try {
    const stored = localStorage.getItem(THEME_MODE_KEY);
    return isThemeMode(stored) ? stored : 'system';
  } catch {
    return 'system';
  }
};

const prefersDark = (): boolean => {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
};

interface ThemeModeProviderProps {
  children: ReactNode;
}

export function ThemeModeProvider({ children }: ThemeModeProviderProps) {
  const [mode, setModeState] = useState<ThemeMode>(readStoredMode);
  const [systemDark, setSystemDark] = useState<boolean>(prefersDark);
  const [adopted, setAdopted] = useState(false);
  const { data: persistedSettings } = useSettings();
  const updateSettings = useUpdateSettings();

  // Adopt the persisted setting on first load if it differs from what
  // localStorage seeded. React-blessed render-phase state adjustment.
  if (persistedSettings && !adopted) {
    setAdopted(true);
    if (persistedSettings.themeMode !== mode) {
      setModeState(persistedSettings.themeMode);
    }
  }

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const query = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (event: MediaQueryListEvent) => setSystemDark(event.matches);
    query.addEventListener('change', handler);
    return () => query.removeEventListener('change', handler);
  }, []);

  // Keep localStorage in sync with the active mode (external-system sync).
  useEffect(() => {
    try {
      localStorage.setItem(THEME_MODE_KEY, mode);
    } catch {
      /* best-effort persistence */
    }
  }, [mode]);

  const setMode = useCallback(
    (next: ThemeMode) => {
      setModeState(next);
      updateSettings.mutate({ themeMode: next });
    },
    [updateSettings],
  );

  const effective: 'light' | 'dark' =
    mode === 'system' ? (systemDark ? 'dark' : 'light') : mode;

  const theme = useMemo(() => createAppTheme(effective), [effective]);

  const value = useMemo<ThemeModeContextValue>(
    () => ({ mode, effective, setMode }),
    [mode, effective, setMode],
  );

  return (
    <ThemeModeContext.Provider value={value}>
      <ThemeProvider theme={theme}>
        <CssBaseline enableColorScheme />
        {children}
      </ThemeProvider>
    </ThemeModeContext.Provider>
  );
}

export function useThemeMode(): ThemeModeContextValue {
  const context = useContext(ThemeModeContext);
  if (!context) {
    throw new Error('useThemeMode must be used within a ThemeModeProvider');
  }
  return context;
}
