export function Logo({ light = false }: { light?: boolean }) {
  return (
    <a className={`logo ${light ? 'is-light' : ''}`} href="#/" aria-label="Easel home">
      <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden>
        <defs>
          <linearGradient id="easel-g" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ff7a59" />
            <stop offset="1" stopColor="#5b5bf0" />
          </linearGradient>
        </defs>
        <rect x="3" y="3" width="26" height="20" rx="5" fill="url(#easel-g)" />
        <path d="M10 29 L14 23 M22 29 L18 23" stroke={light ? '#fff' : '#2a2d3a'} strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="12" cy="11" r="3" fill="#fff" opacity="0.9" />
        <path d="M7 19 L13 14 L17 17 L21 12 L25 19 Z" fill="#fff" opacity="0.85" />
      </svg>
      <span>Easel</span>
    </a>
  )
}
