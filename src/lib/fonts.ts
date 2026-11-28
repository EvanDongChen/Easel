export interface FontDef {
  family: string
  category: 'sans' | 'serif' | 'display' | 'script' | 'mono'
  weights?: string
}

// Free fonts served by Google Fonts (all OFL / Apache licensed).
export const FONTS: FontDef[] = [
  { family: 'Inter', category: 'sans' },
  { family: 'Poppins', category: 'sans' },
  { family: 'Montserrat', category: 'sans' },
  { family: 'Open Sans', category: 'sans' },
  { family: 'Roboto', category: 'sans' },
  { family: 'Lato', category: 'sans' },
  { family: 'Raleway', category: 'sans' },
  { family: 'Nunito', category: 'sans' },
  { family: 'Work Sans', category: 'sans' },
  { family: 'DM Sans', category: 'sans' },
  { family: 'Archivo Black', category: 'display', weights: '400' },
  { family: 'Anton', category: 'display', weights: '400' },
  { family: 'Bebas Neue', category: 'display', weights: '400' },
  { family: 'Oswald', category: 'display' },
  { family: 'Bungee', category: 'display', weights: '400' },
  { family: 'Righteous', category: 'display', weights: '400' },
  { family: 'Alfa Slab One', category: 'display', weights: '400' },
  { family: 'Abril Fatface', category: 'display', weights: '400' },
  { family: 'Playfair Display', category: 'serif' },
  { family: 'Merriweather', category: 'serif' },
  { family: 'Lora', category: 'serif' },
  { family: 'Libre Baskerville', category: 'serif' },
  { family: 'Cormorant Garamond', category: 'serif' },
  { family: 'DM Serif Display', category: 'serif', weights: '400' },
  { family: 'Pacifico', category: 'script', weights: '400' },
  { family: 'Dancing Script', category: 'script' },
  { family: 'Great Vibes', category: 'script', weights: '400' },
  { family: 'Caveat', category: 'script' },
  { family: 'Satisfy', category: 'script', weights: '400' },
  { family: 'Lobster', category: 'script', weights: '400' },
  { family: 'Permanent Marker', category: 'script', weights: '400' },
  { family: 'Space Mono', category: 'mono', weights: '400;700' },
  { family: 'JetBrains Mono', category: 'mono' },
]

export const DEFAULT_FONT = 'Inter'

let injected = false

/** Adds one stylesheet link for every font so the font picker can preview them. */
export function injectFontStylesheet() {
  if (injected) return
  injected = true
  const families = FONTS.map((f) => {
    const name = f.family.replace(/ /g, '+')
    const w = f.weights ?? '400;700'
    const variants = w.includes(';')
      ? `ital,wght@${w.split(';').flatMap((x) => [`0,${x}`, `1,${x}`]).join(';')}`
      : `wght@${w}`
    return `family=${name}:${variants}`
  })
  const link = document.createElement('link')
  link.rel = 'stylesheet'
  link.href = `https://fonts.googleapis.com/css2?${families.join('&')}&display=swap`
  document.head.appendChild(link)
}

const loaded = new Set<string>()

/** Resolves once the font's glyphs are ready, so canvas text measures correctly. */
export async function ensureFont(family: string, weight: string | number = 400, italic = false) {
  const key = `${family}|${weight}|${italic}`
  if (loaded.has(key)) return
  try {
    await document.fonts.load(`${italic ? 'italic ' : ''}${weight} 32px "${family}"`)
  } catch {
    // Fall back silently; the browser will substitute a system font.
  }
  loaded.add(key)
}
