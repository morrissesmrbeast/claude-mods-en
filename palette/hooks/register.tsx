import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, ThemeSetArgs } from 'claude-code'

import type { Colors, Draft, Look } from '../types'
import { FESTIVALS, festivalOn } from './festival'
import type { FestivalId } from './festival'
import { SCENE_LABELS, sceneSource } from './scenes'
import { makeColors } from './make-colors.js'

const PANE = 'palette'
const TITLE = 'Palette'
// /color is a built-in command, so this one is /palette
const COMMAND = 'palette'

/** Presets: each is described by three colors only; makeColors derives the rest */
export const PRESETS: Record<string, { label: string } & Colors> = {
  // Premium series: muted dark backgrounds with metallic or gemstone accents
  obsidian: { label: '✦ Obsidian Gold', bg: '#0B0B0D', text: '#F2EFE9', accent: '#D4AF7A' },
  midnight: { label: '✦ Midnight Silver', bg: '#0E1525', text: '#D9DEE6', accent: '#7CC4E8' },
  burgundy: { label: '✦ Burgundy', bg: '#1E0F14', text: '#F2E8EA', accent: '#E07A8F' },
  emerald: { label: '✦ Emerald Gilt', bg: '#0F1A16', text: '#E9EFE9', accent: '#D4AF7A' },
  graphite: { label: '✦ Graphite Rose Gold', bg: '#1A1B1E', text: '#ECE7E4', accent: '#E0A899' },
  champagne: { label: '✦ Champagne Ivory', bg: '#F4EFE6', text: '#2A241D', accent: '#8A6A2F' },
  // Standard series
  deepsea: { label: 'Deep Sea', bg: '#0F1B2A', text: '#E3ECF5', accent: '#2EC4C4' },
  paper: { label: 'Warm Paper', bg: '#EFE6D3', text: '#2A241D', accent: '#2F5D8C' },
  forest: { label: 'Forest', bg: '#121A14', text: '#E4EDE4', accent: '#7FB069' },
  berry: { label: 'Berry', bg: '#1C1622', text: '#EEE6F3', accent: '#D58BE0' },
}

/** A color swatch you can click */
export type Swatch = { name: string; hex: string }

export const SWATCHES: Record<'bg' | 'text' | 'accent', Swatch[]> = {
  bg: [
    { name: 'Obsidian', hex: '#0B0B0D' },
    { name: 'Graphite', hex: '#1A1B1E' },
    { name: 'Midnight', hex: '#0E1525' },
    { name: 'Deep Green', hex: '#0F1A16' },
    { name: 'Burgundy', hex: '#1E0F14' },
    { name: 'Plum Gray', hex: '#1C1622' },
    { name: 'Champagne Ivory', hex: '#F4EFE6' },
    { name: 'Mist White', hex: '#EEF0F2' },
  ],
  text: [
    { name: 'Pearl', hex: '#F2EFE9' },
    { name: 'Moonlight', hex: '#D9DEE6' },
    { name: 'Warm Mist', hex: '#E6E1D8' },
    { name: 'Ink', hex: '#1C1B1A' },
    { name: 'Charcoal', hex: '#2A2D33' },
  ],
  accent: [
    { name: 'Champagne Gold', hex: '#D4AF7A' },
    { name: 'Rose Gold', hex: '#E0A899' },
    { name: 'Glacier', hex: '#7CC4E8' },
    { name: 'Sapphire', hex: '#4C7DF0' },
    { name: 'Emerald', hex: '#2BB389' },
    { name: 'Amethyst', hex: '#A78BFA' },
    { name: 'Coral', hex: '#F08A6E' },
    { name: 'Rouge', hex: '#E07A8F' },
  ],
}

/** When the background changes and text and background are both dark (or both light), switch to a readable text color */
export function fitText(bg: string, text: string): string {
  const darkBg = luminance(bg) < 0.4
  const darkText = luminance(text) < 0.4
  if (darkBg !== darkText) return text
  return darkBg ? '#F2EFE9' : '#1C1B1A'
}

const START: Draft = { preset: 'none', ...PRESETS.deepsea! }
const draft = atom({ plugin: 'palette', key: 'draft' } as const, START)
const message = atom({ plugin: 'palette', key: 'message' } as const, '')
const LOOK_START: Look = { scene: 'none', festive: true, preview: '' }
const look = atom({ plugin: 'palette', key: 'look' } as const, LOOK_START)
const showHex = atom({ plugin: 'palette', key: 'showHex' } as const, false)

const FONT = `-apple-system, 'SF Pro Text', 'PingFang TC', 'Segoe UI', system-ui, sans-serif`

