import { createContext, useContext, useState, useEffect, useCallback } from 'react';

const ThemeContext = createContext(null);

function initialTheme() {
  try {
    const stored = localStorage.getItem('theme');
    if (stored === 'dark' || stored === 'light') return stored === 'dark';
  } catch { /* storage unavailable */ }
  // No stored choice: follow the OS, defaulting to light.
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
}

function initialDensity() {
  try {
    const stored = localStorage.getItem('density');
    if (stored === 'compact' || stored === 'comfortable') return stored;
  } catch { /* storage unavailable */ }
  return 'comfortable';
}

export const ThemeProvider = ({ children }) => {
  const [isDark, setIsDark] = useState(initialTheme);
  const [density, setDensityState] = useState(initialDensity);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    document.documentElement.style.colorScheme = isDark ? 'dark' : 'light';
  }, [isDark]);

  useEffect(() => {
    document.documentElement.dataset.density = density;
  }, [density]);

  const setDensity = useCallback((next) => {
    setDensityState(next);
    try { localStorage.setItem('density', next); } catch { /* ignore */ }
  }, []);

  const toggleTheme = useCallback(() => {
    setIsDark((prev) => {
      const next = !prev;
      // Only an explicit toggle is persisted; otherwise follow the OS.
      try { localStorage.setItem('theme', next ? 'dark' : 'light'); } catch { /* ignore */ }
      return next;
    });
  }, []);

  return (
    <ThemeContext.Provider value={{ isDark, toggleTheme, density, setDensity }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
