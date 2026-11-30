import { Link } from 'react-router-dom'
import { LogoMark } from './Icons'

export function Brand({ light = false }: { light?: boolean }) {
  return (
    <Link
      to="/"
      className={light ? 'brand brand--light' : 'brand'}
      aria-label="AIRehab — на головну"
    >
      <span className="brand__mark" aria-hidden="true">
        <LogoMark />
      </span>
      <span className="brand__text">
        <span className="brand__name">
          AI<span>Rehab</span>
        </span>
        <span className="brand__tagline">реабілітація з AI</span>
      </span>
    </Link>
  )
}
