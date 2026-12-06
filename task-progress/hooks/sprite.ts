// The pixel pet (originally pixel-runner), now living in the task progress box

// Pixel art: # is body, e is eye. Each cell is PX pixels.
const BODY = [
  '..##########..',
  '..##########..',
  '####e####e####',
  '####e####e####',
  '..##########..',
  '..##########..',
]
// Two sets of legs take turns, so it looks like running
const LEGS_A = ['..#.#....#.#..', '..#.#....#.#..']
const LEGS_B = ['...#.#..#.#...', '...#.#..#.#...']

const PX = 2 // was 3; squashed to about 3/4 height
const W = BODY[0]!.length * PX // 42
const H = (BODY.length + 2) * PX // 24
export const TRACK = 600
const ORANGE = '#D97757'

const rects = (rows: string[], top: number, fill: (c: string) => string | null) =>
  rows
    .flatMap((row, y) =>
      [...row].map((c, x) => {
        const f = fill(c)
        return f
          ? `<rect x="${x * PX}" y="${(y + top) * PX}" width="${PX}" height="${PX}" fill="${f}"/>`
          : ''
      }),
    )
    .join('')

// Eye expressions: open = normal, half = tired and half-closed, happy = ^ ^, wide = startled
export type Eyes = 'open' | 'half' | 'happy' | 'wide'
const EYE_ROWS: Record<Eyes, [string, string]> = {
  open: ['####e####e####', '####e####e####'],
  half: ['##############', '###ee###ee####'],
  happy: ['####e####e####', '###e#e##e#e###'],
  wide: ['###ee###ee####', '###ee###ee####'],
}
const bodyWith = (eyes: Eyes) =>
  rects([BODY[0]!, BODY[1]!, ...EYE_ROWS[eyes], BODY[4]!, BODY[5]!], 0, c => (c === '#' ? ORANGE : c === 'e' ? '#1F1F1F' : null))
const body = bodyWith('open')
const legsA = rects(LEGS_A, BODY.length, c => (c === '#' ? ORANGE : null))
const legsB = rects(LEGS_B, BODY.length, c => (c === '#' ? ORANGE : null))

const END = TRACK - W
const TOP = 6 // room above the head for hops and the exclamation mark
export const CH = H + TOP // canvas height: feet touch the bottom edge so it looks like standing on the box
const INK = '#F0EEE6'

// Shared interaction styles: hops twice and shows "!" on hover; reacts and says "Hi!" when clicked (focused)
// Interactive mode puts the SVG in a sandboxed frame; when the frame's color scheme differs from the app's, the browser paints an opaque background behind it.
// Declaring light dark makes it follow the app's scheme, and an explicit transparent background lets the pet blend into the chat
const SHARED = `
  :root, svg { color-scheme: light dark; background: transparent !important; }
  .char { outline: none; cursor: pointer; }
  .hop, .react { transform-box: fill-box; transform-origin: 50% 100%; }
  .bang, .hi { opacity: 0; transition: opacity .15s; }
  .char:hover .hop { animation: hop .5s ease-out 2; }
  .char:hover .bang { opacity: 1; }
  .char:active .hop { animation: hop .25s ease-out 1; }
  .char:focus .bang { opacity: 0; }
  .char:focus .hi { animation: say 2.4s ease-out 1 forwards; }
  @keyframes hop { 0%, 100% { transform: translateY(0); } 40% { transform: translateY(-4px); } }
  @keyframes say { 0% { opacity: 0; } 10%, 75% { opacity: 1; } 100% { opacity: 0; } }
  @media (prefers-reduced-motion: reduce) {
    .char:hover .hop, .char:active .hop, .char:focus .react { animation: none; }
  }
`

// The "!" above the head and the "Hi!" beside it, in the character's own coordinates
const bang = `<text class="bang" x="${W + 2}" y="8" font-family="monospace" font-weight="bold" font-size="11" fill="${INK}">!</text>`
const bubbles = `${bang}
  <text class="hi" x="${W + 4}" y="6" font-family="sans-serif" font-weight="bold" font-size="11" fill="${INK}">Hi!</text>`

