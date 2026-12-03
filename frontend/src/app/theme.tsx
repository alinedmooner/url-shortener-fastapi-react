/**
 * Light/dark theme (**Provider** pattern).
 *
 * The theme is written to `<html data-theme>`, where the design system's
 * semantic tokens pick it up, and persisted in `localStorage`. Without a saved
 * choice it follows the operating system.
 */
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

/** Supported themes. */
export type Theme = 'light' | 'dark'

interface ThemeContextValue {
  /** Active theme. */
  theme: Theme
  /** Switch to the other theme. */
  toggle: () => void
}

const STORAGE_KEY = 'theme'
const ThemeContext = createContext<ThemeContextValue | null>(null)

/**
 * Read the initial theme: saved choice first, then the OS preference.
 *
 * @returns The theme to start with.
 */
function initialTheme(): Theme {
  const saved = localStorage.getItem(STORAGE_KEY)
  if (saved === 'light' || saved === 'dark') return saved
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

/**
 * Provide the theme to the tree and keep `<html>` in sync.
 *
 * @param props - Provider props.
 * @param props.children - The application.
 * @returns The provider.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(initialTheme)

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  const toggle = useCallback(() => {
    setTheme((current) => {
      const next = current === 'light' ? 'dark' : 'light'
      localStorage.setItem(STORAGE_KEY, next)
      return next
    })
  }, [])

  const value = useMemo(() => ({ theme, toggle }), [theme, toggle])
  return <ThemeContext value={value}>{children}</ThemeContext>
}

/**
 * Read the theme context.
 *
 * @returns The active theme and a toggle.
 * @throws {Error} When used outside {@link ThemeProvider}.
 */
export function useTheme(): ThemeContextValue {
  const value = use(ThemeContext)
  if (!value) throw new Error('useTheme must be used inside <ThemeProvider>')
  return value
}
