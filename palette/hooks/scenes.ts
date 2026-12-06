// Animated backgrounds: pure vector SVG with slow CSS animation only (no flashing), with a base color for dark and light modes

export type SceneId = 'none' | 'stars' | 'aurora' | 'snow' | 'lantern'

export const SCENE_LABELS: Record<SceneId, string> = {
  none: 'No animated background',
  stars: '✦ Starry sky',
  aurora: '✦ Aurora',
  snow: '❄ Snow (Christmas)',
  lantern: '🏮 Lanterns (New Year)',
}

const W = 1600
const H = 1000

/** Seeded random numbers, so the picture is the same every time */
function rng(seed: number) {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

const wrap = (dark: string, light: string, style: string, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice"><style>
  .bg-d { fill: ${dark}; } .bg-l { fill: ${light}; display: none; }
  @media (prefers-color-scheme: light) { .bg-d { display: none; } .bg-l { display: inline; } }
  ${style}
  @media (prefers-reduced-motion: reduce) { * { animation: none !important; } }
</style><rect class="bg-d" width="${W}" height="${H}"/><rect class="bg-l" width="${W}" height="${H}"/>${body}</svg>`

function stars(): string {
  const r = rng(7)
  let dots = ''
  for (let i = 0; i < 190; i++) {
    const size = (r() < 0.1 ? 2.4 + r() * 1.4 : 0.8 + r() * 1.6).toFixed(1)
    const dur = (3 + r() * 5).toFixed(1)
    const delay = (-r() * 8).toFixed(1)
    dots += `<circle class="st" cx="${Math.round(r() * W)}" cy="${Math.round(r() * H * 0.85)}" r="${size}" style="animation-duration:${dur}s;animation-delay:${delay}s"/>`
  }
  return wrap(
    '#0B0F1A',
    '#EEF1F7',
    `.st { fill: #E8ECF7; opacity: .55; animation: tw ease-in-out infinite alternate; }
  @media (prefers-color-scheme: light) { .st { fill: #8A94B0; } }
  @keyframes tw { from { opacity: .15; } to { opacity: .9; } }`,
    dots,
  )
}

function aurora(): string {
  const blob = (cls: string, cx: number, cy: number, rx: number, ry: number, color: string) =>
    `<ellipse class="${cls}" cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${color}" filter="url(#soft)"/>`
  return wrap(
    '#0A1218',
    '#EEF3F4',
    `.a { opacity: .45; animation: drift 34s ease-in-out infinite alternate; }
  .b { opacity: .4; animation: drift2 41s ease-in-out infinite alternate; }
  .c { opacity: .36; animation: drift 47s ease-in-out infinite alternate-reverse; }
  @media (prefers-color-scheme: light) { .a, .b, .c { opacity: .22; } }
  @keyframes drift { from { transform: translate(-120px, 0); } to { transform: translate(140px, 60px); } }
  @keyframes drift2 { from { transform: translate(100px, 40px); } to { transform: translate(-160px, -30px); } }`,
    `<defs><filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="90"/></filter></defs>
  ${blob('a', 450, 260, 520, 170, '#2BB389')}${blob('b', 1100, 220, 480, 150, '#7C6CF0')}${blob('c', 800, 420, 600, 140, '#3FA7D6')}${blob('b', 250, 620, 420, 130, '#E07A8F')}${blob('a', 1350, 600, 460, 140, '#5AD1B0')}`,
  )
}

function snow(): string {
  const r = rng(11)
  let flakes = ''
  for (let i = 0; i < 170; i++) {
    // 30% are large nearby flakes, the rest small distant specks
    const near = r() < 0.3
    const size = (near ? 3.5 + r() * 3 : 1.5 + r() * 2.5).toFixed(1)
    const dur = (near ? 12 + r() * 8 : 18 + r() * 16).toFixed(1)
    const delay = (-r() * 34).toFixed(1)
    flakes += `<circle class="fl${near ? ' near' : ''}" cx="${Math.round(r() * W)}" cy="-20" r="${size}" style="animation-duration:${dur}s;animation-delay:${delay}s"/>`
  }
  return wrap(
    '#0E1A22',
    '#EEF3F6',
    `.fl { fill: #F4F7FA; opacity: .75; animation: fall linear infinite; } .near { opacity: .95; }
  @media (prefers-color-scheme: light) { .fl { fill: #A9B8C6; } }
  @keyframes fall { from { transform: translate(0, 0); } 50% { transform: translate(30px, ${H / 2 + 20}px); } to { transform: translate(-10px, ${H + 40}px); } }
  .glow { opacity: .22; }`,
    `<defs><radialGradient id="rg" cx="50%" cy="100%" r="60%"><stop offset="0" stop-color="#C0392B"/><stop offset="1" stop-color="#C0392B" stop-opacity="0"/></radialGradient></defs>
  <rect class="glow" y="${H * 0.55}" width="${W}" height="${H * 0.45}" fill="url(#rg)"/>${flakes}`,
  )
}

function lantern(): string {
  // Palace lantern: a glowing red gradient body, pale gold ribs, gold caps top and bottom, a Chinese knot and tassels, with a warm halo around it
  const defs = `<defs>
    <radialGradient id="lb" cx="42%" cy="40%" r="68%"><stop offset="0" stop-color="#FF7A4D"/><stop offset=".5" stop-color="#D81E2C"/><stop offset="1" stop-color="#7E0A17"/></radialGradient>
    <radialGradient id="halo"><stop offset="0" stop-color="#FF9A4A" stop-opacity=".32"/><stop offset="1" stop-color="#FF9A4A" stop-opacity="0"/></radialGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F6DA8B"/><stop offset="1" stop-color="#B0802A"/></linearGradient>
  </defs>`
  const fringe = [-8, -4, 0, 4, 8]
    .map(dx => `<line x1="${dx * 0.5}" y1="208" x2="${dx}" y2="252" stroke="#E8B931" stroke-width="1.4" stroke-linecap="round"/>`)
    .join('')
  const one = (x: number, scale: number, delay: number, drop = 90) => `<g transform="translate(${x} 0) scale(${scale})">
    <g class="sw" style="animation-delay:${delay}s">
      <line x1="0" y1="0" x2="0" y2="${74 + drop / scale}" stroke="#B0802A" stroke-width="1.5"/>
      <g transform="translate(0 ${drop / scale})">
        <circle class="halo" cx="0" cy="128" r="100" fill="url(#halo)"/>
        <path d="M-18 70 h36 a4 4 0 0 1 4 4 l4 10 h-52 l4 -10 a4 4 0 0 1 4 -4 z" fill="url(#gold)"/>
        <ellipse cx="0" cy="128" rx="56" ry="46" fill="url(#lb)"/>
        <g fill="none" stroke="#F6C05A" stroke-opacity=".38" stroke-width="1.4">
          <ellipse cx="0" cy="128" rx="38" ry="46"/><ellipse cx="0" cy="128" rx="18" ry="46"/><line x1="0" y1="82" x2="0" y2="174"/>
        </g>
        <ellipse cx="-22" cy="108" rx="14" ry="20" fill="#FFFFFF" fill-opacity=".1"/>
        <path d="M-26 172 h52 l-4 10 a4 4 0 0 1 -4 4 h-36 a4 4 0 0 1 -4 -4 z" fill="url(#gold)"/>
        <line x1="0" y1="186" x2="0" y2="196" stroke="#E8B931" stroke-width="1.6"/>
        <rect x="-5" y="196" width="10" height="10" rx="1.5" transform="rotate(45 0 201)" fill="#C8102E" stroke="#E8B931" stroke-width="1.4"/>
        ${fringe}
      </g>
    </g></g>`
  const r = rng(5)
  let sparks = ''
  for (let i = 0; i < 90; i++) {
    sparks += `<circle class="sp" cx="${Math.round(r() * W)}" cy="${Math.round(200 + r() * H * 0.6)}" r="${(1 + r() * 2).toFixed(1)}" style="animation-delay:${(-r() * 6).toFixed(1)}s"/>`
  }
  return wrap(
    '#1A0B0B',
    '#F7EFE6',
    `.sw { transform-origin: 0 0; animation: swing 5s ease-in-out infinite alternate; }
  @keyframes swing { from { transform: rotate(-3deg); } to { transform: rotate(3deg); } }
  .halo { animation: glow 4s ease-in-out infinite alternate; }
  @keyframes glow { from { opacity: .7; } to { opacity: 1; } }
  .sp { fill: #E8B931; opacity: .5; animation: tw 6s ease-in-out infinite alternate; }
  @keyframes tw { from { opacity: .1; } to { opacity: .7; } }`,
    `${defs}${one(260, 1, 0, 110)}${one(390, 0.75, -1.5, 60)}${one(495, 0.6, -3.1, 150)}${one(585, 0.5, -0.4, 80)}${one(1450, 1, -2.5, 110)}${one(1320, 0.75, -0.8, 60)}${one(1215, 0.6, -2, 150)}${one(1125, 0.5, -3.6, 80)}${sparks}`,
  )
}

/** The background's SVG; undefined for none */
export function sceneSource(id: string): string | undefined {
  switch (id) {
    case 'stars':
      return stars()
    case 'aurora':
      return aurora()
    case 'snow':
      return snow()
    case 'lantern':
      return lantern()
    default:
      return undefined
  }
}
