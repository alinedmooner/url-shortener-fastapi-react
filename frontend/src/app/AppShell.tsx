/**
 * Page chrome: skip link, sticky top bar with brand and theme switch, footer.
 */
import type { ReactNode } from 'react'
import { IconButton, Logo } from '../design-system'
import { useTheme } from './theme'

/**
 * Render the layout around the page content.
 *
 * @param props - Shell props.
 * @param props.children - Main content.
 * @returns The layout.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const { theme, toggle } = useTheme()
  const next = theme === 'light' ? 'dark' : 'light'
  return (
    <>
      <a className="al-skip" href="#main">
        Skip to content
      </a>
      <header className="shell__bar">
        <div className="al-container shell__bar-inner">
          <Logo size={28} small="url shortener" href="/" />
          <IconButton
            icon={theme === 'light' ? 'moon' : 'sun'}
            label={`Switch to ${next} theme`}
            onClick={toggle}
          />
        </div>
      </header>
      <main id="main" className="al-container shell__main">
        {children}
      </main>
      <footer className="al-container shell__footer">
        <p className="al-mono">Alined Labs · FastAPI, PostgreSQL and React reference project.</p>
      </footer>
    </>
  )
}
