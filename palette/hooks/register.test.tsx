import { expect, test } from 'claude-code/testing'

import { FESTIVALS, festivalOn } from './festival'
import { buildTheme, fitText, normalizeHex, PRESETS, previewCard, SWATCHES } from './register'
import { sceneSource } from './scenes'

const PANE = {
  plugin: 'palette',
  component: 'Pane',
  requestId: 'palette',
  props: {
    title: 'Palette',
    isFocused: false,
    bodyColumns: 40,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 30 },
    view: {},
  },
} as const

/** Stands in for the engine's theme, store and pane answers, and records what was called */
type On = Parameters<Extract<Parameters<typeof test>[1], (...args: never[]) => unknown>>[1]

function engine(on: On) {
  const calls: string[] = []
  const store: Record<string, unknown> = {}
  on('clock.now', () => ({ value: Date.UTC(2026, 5, 1) }) as never) // June: no holiday
  on('theme.set', () => (calls.push('theme.set'), { value: { isDrawn: true } }) as never)
  on('theme.clear', () => (calls.push('theme.clear'), { value: {} }) as never)
  on('store.set', (_, e) => {
    const { key, value } = e as unknown as { key: string; value: unknown }
    store[key] = value
    return { value: undefined } as never
  })
  on('store.get', (_, e) => ({ value: store[(e as unknown as { key: string }).key] }) as never)
  on('ui.open', () => (calls.push('ui.open'), { value: { isPlaced: true } }) as never)
  return { calls, store }
}

test('every preset (premium series included) passes the app contrast check', () => {
  for (const [id, p] of Object.entries(PRESETS)) {
    const built = buildTheme(p, p.label)
    expect({ id, error: 'error' in built ? built.error : undefined }).toEqual({ id, error: undefined })
  }
})

test('custom colors without enough contrast are blocked, so no theme the app will not draw is sent', () => {
  const built = buildTheme({ bg: '#202020', text: '#262626', accent: '#2A2A2A' }, 'Too dark')
  expect('error' in built).toBe(true)
})

test('hex code format', () => {
  expect(normalizeHex('#1e2a3a')).toBe('#1E2A3A')
  expect(normalizeHex('1e2a3a')).toBe('#1E2A3A')
  expect(normalizeHex(' #ABCDEF ')).toBe('#ABCDEF')
  expect(normalizeHex('#123')).toBeNull()
  expect(normalizeHex('red')).toBeNull()
})

test('the pane has a preset menu; hex fields are tucked under "Enter hex codes"', async $ => {
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ key: 'in-bg' })).toBeUndefined()
  await ui.press({ key: 'toggle-hex' })
  expect(await ui.find({ key: 'preset' })).toBeDefined()
  for (const k of ['in-bg', 'in-text', 'in-accent', 'apply', 'reset']) {
    expect(await ui.find({ key: k })).toBeDefined()
  }
  await ui.unmount()
})

test('choosing a preset applies and saves it right away', async ($, on) => {
  const { calls, store } = engine(on)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.select({ key: 'preset', value: 'forest' })
  expect(calls).toContain('theme.set')
  expect(store.settings).toMatchObject({ preset: 'forest', bg: '#121A14' })
  expect((await ui.find({ type: 'Text', text: /Applied "Forest"/ }))).toBeDefined()
  await ui.unmount()
})

test('a bad hex code shows a hint; a good one goes into custom and takes effect on apply', async ($, on) => {
  const { calls } = engine(on)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })

  await ui.press({ key: 'toggle-hex' })
  await ui.input({ key: 'in-accent', text: 'orange' })
  expect(await ui.find({ type: 'Text', text: /is not a hex color/ })).toBeDefined()
  expect(calls).not.toContain('theme.set')

  await ui.input({ key: 'in-accent', text: '#ff8800' })
  expect(await ui.find({ type: 'Text', text: /Accent set to #FF8800/ })).toBeDefined()
  expect(calls).not.toContain('theme.set')

  await ui.press({ key: 'apply' })
  expect(calls).toContain('theme.set')
  expect(await ui.find({ type: 'Text', text: /Applied "Custom colors"/ })).toBeDefined()
  await ui.unmount()
})

test('restoring app colors clears the theme', async ($, on) => {
  const { calls } = engine(on)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'reset' })
  expect(calls).toContain('theme.clear')
  expect(await ui.find({ type: 'Text', text: /Restored/ })).toBeDefined()
  await ui.unmount()
})

test('the right-click menu has "Change colors", which opens the pane', async ($, on) => {
  const { calls } = engine(on)
  const ui = await $.ui.mount({ plugin: 'palette', component: 'ContextMenu', props: {}, surface: 'desktop' })
  expect(await ui.find({ type: 'Button', text: /Change colors/ })).toBeDefined()
  await ui.press({ key: 'palette' })
  expect(calls).toContain('ui.open')
  await ui.unmount()
})

test('the /palette command opens the pane', async ($, on) => {
  const { calls } = engine(on)
  const ran = await $.command.run({ command: 'palette', args: '' } as never)
  expect(calls).toContain('ui.open')
  expect(JSON.stringify(ran)).toContain('Opened the palette panel')
})

test('when the command registration is refused, the saved colors still come back', async ($, on) => {
  const { calls, store } = engine(on)
  store.settings = { preset: 'berry', ...PRESETS.berry }
  on('command.register', () => {
    throw new Error('"/palette" refused')
  })
  on('session.start', (_, e) => ({ cwd: (e as { cwd: string }).cwd }) as never)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true } as never)
  expect(calls).toContain('theme.set')
})

