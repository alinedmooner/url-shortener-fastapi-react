/**
 * Form to shorten a URL (container: owns form state and the create mutation).
 */
import { useState, type FormEvent } from 'react'
import { Button, Card, Input } from '../../design-system'
import { useCopyLink } from '../../hooks/useCopyLink'
import { useCreateLink } from './queries'
import { ShortenResult } from './ShortenResult'

/**
 * Convert a `datetime-local` value to an ISO instant in the user's timezone.
 *
 * @param local - Value such as `2027-01-31T12:00`, or empty.
 * @returns The ISO string, or undefined when empty.
 */
function toIso(local: string): string | undefined {
  return local ? new Date(local).toISOString() : undefined
}

/**
 * Render the shorten form and, after success, the new link.
 *
 * @returns The form card.
 */
export function ShortenForm() {
  const [url, setUrl] = useState('')
  const [alias, setAlias] = useState('')
  const [expiry, setExpiry] = useState('')
  const [expiryError, setExpiryError] = useState<string>()
  const create = useCreateLink()
  const copy = useCopyLink()

  const fields = create.error?.fields ?? {}
  const aliasError =
    fields.custom_code ?? (create.error?.status === 409 ? create.error.message : undefined)
  const formError =
    create.error && !Object.keys(fields).length && !aliasError ? create.error.message : undefined

  /**
   * Validate locally, then submit.
   *
   * @param event - Form submission.
   */
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (expiry && new Date(expiry) <= new Date()) {
      setExpiryError('Pick a time in the future.')
      return
    }
    setExpiryError(undefined)
    create.mutate(
      { target_url: url.trim(), custom_code: alias.trim() || undefined, expires_at: toIso(expiry) },
      {
        onSuccess: () => {
          setUrl('')
          setAlias('')
          setExpiry('')
        },
      },
    )
  }

  return (
    <div className="shorten">
      <Card as="section" aria-label="Shorten a link">
        <form className="shorten__form" onSubmit={onSubmit} noValidate>
          <Input
            label="Long URL"
            type="url"
            inputMode="url"
            autoComplete="url"
            placeholder="https://example.com/a/very/long/path"
            prefix="link"
            required
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            error={fields.target_url}
          />
          <div className="shorten__options">
            <Input
              label="Custom alias"
              optional
              helper="4 to 32 letters, digits, hyphens or underscores."
              value={alias}
              onChange={(e) => setAlias(e.target.value)}
              error={aliasError}
            />
            <Input
              label="Expires"
              optional
              type="datetime-local"
              helper="After this, the link answers 410 Gone."
              value={expiry}
              onChange={(e) => setExpiry(e.target.value)}
              error={expiryError ?? fields.expires_at}
            />
          </div>
          {formError ? (
            <p className="shorten__error" role="alert">
              {formError}
            </p>
          ) : null}
          <div>
            <Button
              type="submit"
              icon="arrow-right"
              iconPosition="right"
              loading={create.isPending}
              disabled={!url.trim()}
            >
              Shorten link
            </Button>
          </div>
        </form>
      </Card>
      {create.data ? <ShortenResult link={create.data} onCopy={(u) => void copy(u)} /> : null}
    </div>
  )
}
