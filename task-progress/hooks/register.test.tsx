import { expect, test } from 'claude-code/testing'
import { moodFor } from './register'

const PLAN = 'mcp__ccd_turn__update_plan' as const

const BAND = {
  plugin: 'task-progress',
  component: 'AbovePrompt',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    maxRows: 30,
    bodyColumns: 80,
    scroll: { offset: 0, bodyRows: 29 },
    view: {},
  },
} as const

const SURFACES = ['terminal', 'desktop', 'vscode', 'mobile'] as const

const plan = (items: Array<[string, 'pending' | 'in_progress' | 'completed']>) => ({
  tool: PLAN as typeof PLAN,
  items: items.map(([content, status]) => ({ content, status })),
})

test('draws nothing when there are no tasks', async $ => {
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ text: /Tasks \d/ })).toBeUndefined()
  await ui.unmount()
})

test('the update_plan list is drawn as one row per task on every surface', async ($, on) => {
  on('tool.call', () => ({ result: {} }))
  await $.tool.call(
    plan([
      ['Edit the intro animation', 'completed'],
      ['Fix the login bug', 'in_progress'],
      ['Organize research notes', 'pending'],
    ]),
  )

  for (const surface of SURFACES) {
    const ui = await $.ui.mount({ ...BAND, surface })
    expect((await ui.find({ type: 'Text', text: /Tasks \d/ }))?.text).toContain('1 / 3')
    expect(await ui.find({ text: /Edit the intro animation/ })).toBeDefined()
    expect(await ui.find({ text: /Organize research notes/ })).toBeDefined()
    expect(await ui.findAll({ type: 'Button', text: '×' })).toHaveLength(3)
    await ui.unmount()
  }
})

test('advance / done / start update statuses, and "All done" shows when everything is done', async ($, on) => {
  on('tool.call', () => ({ result: {} }))
  await $.tool.call(plan([['A', 'in_progress'], ['B', 'pending'], ['C', 'pending']]))

  await $.tool.call({ tool: PLAN, advance: true })
  let ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /Tasks \d/ }))?.text).toContain('1 / 3')
  expect((await ui.find({ type: 'Text', text: '●' })) !== undefined).toBe(true)
  await ui.unmount()

  await $.tool.call({ tool: PLAN, done: [2, 3] })
  ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  const head = await ui.find({ type: 'Text', text: /Tasks \d/ })
  expect(head?.text).toContain('3 / 3')
  expect(head?.text).toContain('All done')
  await ui.unmount()
})

test('wrap_up checks off the whole list', async ($, on) => {
  on('tool.call', () => ({ result: {} }))
  await $.tool.call(plan([['A', 'completed'], ['B', 'in_progress'], ['C', 'pending']]))
  await $.tool.call({ tool: 'mcp__ccd_turn__wrap_up', recap: 'Done' })

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  const head = await ui.find({ type: 'Text', text: /Tasks \d/ })
  expect(head?.text).toContain('3 / 3')
  expect(head?.text).toContain('All done')
  expect(await ui.find({ type: 'Text', text: '●' })).toBeUndefined()
  await ui.unmount()
})

test('a failed tool call does not update the list', async ($, on) => {
  on('tool.call', () => ({ deny: 'nope' }))
  await $.tool.call(plan([['A', 'pending']]))

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ text: /Tasks \d/ })).toBeUndefined()
  await ui.unmount()
})

test('TodoWrite shows too', async ($, on) => {
  on('tool.call', () => ({ result: { oldTodos: [], newTodos: [] } }))
  await $.tool.call({
    tool: 'TodoWrite',
    todos: [
      { content: 'Write tests', status: 'completed', activeForm: 'Writing tests' },
      { content: 'Run tests', status: 'pending', activeForm: 'Running tests' },
    ],
  })

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect((await ui.find({ type: 'Text', text: /Tasks \d/ }))?.text).toContain('1 / 2')
  await ui.unmount()
})

test('× removes only that row, "Hide" hides the whole box, and a new list shows again', async ($, on) => {
  on('tool.call', () => ({ result: {} }))
  await $.tool.call(plan([['A', 'completed'], ['B', 'pending']]))

  let ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await ui.press({ key: 'x-1' })
  expect(await ui.find({ type: 'Text', text: /^A( |$)/ })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: /^B( |$)/ })).toBeDefined()
  // the count still covers the whole list
  expect((await ui.find({ type: 'Text', text: /Tasks \d/ }))?.text).toContain('1 / 2')

  await ui.press({ key: 'hide' })
  expect(await ui.find({ text: /Tasks \d/ })).toBeUndefined()
  await ui.unmount()

  await $.tool.call(plan([['C', 'in_progress']]))
  ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /^C( |$)/ })).toBeDefined()
  await ui.unmount()
})

