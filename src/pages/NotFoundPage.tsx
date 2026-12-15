import { Link } from 'react-router'

export function NotFoundPage() {
  return (
    <main className="safe-page mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 text-center">
      <p className="text-5xl font-extrabold text-accent-600">?</p>
      <h1 className="text-xl font-bold">Diese Seite gibt es nicht.</h1>
      <Link to="/" className="btn-primary">
        Zur Startseite
      </Link>
    </main>
  )
}
