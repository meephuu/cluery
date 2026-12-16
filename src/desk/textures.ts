import type { CSSProperties } from 'react'

// Procedural textures as SVG data URIs, for paper and stamps (roadmap #t13 brings real art).

function svg(body: string, width: number, height: number): string {
  const doc = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${body}</svg>`
  return `url("data:image/svg+xml,${encodeURIComponent(doc)}")`
}

/** Fine paper grain to lay over paper-coloured surfaces. */
export const PAPER_GRAIN = svg(
  `<filter id="p"><feTurbulence type="fractalNoise" baseFrequency="0.75" numOctaves="3" seed="11" stitchTiles="stitch"/>
     <feColorMatrix values="0 0 0 0 0.35  0 0 0 0 0.27  0 0 0 0 0.16  0 0 0 0.22 0"/></filter>
   <rect width="100%" height="100%" filter="url(#p)"/>`,
  240,
  240,
)

/** Blotchy wear for stamps: multiply over the stamp to knock ink out in places. */
export const STAMP_WEAR = svg(
  `<filter id="w"><feTurbulence type="fractalNoise" baseFrequency="0.08" numOctaves="3" seed="5"/>
     <feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 -2 1.85"/></filter>
   <rect width="100%" height="100%" filter="url(#w)"/>`,
  300,
  120,
)

/** Manila card with grain, for folder covers and insides. */
export function manilaStyle(tone: 'outside' | 'inside' = 'outside'): CSSProperties {
  const base = tone === 'outside' ? '#c9a46a' : '#d8b97f'
  return {
    backgroundColor: base,
    backgroundImage: `${PAPER_GRAIN}, linear-gradient(160deg, rgba(255,240,210,0.25), rgba(90,60,20,0.18))`,
    backgroundSize: '240px 240px, 100% 100%',
  }
}

/** Off-white paper sheet with grain. */
export function paperStyle(): CSSProperties {
  return {
    backgroundColor: '#efe6d2',
    backgroundImage: `${PAPER_GRAIN}, linear-gradient(175deg, rgba(255,255,255,0.35), rgba(120,90,50,0.08))`,
    backgroundSize: '240px 240px, 100% 100%',
  }
}