test('any background swatch × accent swatch (text fitted automatically) passes the contrast check', () => {
  const failed: string[] = []
  for (const bg of SWATCHES.bg) {
    for (const text of SWATCHES.text) {
      for (const accent of SWATCHES.accent) {
        const fitted = fitText(bg.hex, text.hex)
        const built = buildTheme({ bg: bg.hex, text: fitted, accent: accent.hex }, 'x')
        if ('error' in built) failed.push(`${bg.name}/${text.name}→${fitted}/${accent.name}`)
      }
    }
  }
  expect(failed).toEqual([])
})

test('clicking a dot applies it right away, the chosen one becomes ◉, the "Current selection" block follows; a light background turns the text dark', async ($, on) => {
  const { calls, store } = engine(on)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })

  await ui.press({ key: 'sw-accent-#D4AF7A' })
  expect(calls).toContain('theme.set')
  expect({ name: !!(await ui.find({ type: 'Text', text: 'Champagne Gold' })), ring: (await ui.findAll({ type: 'Text', text: '◉' })).length }).toEqual({ name: true, ring: 1 })

  expect(await ui.find({ type: 'Text', text: ' Glacier' })).toBeDefined()
  expect(await ui.find({ key: 'chosen' })).toBeDefined()
  await ui.press({ key: 'sw-bg-#F4EFE6' })
  expect(store.settings).toMatchObject({ bg: '#F4EFE6', text: '#1C1B1A', accent: '#D4AF7A' })
  expect(await ui.find({ type: 'Text', text: 'Ink' })).toBeDefined()
  expect(await ui.findAll({ type: 'Text', text: '◉' })).toHaveLength(3)
  await ui.unmount()
})

test('the preset menu lists the premium series', async $ => {
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const options = ((await ui.find({ key: 'preset' }))?.props.options ?? []) as Array<{ label: string }>
  expect(options.map(o => o.label)).toContain('✦ Obsidian Gold')
  await ui.unmount()
})
test('the preview card uses the current three colors', () => {
  const c = { bg: '#0B0B0D', text: '#F2EFE9', accent: '#D4AF7A' }
  const svg = previewCard(c)
  for (const hex of [c.bg, c.text, c.accent]) expect(svg).toContain(hex)
  expect(svg).toContain('rx="16"')
})
test('holiday dates: Christmas Dec 15–26, Lunar New Year from a week before New Year’s Eve to the Lantern Festival (UTC+8)', () => {
  const tw = (y: number, m: number, d: number) => Date.UTC(y, m - 1, d) - 8 * 3600_000 + 3600_000
  expect(festivalOn(tw(2026, 12, 6))).toBeUndefined()
  expect(festivalOn(tw(2026, 12, 15))?.id).toBe('christmas')
  expect(festivalOn(tw(2026, 12, 27))).toBeUndefined()
  expect(festivalOn(tw(2027, 2, 1))?.id).toBe('lunar')
  expect(festivalOn(tw(2027, 2, 21))?.id).toBe('lunar')
  expect(festivalOn(tw(2027, 2, 23))).toBeUndefined()
})

test('holiday colors pass the contrast check', () => {
  for (const f of Object.values(FESTIVALS)) expect('error' in buildTheme(f.colors, f.label)).toBe(false)
})

test('animated backgrounds: every scene is pure vector and under the length limit', () => {
  for (const id of ['stars', 'aurora', 'snow', 'lantern']) {
    const svg = sceneSource(id) ?? ''
    expect(svg.startsWith('<svg')).toBe(true)
    expect(svg).not.toMatch(/<image|href|CDATA/)
    expect(svg.length).toBeLessThan(40_000)
  }
  expect(sceneSource('none')).toBeUndefined()
})

test('choosing a background applies it with the colors; previewing a holiday switches to its colors and background', async ($, on) => {
  const sets: Array<Record<string, unknown>> = []
  const store: Record<string, unknown> = {}
  on('clock.now', () => ({ value: Date.UTC(2026, 5, 1) }) as never)
  on('theme.set', (_, e) => (sets.push(e as Record<string, unknown>), { value: { isDrawn: true } }) as never)
  on('store.set', (_, e) => {
    const { key, value } = e as unknown as { key: string; value: unknown }
    store[key] = value
    return { value: undefined } as never
  })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.select({ key: 'scene', value: 'stars' })
  expect(sets.at(-1)).toMatchObject({ backdrop: { scene: 'stars' } })
  expect(store.look).toMatchObject({ scene: 'stars' })

  await ui.select({ key: 'preview', value: 'christmas' })
  expect(sets.at(-1)).toMatchObject({ backdrop: { scene: 'snow' } })
  expect(sets.at(-1)?.colors).toBeDefined()
  expect(store.look).toMatchObject({ preview: '' }) // a preview is not saved
  await ui.unmount()
})

test('the background is drawn by Backdrop', async $ => {
  const ui = await $.ui.mount({ plugin: 'palette', component: 'Backdrop', props: { scene: 'aurora' }, surface: 'desktop' } as never)
  const svg = await ui.find({ type: 'Svg' })
  expect(String(svg?.props.source)).toContain('drift')
  await ui.unmount()
})
