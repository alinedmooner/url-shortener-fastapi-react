/**
 * Root component: providers, layout and the single page.
 */
import { AppShell } from './app/AppShell'
import { Providers } from './app/Providers'
import { LinksSection } from './features/links/LinksSection'
import { ShortenForm } from './features/links/ShortenForm'

/**
 * Render the application.
 *
 * @returns The application tree.
 */
export function App() {
  return (
    <Providers>
      <AppShell>
        <div className="hero">
          <header className="page__intro">
            <p className="al-eyebrow">Links · Shorten · Track</p>
            <h1>Shorten a link</h1>
            <p className="al-muted page__lede">
              Paste a long URL to get a short one you can share. Every visit is counted.
            </p>
          </header>
          <ShortenForm />
        </div>
        <LinksSection />
      </AppShell>
    </Providers>
  )
}