const svg = (style: string, inner: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges" viewBox="0 0 ${TRACK} ${CH}" width="${TRACK}" height="${CH}"><style>${SHARED}${style}</style>${inner}</svg>`

// Working: runs left and right; a click makes it spin in place
export const runSource = (hat = '') => svg(
  `
  .runner { animation: run 9s linear infinite; }
  .bob { animation: bob .3s steps(2) infinite; }
  .a { animation: legA .3s steps(1) infinite; }
  .b { animation: legB .3s steps(1) infinite; }
  .char:focus .react { transform-origin: 50% 50%; animation: spin .6s ease-in-out 1; }
  @keyframes run {
    0%     { transform: translate(0px, ${TOP}px) scaleX(1); }
    49.99% { transform: translate(${END}px, ${TOP}px) scaleX(1); }
    50%    { transform: translate(${TRACK}px, ${TOP}px) scaleX(-1); }
    99.99% { transform: translate(${W}px, ${TOP}px) scaleX(-1); }
    100%   { transform: translate(0px, ${TOP}px) scaleX(1); }
  }
  @keyframes bob  { 0% { transform: translateY(0); } 100% { transform: translateY(-2px); } }
  @keyframes legA { 0% { opacity: 1; } 50% { opacity: 0; } }
  @keyframes legB { 0% { opacity: 0; } 50% { opacity: 1; } }
  @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
  @media (prefers-reduced-motion: reduce) {
    .runner, .bob, .a, .b { animation: none; }
    .runner { transform: translate(24px, ${TOP}px); }
    .b { opacity: 0; }
  }`,
  `<g class="runner"><g class="char" tabindex="0"><title>Hi!</title>
    <rect x="-4" y="-${TOP}" width="${W + 8}" height="${CH}" fill="transparent"/>
    <g class="hop"><g class="react"><g class="bob">${body}${hat}<g class="a">${legsA}</g><g class="b">${legsB}</g></g></g></g>${bang}
  </g></g>`,
)

const solid = rects(BODY, 0, c => (c === '.' ? null : ORANGE)) // eye cells painted body color first
const seat = rects(LEGS_A.slice(0, 1), BODY.length, c => (c === '#' ? ORANGE : null))
const SIT_X = 24
const zs = [0, 1, 2]
  .map(
    i =>
      `<text class="z z${i}" x="${W + 4 + i * 7}" y="${H - 3 - i * 4}" font-family="monospace" font-weight="bold" font-size="${8 + i * 2}" fill="${ORANGE}">z</text>`,
  )
  .join('')

const DARK = '#1F1F1F'
// Eye layers (rows 2 and 3): with full, the body color around the eyes is drawn too, to cover the eyes beneath
const eyeLayer = (rows: [string, string], full = true) =>
  rects(rows, 2, c => (c === 'e' ? DARK : full && c === '#' ? ORANGE : null))
const SHUT = eyeLayer(['##############', '###eee##eee###']) // asleep, eyes closed
const OPEN = eyeLayer(['....e....e....', '....e....e....'], false) // eyes open (dots only, can look left and right)
const JOY = eyeLayer(EYE_ROWS.happy) // ^ ^ when petted
const WIDE = eyeLayer(EYE_ROWS.wide) // poked too many times
const HEART = ['.#.#.', '#####', '.###.', '..#..']
const heart = rects(HEART, 0, c => (c === '#' ? '#E8586B' : null))
const BALL = ['.bb.', 'bwbb', 'bbwb', '.bb.']
const ball = rects(BALL, 0, c => (c === 'b' ? '#7CC4E8' : c === 'w' ? '#F4F4F4' : null))
const BALL_X = W + 60
const ROLL = 2.6 // seconds for the ball to roll out and back

// Words that pop up on click, driven by SMIL (the sandboxed frame runs no scripts, but SVG's built-in click animation works)
const say = (text: string, begin: string, dur: number, color = INK) =>
  `<text x="${W + 4}" y="6" font-family="sans-serif" font-weight="bold" font-size="11" fill="${color}" opacity="0">${text}<set attributeName="opacity" to="1" begin="${begin}" dur="${dur}s"/></text>`

// Stacked transparent click layers: each click hides the top one so the next click hits the next layer, giving a different reaction every time; the last layer resets them all
const tap = (n: number, last: boolean) =>
  `<rect id="tap${n}" class="tap" x="-4" y="-${TOP}" width="${W + 8}" height="${CH}" fill="transparent">${
    last
      ? ''
      : `<set attributeName="visibility" to="hidden" begin="tap${n}.click" fill="freeze"/><set attributeName="visibility" to="visible" begin="tap4.click" fill="freeze"/>`
  }</rect>`

const HOP = `tap2.click; toy.click+${ROLL}s`
// After a click or a ball kick, stay awake for 8 seconds wherever the mouse is
const WAKE = 'toy.click; tap1.click; tap2.click; tap3.click; tap4.click'
const stayAwake = `<set attributeName="visibility" to="hidden" begin="${WAKE}" dur="8s"/>`

// Idle: dozes on the left. Wakes up and looks at you when the mouse comes near, gets petted when it rests on it, reacts differently to each click, and has a ball to play with
export const idleSource = (hat = '') => svg(
  `
  text { pointer-events: none; }
  .tap, .toy { cursor: pointer; }
  .breathe { animation: breathe 2.4s ease-in-out infinite; }
  .z { opacity: 0; animation: float 3s ease-out infinite; }
  .z1 { animation-delay: 1s; }
  .z2 { animation-delay: 2s; }
  .shut { animation: nap 20s steps(1) infinite; }
  .look { animation: glance 20s steps(1) infinite; }
  .zs { animation: zz 20s steps(1) infinite; }
  .yawn { opacity: 0; animation: yawn 20s steps(1) infinite; }
  .joy { opacity: 0; transition: opacity .15s; }
  .pet { opacity: 0; }
  .lid, .zfade { transition: opacity .2s 5s; }
  .area:hover .lid, .area:hover .zfade { opacity: 0; transition-delay: 0s; }
  .area:hover .look { animation: none; transform: none; }
  .zl:hover ~ .char .look { transform: translateX(-2px); }
  .zr:hover ~ .char .look, .toy:hover ~ .char .look { transform: translateX(2px); }
  .char:hover .joy { opacity: 1; transition-delay: 1.2s; }
  .char:hover .pet { animation: pet 1.6s ease-out 1.2s infinite; }
  .pet2 { animation-delay: 2s !important; }
  @keyframes breathe { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(1px); } }
  @keyframes float {
    0%   { opacity: 0; transform: translate(0, 0); }
    30%  { opacity: .9; }
    100% { opacity: 0; transform: translate(4px, -6px); }
  }
  @keyframes nap { 0% { opacity: 1; } 72% { opacity: 0; } 90% { opacity: 1; } }
  @keyframes glance { 0% { transform: none; } 76% { transform: translateX(-2px); } 81% { transform: translateX(2px); } 86% { transform: none; } }
  @keyframes zz { 0% { opacity: 1; } 70% { opacity: 0; } 92% { opacity: 1; } }
  @keyframes yawn { 0% { opacity: 0; } 86% { opacity: 1; } 90% { opacity: 0; } }
  @keyframes pet { 0% { opacity: 0; transform: translate(0, 0); } 20% { opacity: 1; } 100% { opacity: 0; transform: translate(3px, -4px); } }
  @media (prefers-reduced-motion: reduce) {
    .breathe, .z, .shut, .look, .zs, .yawn, .pet { animation: none !important; }
    .z0 { opacity: .8; }
  }`,
  `<g class="area" transform="translate(${SIT_X}, ${TOP})">
    <rect class="zl" x="-${SIT_X}" y="-${TOP}" width="${SIT_X - 4}" height="${CH}" fill="transparent"/>
    <rect class="zr" x="${W + 4}" y="-${TOP}" width="280" height="${CH}" fill="transparent"/>
    <g id="toy" class="toy" transform="translate(${BALL_X}, ${H - 8})"><title>Throw me the ball!</title>
      <g><animateTransform attributeName="transform" type="translate" values="0 0;200 0;200 0;0 0" keyTimes="0;.4;.55;1" calcMode="spline" keySplines=".2 .7 .4 1;0 0 1 1;.5 0 .5 1" dur="${ROLL}s" begin="toy.click"/>
        <g><animateTransform attributeName="transform" type="rotate" values="0 4 4;720 4 4;720 4 4;0 4 4" keyTimes="0;.4;.55;1" dur="${ROLL}s" begin="toy.click"/>
          <rect x="-3" y="-3" width="14" height="14" fill="transparent"/>${ball}
        </g>
      </g>
    </g>
    <g class="char"><title>Click me, or rest the mouse on me to pet me</title>
      <rect x="-4" y="-${TOP}" width="${W + 8}" height="${CH}" fill="transparent"/>
      <g transform="translate(${W / 2}, ${H})"><g><animateTransform attributeName="transform" type="scale" values="1 1;.92 1.25;1.12 .9;.98 1.06;1 1" dur="1.2s" begin="tap1.click"/>
      <g><animateTransform attributeName="transform" type="translate" values="0 0;0 -6;0 0;0 -4;0 0" dur=".8s" begin="${HOP}"/>
      <g transform="translate(0, -${H / 2})"><g><animateTransform attributeName="transform" type="rotate" values="0;360" dur=".7s" begin="tap3.click"/>
      <g transform="translate(-${W / 2}, -${H / 2})"><g><animateTransform attributeName="transform" type="translate" values="0 0;-1 0;1 0;-1 0;1 0;-1 0;0 0" dur=".5s" begin="tap4.click"/>
        <g class="breathe">${solid}
          <g><animateTransform attributeName="transform" type="translate" values="0 0;2 0;2 0;0 0" keyTimes="0;.12;.9;1" dur="${ROLL}s" begin="toy.click"/><g class="look">${OPEN}</g></g>
          <g class="lid">${stayAwake}<g class="shut">${SHUT}</g></g><g class="joy">${JOY}</g>
          <g opacity="0">${JOY}<set attributeName="opacity" to="1" begin="${HOP}" dur="1.2s"/></g>
          <g opacity="0">${WIDE}<set attributeName="opacity" to="1" begin="tap4.click" dur="1.6s"/></g>
          ${hat}
        </g>${seat}
      </g></g></g></g></g></g></g>
      <g class="zfade">${stayAwake}<g class="zs">${zs}</g>
      <text class="yawn" x="${W + 4}" y="6" font-family="sans-serif" font-size="10" fill="${INK}">Yawn~</text></g>
      <g class="pet" transform="translate(${W - 4}, -1)"><g transform="scale(.8)">${heart}</g></g>
      <g class="pet pet2" transform="translate(${W + 4}, -2)"><g transform="scale(.6)">${heart}</g></g>
      ${say('Hi!', 'tap1.click', 2)}
      <g opacity="0" transform="translate(${W + 4}, -2)"><g>${heart}<animateTransform attributeName="transform" type="translate" values="0 4;0 -4" dur="1.2s" begin="${HOP}"/></g><set attributeName="opacity" to="1" begin="${HOP}" dur="1.2s"/></g>
      ${say('Whee~', 'tap3.click', 1.2)}
      ${say('Stop poking!', 'tap4.click', 1.8, ORANGE)}
      ${say('Again!', `toy.click+${ROLL}s`, 1.4, ORANGE).replace(`x="${W + 4}"`, `x="${W + 22}"`)}
      ${tap(4, true)}${tap(3, false)}${tap(2, false)}${tap(1, false)}
    </g>
  </g>`,
)

export const RUN_SOURCE = runSource()
export const IDLE_SOURCE = idleSource()

// Holiday hats: drawn in the 3 spare pixel rows above the head (the Santa hat's brim covers the top row of the head)
const SANTA = ['..........ww..', '.......rrrr...', '.....rrrrrr...', '..wwwwwwwwww..']
const LUNAR = ['......gg......', '....rrrrrr....', '...rrrrrrrr...']
export const HATS: Record<'christmas' | 'lunar', string> = {
  christmas: rects(SANTA, -3, c => (c === 'r' ? '#D7263D' : c === 'w' ? '#F4F4F4' : null)),
  lunar: rects(LUNAR, -3, c => (c === 'r' ? '#C8102E' : c === 'g' ? '#E8B931' : null)),
}
// ---- More moods ----------------------------------------------------------

/** The pet's moods: idle (dozing), run, tired, exhausted, dance (celebrate), oops (startled) */
export type Mood = 'idle' | 'run' | 'tired' | 'exhausted' | 'dance' | 'oops'

const SWEAT = '#7CC4E8'
const sweat = (x: number, delay: number) =>
  `<rect class="drop" x="${x}" y="2" width="2" height="3" fill="${SWEAT}" style="animation-delay:${delay}s"/>`

/** Running (tired versions): the more tired, the slower and draggier it runs, sweating, and when exhausted it stops to catch its breath */
function runner(hat: string, mood: 'tired' | 'exhausted') {
  const slow = mood === 'tired'
  const lap = slow ? 14 : 24
  const step = slow ? 0.45 : 0.7
  const E = END
  // exhausted: stops to catch its breath every so often
  const track = slow
    ? `0% { transform: translate(0px, ${TOP}px) scaleX(1); }
    49.99% { transform: translate(${E}px, ${TOP}px) scaleX(1); }
    50% { transform: translate(${TRACK}px, ${TOP}px) scaleX(-1); }
    99.99% { transform: translate(${W}px, ${TOP}px) scaleX(-1); }
    100% { transform: translate(0px, ${TOP}px) scaleX(1); }`
    : `0% { transform: translate(0px, ${TOP}px) scaleX(1); }
    16% { transform: translate(${E * 0.3}px, ${TOP}px) scaleX(1); }
    26% { transform: translate(${E * 0.3}px, ${TOP}px) scaleX(1); }
    49.99% { transform: translate(${E}px, ${TOP}px) scaleX(1); }
    50% { transform: translate(${TRACK}px, ${TOP}px) scaleX(-1); }
    66% { transform: translate(${TRACK - E * 0.3}px, ${TOP}px) scaleX(-1); }
    76% { transform: translate(${TRACK - E * 0.3}px, ${TOP}px) scaleX(-1); }
    99.99% { transform: translate(${W}px, ${TOP}px) scaleX(-1); }
    100% { transform: translate(0px, ${TOP}px) scaleX(1); }`
  const huff = slow
    ? ''
    : `<text class="huff" x="${W + 2}" y="6" font-family="sans-serif" font-size="9" fill="${INK}">Huff…</text>`
  return svg(
    `
  .runner { animation: run ${lap}s linear infinite; }
  .bob { animation: bob ${step}s steps(2) infinite; }
  .a { animation: legA ${step}s steps(1) infinite; }
  .b { animation: legB ${step}s steps(1) infinite; }
  .drop { opacity: 0; animation: drip 1.4s ease-in infinite; }
  .huff { opacity: 0; animation: huff ${lap / 2}s steps(1) infinite; }
  @keyframes run { ${track} }
  @keyframes bob  { 0% { transform: translateY(0); } 100% { transform: translateY(${slow ? 1 : 2}px); } }
  @keyframes legA { 0% { opacity: 1; } 50% { opacity: 0; } }
  @keyframes legB { 0% { opacity: 0; } 50% { opacity: 1; } }
  @keyframes drip { 0% { opacity: 0; transform: translateY(0); } 20% { opacity: 1; } 100% { opacity: 0; transform: translateY(8px); } }
  @keyframes huff { 0%, 31% { opacity: 0; } 32%, 52% { opacity: 1; } 53% { opacity: 0; } }
  @media (prefers-reduced-motion: reduce) {
    .runner, .bob, .a, .b, .drop, .huff { animation: none; }
    .runner { transform: translate(24px, ${TOP}px); }
    .b { opacity: 0; } .drop { opacity: 1; }
  }`,
    `<g class="runner"><g class="char" tabindex="0"><title>${slow ? 'Getting tired…' : 'So tired…'}</title>
    <rect x="-4" y="-${TOP}" width="${W + 8}" height="${CH}" fill="transparent"/>
    <g class="hop"><g class="react"><g class="bob">${bodyWith('half')}${hat}<g class="a">${legsA}</g><g class="b">${legsB}</g></g></g></g>
    ${sweat(W - 1, 0)}${slow ? '' : sweat(-2, 0.7)}${huff}${bang}
  </g></g>`,
  )
}

/** Celebrate: bounces in place, spins, confetti falls, and "Done!" pops up */
function dance(hat: string) {
  const X = 40
  const colors = ['#F5A524', '#2FB67C', '#7CC4E8', '#E07A8F', '#A78BFA', '#F4F4F4']
  let confetti = ''
  for (let i = 0; i < 18; i++) {
    const x = X - 16 + ((i * 37) % (W + 60))
    const dur = (1.1 + ((i * 7) % 9) / 10).toFixed(2)
    const delay = (-((i * 13) % 17) / 10).toFixed(2)
    confetti += `<rect class="cf" x="${x}" y="-4" width="2" height="${i % 3 === 0 ? 3 : 2}" fill="${colors[i % colors.length]}" style="animation-duration:${dur}s;animation-delay:${delay}s"/>`
  }
  return svg(
    `
  .jump { animation: jump .55s ease-in-out infinite; }
  .spin { transform-box: fill-box; transform-origin: 50% 50%; animation: spin2 2.2s ease-in-out infinite; }
  .a { animation: legA .28s steps(1) infinite; }
  .b { animation: legB .28s steps(1) infinite; }
  .cf { animation: fall linear infinite; }
  .yay { transform-box: fill-box; transform-origin: 0 100%; animation: pop 1.1s ease-out infinite alternate; }
  @keyframes jump { 0%, 100% { transform: translateY(0) scale(1.06, .94); } 35% { transform: translateY(-5px) scale(.96, 1.05); } 65% { transform: translateY(0) scale(1.03, .97); } }
  @keyframes spin2 { 0%, 60% { transform: rotate(0); } 85%, 100% { transform: rotate(360deg); } }
  @keyframes legA { 0% { opacity: 1; } 50% { opacity: 0; } }
  @keyframes legB { 0% { opacity: 0; } 50% { opacity: 1; } }
  @keyframes fall { 0% { transform: translateY(0) rotate(0); opacity: 1; } 100% { transform: translateY(${CH + 4}px) rotate(200deg); opacity: .2; } }
  @keyframes pop { from { transform: scale(.9); } to { transform: scale(1.1); } }
  @media (prefers-reduced-motion: reduce) { .jump, .spin, .a, .b, .cf, .yay { animation: none; } .b { opacity: 0; } }`,
    `${confetti}<g transform="translate(${X}, ${TOP})"><g class="char" tabindex="0"><title>All done!</title>
    <rect x="-4" y="-${TOP}" width="${W + 40}" height="${CH}" fill="transparent"/>
    <g class="jump"><g class="spin">${bodyWith('happy')}${hat}<g class="a">${legsA}</g><g class="b">${legsB}</g></g></g>
    <text class="yay" x="${W + 6}" y="10" font-family="sans-serif" font-weight="bold" font-size="11" fill="${ORANGE}">Done!</text>
  </g></g>`,
  )
}

/** Oops: stops and shakes, eyes wide, with "?!" */
function oops(hat: string) {
  return svg(
    `
  .shake { animation: shake .12s linear 6; }
  .q { transform-box: fill-box; transform-origin: 0 100%; animation: pop .3s ease-out 1; }
  .drop { animation: drip 1.4s ease-in infinite; }
  @keyframes shake { 0%, 100% { transform: translateX(0); } 25% { transform: translateX(-1px); } 75% { transform: translateX(1px); } }
  @keyframes pop { from { transform: scale(.4); } to { transform: scale(1); } }
  @keyframes drip { 0% { opacity: 0; transform: translateY(0); } 20% { opacity: 1; } 100% { opacity: 0; transform: translateY(8px); } }
  @media (prefers-reduced-motion: reduce) { .shake, .q, .drop { animation: none; } }`,
    `<g transform="translate(${SIT_X}, ${TOP})"><g class="char" tabindex="0"><title>Huh? Something went wrong</title>
    <rect x="-4" y="-${TOP}" width="${W + 30}" height="${CH}" fill="transparent"/>
    <g class="shake">${bodyWith('wide')}${hat}${legsA}</g>${sweat(W - 1, 0)}
    <text class="q" x="${W + 3}" y="9" font-family="sans-serif" font-weight="bold" font-size="11" fill="${INK}">?!</text>
  </g></g>`,
  )
}

/** The pet's SVG and description for a mood */
export function buddySource(mood: Mood, hat = ''): { source: string; alt: string } {
  switch (mood) {
    case 'idle':
      return { source: idleSource(hat), alt: 'Orange pixel character dozing while sitting' }
    case 'tired':
      return { source: runner(hat, 'tired'), alt: 'Orange pixel character running, a little tired and sweating' }
    case 'exhausted':
      return { source: runner(hat, 'exhausted'), alt: 'Orange pixel character exhausted, stopping to catch its breath' }
    case 'dance':
      return { source: dance(hat), alt: 'Orange pixel character happily dancing to celebrate' }
    case 'oops':
      return { source: oops(hat), alt: 'Orange pixel character startled' }
    default:
      return { source: runSource(hat), alt: 'Orange pixel character running around' }
  }
}