/** Apple-style preview card: rounded card, title, secondary text, accent pill button */
export function previewCard(c: Colors): string {
  const ink = fitText(c.accent, c.accent)
  const edge = fitText(c.bg, c.bg)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 96" width="320" height="96">
  <rect x="0.5" y="0.5" width="319" height="95" rx="16" fill="${c.bg}" stroke="${edge}" stroke-opacity=".12"/>
  <text x="20" y="38" font-family="${FONT}" font-size="17" font-weight="600" fill="${c.text}">Preview</text>
  <text x="20" y="62" font-family="${FONT}" font-size="13" fill="${c.text}" fill-opacity=".6">This is how body text looks</text>
  <rect x="216" y="32" width="84" height="32" rx="16" fill="${c.accent}"/>
  <text x="258" y="53" text-anchor="middle" font-family="${FONT}" font-size="13" font-weight="600" fill="${ink}">Button</text>
</svg>`
}

// ---- Color helpers -------------------------------------------------------

/** Accepts #abc123 or abc123 and returns uppercase #ABC123; returns null when invalid */
export function normalizeHex(input: string): string | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(input.trim())
  return m ? `#${m[1]!.toUpperCase()}` : null
}

const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
const toHex = (c: number[]) =>
  `#${c.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`
/** Mix a toward b by t (0–1) */
const mix = (a: string, b: string, t: number) => {
  const x = rgb(a)
  const y = rgb(b)
  return toHex(x.map((v, i) => v + (y[i]! - v) * t))
}
const luminance = (hex: string) => {
  const [r, g, b] = rgb(hex).map(v => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}

/**
 * Build a full theme from three colors: a dark theme for a dark background, a light one for a light background.
 * Returns the theme, or a sentence explaining why the app won't draw it.
 */
export function buildTheme(c: Colors, label: string) {
  const isDark = luminance(c.bg) < 0.4
  const anchors = isDark
    ? {
        'surface-0': c.bg,
        'surface-1': mix(c.bg, '#FFFFFF', 0.04),
        'surface-2': mix(c.bg, '#FFFFFF', 0.07),
        'surface-3': mix(c.bg, '#FFFFFF', 0.1),
        'text-primary': c.text,
        'text-secondary': mix(c.text, c.bg, 0.22),
        'text-muted': mix(c.text, c.bg, 0.38),
      }
    : {
        'surface-0': c.bg,
        'surface-1': mix(c.bg, '#FFFFFF', 0.35),
        'surface-2': mix(c.bg, '#FFFFFF', 0.6),
        'surface-3': mix(c.bg, '#FFFFFF', 0.6),
        'text-primary': c.text,
        'text-secondary': mix(c.text, c.bg, 0.25),
        'text-muted': mix(c.text, c.bg, 0.4),
      }
  const mode = isDark ? 'dark' : 'light'
  try {
    const { theme, problems } = makeColors({
      label,
      only: mode,
      roles: { accent: c.accent },
      [mode]: { gray: { anchors } },
    })
    const blocker = problems.find(line => line.startsWith("Desktop won't paint"))
    return blocker
      ? { error: "These colors don't have enough contrast, so the app won't apply them. Try more difference between text and background." }
      : { theme }
  } catch (err) {
    return { error: `These colors can't be used: ${String(err instanceof Error ? err.message : err)}` }
  }
}

// ---- Applying and saving -------------------------------------------------

/** Which festival applies now: a preview first, otherwise today's date when auto is on */
async function activeFestival($: EngineInterface, lk: Look) {
  if (lk.preview in FESTIVALS) return FESTIVALS[lk.preview as FestivalId]
  if (!lk.festive) return undefined
  try {
    return festivalOn(await $.clock.now())
  } catch {
    return undefined // no clock: treat it as no festival
  }
}

/** Apply a setup (colors + animated background + festival); save it on success so it comes back next time */
async function apply($: EngineInterface, d: Draft) {
  const lk = await read($, look)
  const fest = await activeFestival($, lk)
  const scene = fest ? fest.scene : lk.scene
  await $.store.set('settings', d)
  await $.store.set('look', { ...lk, preview: '' }) // a preview is not saved: next launch goes back to normal

  if (!fest && d.preset === 'none' && scene === 'none') {
    await $.theme.clear()
    await update($, message, () => "Restored the app's original colors")
    return
  }
  const label = fest ? fest.label : (PRESETS[d.preset]?.label ?? 'Custom colors')
  const args: ThemeSetArgs = {}
  if (fest || d.preset !== 'none') {
    const built = buildTheme(fest ? fest.colors : d, label)
    if ('error' in built) {
      await update($, message, () => built.error ?? '')
      return
    }
    args.colors = built.theme
  }
  if (scene !== 'none') args.backdrop = { scene, glass: { blur: 14, opacity: 0.5 } }
  const set = await $.theme.set(args)
  const what = [
    d.preset !== 'none' || fest ? `"${label}"` : '',
    scene !== 'none' ? `background "${SCENE_LABELS[scene as keyof typeof SCENE_LABELS]}"` : '',
  ]
    .filter(Boolean)
    .join(' + ')
  await update($, message, () => (set.isDrawn ? `Applied ${what}` : `Saved ${what}, but themes aren't shown here: ${set.reason}`))
}
async function openPane($: EngineInterface) {
  await $.ui.open({ id: PANE, title: TITLE })
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const started = await next(e)
    // A failed command registration (e.g. a name clash) must not stop the saved colors from coming back
    try {
      await $.command.register({ name: COMMAND, description: 'Open the palette panel to change the interface colors' })
    } catch (err) {
      $.ui.toast(`Palette: the /${COMMAND} command could not be registered; open it from the right-click menu instead`)
    }

    // Bring back the last saved setup (colors, animated background, festival auto)
    const savedLook = (await $.store.get('look')) as Look | undefined
    if (savedLook && typeof savedLook === 'object' && 'scene' in savedLook) await update($, look, () => ({ ...savedLook, preview: '' }))
    const saved = (await $.store.get('settings')) as Draft | undefined
    if (saved && typeof saved === 'object' && 'preset' in saved) await update($, draft, () => saved)
    const lk = await read($, look)
    const d0 = await read($, draft)
    if (d0.preset !== 'none' || lk.scene !== 'none' || (await activeFestival($, lk))) await apply($, d0)
    return started
  })

  on('command.run', { command: COMMAND }, async $ => {
    await openPane($)
    return { text: 'Opened the palette panel.' }
  })

  // Animated background: the theme's backdrop.scene is drawn here
  on('ui.render', { component: 'Backdrop' }, ($, e, next) => {
    if (e.surface !== 'desktop' && e.surface !== 'mobile') return next(e)
    const source = sceneSource(String(e.props.scene ?? ''))
    if (!source) return next(e)
    const { Svg } = $.ui.resolve(e)
    return <Svg source={source} alt="Palette animated background" isInteractive />
  })

  // Adds a "Change colors" row to the desktop app's right-click menu
  on('ui.render', { component: 'ContextMenu' }, ($, e) => {
    const { Button } = $.ui.resolve(e)
    return (
      <Button key="palette" onPress={() => openPane($)}>
        Change colors
      </Button>
    )
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const els = $.ui.resolve(e)
    const { Box, Button, Input, Select, Text } = els
    const Svg = e.surface === 'desktop' && 'Svg' in els ? els.Svg : undefined
    const d = await read($, draft)
    const note = await read($, message)

    const pick = async (value: string) => {
      const p = PRESETS[value]
      const next: Draft = p ? { preset: value, bg: p.bg, text: p.text, accent: p.accent } : { ...d, preset: value }
      await update($, draft, () => next)
      if (value !== 'custom') await apply($, next)
    }

    const field = (key: keyof Colors, label: string) => (
      <Input
        key={`in-${key}`}
        label={label}
        placeholder="#RRGGBB"
        value={d[key]}
        submitLabel="Set"
        onSubmit={async value => {
          const hex = normalizeHex(value)
          if (!hex) {
            await update($, message, () => `"${value}" is not a hex color. Enter a 6-digit code like #1E2A3A`)
            return
          }
          await update($, draft, cur => ({ ...cur, preset: 'custom', [key]: hex }))
          await update($, message, () => `${label} set to ${hex}. Press "Apply hex colors" to use it`)
        }}
      />
    )

    // Clicking a swatch applies it right away; changing the background also keeps the text readable
    const choose = async (key: keyof Colors, hex: string) => {
      const next: Draft = { ...d, preset: 'custom', [key]: hex }
      if (key === 'bg') next.text = fitText(hex, next.text)
      await update($, draft, () => next)
      await apply($, next)
    }

    const nameOf = (key: keyof Colors) => SWATCHES[key].find(s => s.hex === d[key].toUpperCase())?.name ?? d[key]

    // Dot swatches: each dot has its name beside it; the selected one becomes ◉ and bold
    const swatches = (key: keyof Colors, title: string) => (
      <Box key={`group-${key}`} flexDirection="column">
        <Text size="footnote" weight="semibold" dimColor>
          {title}
        </Text>
        <Box flexDirection="row" flexWrap="wrap" columnGap={2}>
          {SWATCHES[key].map(s => {
            const isOn = s.hex === d[key].toUpperCase()
            return (
              <Button key={`sw-${key}-${s.hex}`} label={s.name} plain onPress={() => choose(key, s.hex)}>
                <Text size="heading" color={s.hex}>
                  {isOn ? '◉' : '●'}
                </Text>
                <Text size="footnote" weight={isOn ? 'semibold' : 'regular'} dimColor={!isOn}>
                  {` ${s.name}`}
                </Text>
              </Button>
            )
          })}
        </Box>
      </Box>
    )

    // The three chosen colors get a block of their own
    const chosenRow = (key: keyof Colors, title: string) => (
      <Box key={`now-${key}`} flexDirection="row" columnGap={1}>
        <Text size="footnote" dimColor>
          {title}
        </Text>
        <Text color={d[key]}>●</Text>
        <Text size="footnote" weight="semibold">
          {nameOf(key)}
        </Text>
      </Box>
    )

    const advanced = await read($, showHex)
    const lk = await read($, look)
    const fest = await activeFestival($, lk)

    return (
      <Box flexDirection="column" rowGap={1}>
        <Box key="chosen" flexDirection="column" borderStyle="round" paddingX={2} paddingY="sm" rowGap="xs">
          <Text size="footnote" weight="semibold" dimColor>
            {fest
              ? `Now: ${fest.label}${lk.preview ? ' (preview)' : ' (applied automatically for the holiday)'}`
              : d.preset === 'none'
                ? "Now: the app's original colors"
                : 'Current selection'}
          </Text>
          {Svg && (fest || d.preset !== 'none') ? (
            <Svg key="preview" source={previewCard(fest ? fest.colors : d)} alt="Current colors preview" height={96} />
          ) : null}
          {fest ? (
            <Text size="caption" dimColor>
              Below are your usual colors; they come back when the holiday (or the preview) ends
            </Text>
          ) : null}
          <Box flexDirection="row" flexWrap="wrap" columnGap={3}>
            {chosenRow('bg', 'Background')}
            {chosenRow('text', 'Text')}
            {chosenRow('accent', 'Accent')}
          </Box>
        </Box>
        <Select
          key="preset"
          label="Colors"
          value={d.preset}
          options={[
            { value: 'none', label: "App's original colors" },
            ...Object.entries(PRESETS).map(([value, p]) => ({ value, label: p.label })),
            { value: 'custom', label: 'Custom' },
          ]}
          onSelect={pick}
        />
        {swatches('bg', 'Background')}
        {swatches('text', 'Text')}
        {swatches('accent', 'Accent')}
        <Box key="look" flexDirection="column" rowGap="xs">
          <Text size="footnote" weight="semibold" dimColor>
            Animated background and holidays
          </Text>
          <Select
            key="scene"
            label="Animated background"
            value={lk.scene}
            options={Object.entries(SCENE_LABELS).map(([value, label]) => ({ value, label }))}
            onSelect={async value => {
              await update($, look, cur => ({ ...cur, scene: value }))
              await apply($, await read($, draft))
            }}
          />
          <Button
            key="festive"
            plain
            onPress={async () => {
              await update($, look, cur => ({ ...cur, festive: !cur.festive }))
              await apply($, await read($, draft))
            }}
          >
            <Text>Holiday looks: {lk.festive ? 'On' : 'Off'}</Text>
            <Text size="footnote" dimColor>
              {'  Christmas (Dec 15–26), Lunar New Year (a week before New Year’s Eve to the Lantern Festival)'}
            </Text>
          </Button>
          <Select
            key="preview"
            label="Preview a holiday"
            value={lk.preview}
            options={[
              { value: '', label: 'No preview' },
              ...Object.values(FESTIVALS).map(f => ({ value: f.id, label: f.label })),
            ]}
            onSelect={async value => {
              await update($, look, cur => ({ ...cur, preview: value }))
              await apply($, await read($, draft))
            }}
          />
        </Box>
        <Button key="toggle-hex" plain dimColor onPress={() => update($, showHex, v => !v)}>
          {advanced ? 'Hide hex codes ⌃' : 'Enter hex codes ⌄'}
        </Button>
        {advanced ? (
          <Box key="hex" flexDirection="column" rowGap={1}>
            {field('bg', 'Background')}
            {field('text', 'Text')}
            {field('accent', 'Accent')}
            <Button
              key="apply"
              variant="primary"
              onPress={async () => {
                const next = { ...d, preset: 'custom' }
                await update($, draft, () => next)
                await apply($, next)
              }}
            >
              Apply hex colors
            </Button>
          </Box>
        ) : null}
        <Button
          key="reset"
          plain
          dimColor
          onPress={async () => {
            const next = { ...d, preset: 'none' }
            await update($, draft, () => next)
            await apply($, next)
          }}
        >
          Restore app colors
        </Button>
        {note !== '' && (
          <Text size="footnote" dimColor>
            {note}
          </Text>
        )}
      </Box>
    )
  })
}