test('steps aside during a survey (hasSurvey)', async ($, on) => {
  on('tool.call', () => ({ result: {} }))
  await $.tool.call(plan([['A', 'pending']]))

  const ui = await $.ui.mount({ ...BAND, props: { ...BAND.props, hasSurvey: true }, surface: 'desktop' })
  expect(await ui.find({ text: /Tasks \d/ })).toBeUndefined()
  await ui.unmount()
})

test('the desktop app uses rounded pill SVG bars; other surfaces keep the built-in Progress', async ($, on) => {
  on('tool.call', () => ({ result: {} }))
  await $.tool.call(plan([['A', 'completed'], ['B', 'in_progress'], ['C', 'pending']]))

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  const all = await ui.findAll({ type: 'Svg' })
  // three bars, plus the pixel pet
  expect(all).toHaveLength(4)
  expect(all.some(n => String(n.props.alt).includes('dozing'))).toBe(true)
  const bars = all.filter(n => !String(n.props.alt).includes('pixel'))
  expect(bars).toHaveLength(3)
  for (const b of bars) expect(String(b.props.source)).toContain('rx="3"')
  expect(String(bars[0]?.props.source)).toContain('#2FB67C') // done: full green
  expect(String(bars[1]?.props.source)).toContain('class="run"') // in progress: sliding segment
  expect(String(bars[2]?.props.source)).not.toContain('#F5A524') // not started: track only
  await ui.unmount()

  const term = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect(await term.findAll({ type: 'Svg' })).toHaveLength(0)
  await term.unmount()
})

test('with no tasks only the pixel pet is left, no box', async $ => {
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop', props: { ...BAND.props, isWorking: true } })
  const svgs = await ui.findAll({ type: 'Svg' })
  expect(svgs.map(n => String(n.props.alt))).toEqual(['Orange pixel character running around'])
  expect(await ui.find({ type: 'Text', text: /Tasks \d/ })).toBeUndefined()
  await ui.unmount()
})
test('an accidental × or hide can be undone with a button', async ($, on) => {
  on('tool.call', () => ({ result: {} }))
  await $.tool.call(plan([['A', 'completed'], ['B', 'pending']]))
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })

  await ui.press({ key: 'x-1' })
  expect(await ui.find({ type: 'Button', text: 'Restore 1' })).toBeDefined()
  await ui.press({ key: 'restore' })
  expect(await ui.find({ type: 'Text', text: /^A( |$)/ })).toBeDefined()

  await ui.press({ key: 'hide' })
  expect(await ui.find({ text: /Tasks \d/ })).toBeUndefined()
  expect(await ui.find({ type: 'Button', text: 'Show tasks (2)' })).toBeDefined()
  await ui.press({ key: 'restore' })
  expect(await ui.find({ text: /Tasks \d/ })).toBeDefined()
  await ui.unmount()
})

test("a new message hides the last turn's tasks; a new list opens the box again", async ($, on) => {
  on('tool.call', () => ({ result: {} }))
  on('prompt.submit', (_, e) => e as never)
  await $.tool.call(plan([['A', 'completed']]))
  await $.prompt.submit({ text: 'Next question' } as never)

  let ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ text: /Tasks \d/ })).toBeUndefined()
  expect(await ui.find({ type: 'Button', text: 'Show tasks (1)' })).toBeDefined()
  await ui.unmount()

  await $.tool.call(plan([['B', 'in_progress']]))
  ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /^B( |$)/ })).toBeDefined()
  await ui.unmount()
})
test('the pixel pet wears a Santa hat at Christmas', async ($, on) => {
  on('clock.now', () => ({ value: Date.UTC(2026, 11, 20, 4) }) as never)
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  const svg = await ui.find({ type: 'Svg' })
  expect(String(svg?.props.source)).toContain('#D7263D')
  await ui.unmount()
})

test('no hat on ordinary days', async ($, on) => {
  on('clock.now', () => ({ value: Date.UTC(2026, 5, 1) }) as never)
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(String((await ui.find({ type: 'Svg' }))?.props.source)).not.toContain('#D7263D')
  await ui.unmount()
})
test('pixel pet: more tired the longer it works, dances when done, startled on errors', () => {
  const base = { now: 1_000_000, isWorking: true, turnStart: 1_000_000, celebrateUntil: 0, oopsUntil: 0 }
  expect(moodFor(base)).toBe('run')
  expect(moodFor({ ...base, now: base.now + 3 * 60_000 })).toBe('tired')
  expect(moodFor({ ...base, now: base.now + 8 * 60_000 })).toBe('exhausted')
  expect(moodFor({ ...base, oopsUntil: base.now + 1 })).toBe('oops')
  expect(moodFor({ ...base, isWorking: false })).toBe('idle')
  expect(moodFor({ ...base, isWorking: false, celebrateUntil: base.now + 1 })).toBe('dance')
  expect(moodFor({ ...base, turnStart: null, now: base.now + 9 * 60_000 })).toBe('run')
})
