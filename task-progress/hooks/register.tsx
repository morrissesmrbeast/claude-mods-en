import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Task, TaskStatus } from '../types'
import { festivalOn } from './festival'
import { buddySource, CH, HATS, TRACK as BUDDY_W } from './sprite'
import type { Mood } from './sprite'

const tasks = atom({ plugin: 'task-progress', key: 'tasks' } as const, [] as Task[])
const isHidden = atom({ plugin: 'task-progress', key: 'isHidden' } as const, false)
const turnStart = atom({ plugin: 'task-progress', key: 'turnStart' } as const, null as number | null)
const celebrateUntil = atom({ plugin: 'task-progress', key: 'celebrateUntil' } as const, 0)
const oopsUntil = atom({ plugin: 'task-progress', key: 'oopsUntil' } as const, 0)
const tick = atom({ plugin: 'task-progress', key: 'tick' } as const, 0)

/** How long of nonstop work makes it tired, then exhausted; how long celebrations and the oops face last; how long a turn must run to earn a celebration */
export const TIRED_MS = 3 * 60_000
export const EXHAUSTED_MS = 8 * 60_000
const DANCE_MS = 3_000
const OOPS_MS = 3_000
const DANCE_AFTER_MS = 15_000

/** Decide the pixel pet's mood from the current situation */
export function moodFor(o: { now: number; isWorking: boolean; turnStart: number | null; celebrateUntil: number; oopsUntil: number }): Mood {
  if (o.now < o.celebrateUntil) return 'dance'
  if (!o.isWorking) return 'idle'
  if (o.now < o.oopsUntil) return 'oops'
  const worked = o.turnStart === null ? 0 : o.now - o.turnStart
  if (worked >= EXHAUSTED_MS) return 'exhausted'
  if (worked >= TIRED_MS) return 'tired'
  return 'run'
}

async function safeNow($: EngineInterface) {
  try {
    return await $.clock.now()
  } catch {
    return undefined
  }
}

/** Redraw once after a while, so celebrations and the oops face end on time */
function redrawLater($: EngineInterface, ms: number) {
  try {
    $.clock.after(ms, () => void update($, tick, n => n + 1))
  } catch {
    // no clock (e.g. in tests): skip it
  }
}

async function startle($: EngineInterface) {
  const now = await safeNow($)
  if (now === undefined) return
  await update($, oopsUntil, () => now + OOPS_MS)
  redrawLater($, OOPS_MS + 100)
}

const dismissed = atom({ plugin: 'task-progress', key: 'dismissed' } as const, [] as string[])

const ACCENT = '#F5A524'
const DONE = '#2FB67C'

// Rounded pill progress bar (Apple style): fully round ends, a translucent gray track, readable in light and dark themes
const PILL_W = 600
const PILL_H = 6
const R = PILL_H / 2
const TRACK = `<rect width="${PILL_W}" height="${PILL_H}" rx="${R}" fill="rgb(127,127,127)" fill-opacity=".22"/>`

/** Draw the bar by status: done = full green, in progress = an orange segment sliding back and forth, not started = track only */
export function pill(status: TaskStatus): string {
  const fill =
    status === 'completed'
      ? `<rect width="${PILL_W}" height="${PILL_H}" rx="${R}" fill="${DONE}"/>`
      : status === 'in_progress'
        ? `<rect class="run" width="${PILL_W * 0.35}" height="${PILL_H}" rx="${R}" fill="${ACCENT}"/>`
        : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PILL_W} ${PILL_H}" preserveAspectRatio="none" width="${PILL_W}" height="${PILL_H}"><style>
  .run { animation: slide 1.6s ease-in-out infinite alternate; }
  @keyframes slide { from { transform: translateX(0); } to { transform: translateX(${PILL_W * 0.65}px); } }
  @media (prefers-reduced-motion: reduce) { .run { animation: none; } }
</style>${TRACK}${fill}</svg>`
}

const PLAN_TOOL = 'mcp__ccd_turn__update_plan'
const WRAP_TOOL = 'mcp__ccd_turn__wrap_up'

type PlanItem = { content?: unknown; status?: unknown }
type PlanArgs = {
  items?: PlanItem[]
  advance?: boolean
  done?: number[]
  start?: number
}

const asStatus = (s: unknown): TaskStatus =>
  s === 'completed' || s === 'in_progress' ? s : 'pending'

/** Apply the desktop app's update_plan arguments (items replace the whole list; advance / done / start change statuses). */
const applyPlan = (list: Task[], a: PlanArgs): Task[] => {
  if (Array.isArray(a.items)) {
    return a.items.map((it, i) => ({
      id: String(i + 1),
      title: String(it.content ?? ''),
      status: asStatus(it.status),
    }))
  }

  const next = list.map(t => ({ ...t }))

  if (a.advance) {
    const cur = next.find(t => t.status === 'in_progress')
    if (cur) cur.status = 'completed'
    const pend = next.find(t => t.status === 'pending')
    if (pend) pend.status = 'in_progress'
  }

  for (const n of a.done ?? []) {
    const t = next[n - 1]
    if (t) t.status = 'completed'
  }

  const started = typeof a.start === 'number' ? next[a.start - 1] : undefined
  if (started) {
    for (const t of next) if (t.status === 'in_progress') t.status = 'pending'
    started.status = 'in_progress'
  }

  return next
}

/** Whether today is a holiday; without a clock, it is not */
async function todayFestival($: EngineInterface) {
  try {
    return festivalOn(await $.clock.now())
  } catch {
    return undefined
  }
}

/** Bring back the hidden box and every row removed with × */
async function restore($: EngineInterface) {
  await update($, isHidden, () => false)
  await update($, dismissed, () => [])
}

/** Put in a new list, and show it again if it was hidden. */
async function show($: EngineInterface, list: Task[]) {
  await update($, tasks, () => list)
  await update($, isHidden, () => false)
  await update($, dismissed, () => [])
}

export const register: Register = on => {
  // Redraw every 20 seconds: the longer the work, the more the pet goes from running to tired to exhausted
  on('session.start', async ($, e, next) => {
    const result = await next(e)
    try {
      $.clock.every(20_000, () => void update($, tick, n => n + 1))
    } catch {
      // no clock: no timed redraws
    }
    return result
  })

  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined) {
      const now = await safeNow($)
      if (now !== undefined) await update($, turnStart, () => now)
    }
    return next(e)
  })

  // End of a turn: dance to celebrate if it ran long enough or every task is done
  on('turn.complete', async ($, e, next) => {
    const result = await next(e)
    if (e.agentId !== undefined) return result
    const now = await safeNow($)
    const started = await read($, turnStart)
    await update($, turnStart, () => null)
    if (now === undefined) return result
    const list = await read($, tasks)
    const allDone = list.length > 0 && list.every(t => t.status === 'completed')
    if (allDone || (started !== null && now - started >= DANCE_AFTER_MS)) {
      await update($, celebrateUntil, () => now + DANCE_MS)
      redrawLater($, DANCE_MS + 100)
    }
    return result
  })

  // A new message: hide the last turn's tasks first; show() opens the box again when this turn's list arrives
  on('prompt.submit', async ($, e, next) => {
    if ((await read($, tasks)).length > 0) await update($, isHidden, () => true)
    return next(e)
  }).catch(($, e, next) => next(e))

  // The task list of the desktop app's Code tab
  on('tool.call', async ($, e, next) => {
    const ran = await next(e)
    // Any tool error: the pet is startled for a few seconds
    if (ran.isError === true) await startle($)
    if (e.tool !== PLAN_TOOL && e.tool !== WRAP_TOOL) return ran
    if (ran.deny !== undefined || ran.isError === true) return ran

    // At wrap-up the app checks off the whole list; mark everything done here too so the last step isn't stuck at "Not started"
    if (e.tool === WRAP_TOOL) {
      await update($, tasks, list => list.map(t => ({ ...t, status: 'completed' as const })))
      return ran
    }

    const args = e as unknown as PlanArgs
    const list = applyPlan(await read($, tasks), args)
    if (Array.isArray(args.items)) await show($, list)
    else await update($, tasks, () => list)

    return ran
  }).catch(($, e, next) => next(e))

  // The CLI's TodoWrite
  on('tool.call', { tool: 'TodoWrite' }, async ($, e, next) => {
    const ran = await next(e)
    if (ran.deny !== undefined || ran.isError === true) return ran

    await show(
      $,
      e.todos.map((t, i) => ({ id: String(i + 1), title: t.content, status: t.status })),
    )

    return ran
  }).catch(($, e, next) => next(e))

  // The CLI's TaskCreate / TaskUpdate
  on('tool.call', { tool: 'TaskCreate' }, async ($, e, next) => {
    const ran = await next(e)
    if (ran.deny !== undefined || ran.isError === true) return ran

    const id = ran.result?.task?.id
    if (id) {
      const list = await read($, tasks)
      const allDone = list.length > 0 && list.every(t => t.status === 'completed')
      const base = allDone ? [] : list
      await show($, [...base, { id, title: e.subject, status: 'pending' }])
    }

    return ran
  }).catch(($, e, next) => next(e))

  on('tool.call', { tool: 'TaskUpdate' }, async ($, e, next) => {
    const ran = await next(e)
    if (ran.deny !== undefined || ran.isError === true) return ran

    const status = e.status
    await update($, tasks, list =>
      status === 'deleted'
        ? list.filter(t => t.id !== e.taskId)
        : list.map(t =>
            t.id === e.taskId
              ? { ...t, title: e.subject ?? t.title, status: status ?? t.status }
              : t,
          ),
    )

    return ran
  }).catch(($, e, next) => next(e))

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)

    const els = $.ui.resolve(e)
    const { Box, Button, Progress, Text } = els
    // The desktop app draws the pill bars and the pixel pet as SVG; other surfaces keep the built-in Progress
    const Svg = e.surface === 'desktop' && 'Svg' in els ? els.Svg : undefined

    // Pixel pet: runs around while working, dozes when idle; the SVG itself is transparent
    // During holidays the pet wears a hat (Santa hat / red New Year cap)
    const fest = Svg ? await todayFestival($) : undefined
    const hat = fest ? HATS[fest] : ''
    await read($, tick) // read the counter so timed redraws update the mood
    const now = await safeNow($)
    const mood = moodFor({
      now: now ?? 0,
      isWorking: e.props.isWorking,
      turnStart: await read($, turnStart),
      celebrateUntil: await read($, celebrateUntil),
      oopsUntil: await read($, oopsUntil),
    })
    const look = buddySource(mood, hat)
    const buddy = Svg ? (
      <Svg key={`buddy-${mood}`} source={look.source} alt={look.alt} width={BUDDY_W} height={CH} isInteractive />
    ) : null
    const list = await read($, tasks)
    const gone = await read($, dismissed)
    const shown = list.filter(t => !gone.includes(t.id))
    const hidden = await read($, isHidden)
    // "Show tasks": one click brings back a hidden box or rows removed with ×
    const restoreBtn = (
      <Button key="restore" plain dimColor onPress={() => restore($)}>
        {hidden ? `Show tasks (${list.length})` : `Restore ${gone.filter(id => list.some(t => t.id === id)).length}`}
      </Button>
    )
    // No tasks (or the box is hidden): only the pet, no box; a button beside it when there is a list to bring back
    if (shown.length === 0 || hidden) {
      const canRestore = list.length > 0
      if (!buddy && !canRestore) return next(e)
      return (
        <Box flexDirection="row" justifyContent="space-between" alignItems="flex-end">
          {buddy}
          {canRestore ? restoreBtn : null}
        </Box>
      )
    }
    const done = list.filter(t => t.status === 'completed').length
    const allDone = done === list.length

    const row = (t: Task) => {
      const isDone = t.status === 'completed'
      const isRunning = t.status === 'in_progress'
      const tint = isDone ? DONE : ACCENT
      const state = isDone ? 'Done' : isRunning ? 'In progress' : 'Not started'

      const bar = Svg ? (
        // One line: task name and status on the left, the bar on the right, half each
        <Box flexDirection="row" alignItems="center" columnGap={2} flexGrow={1}>
          <Box flexDirection="row" columnGap={1} width="50%" flexShrink={1}>
            <Text size="footnote" wrap="truncate" dimColor={!isDone && !isRunning}>
              {t.title}
            </Text>
            <Text size="footnote" dimColor>
              {state}
            </Text>
          </Box>
          <Box flexGrow={1}>
            <Svg
              key={`bar-${t.id}-${t.status}`}
              source={pill(t.status)}
              alt={`${t.title}: ${state}`}
              height={PILL_H}
            />
          </Box>
        </Box>
      ) : (
        <Box flexGrow={1}>
          <Progress
            label={t.title}
            value={isRunning ? undefined : isDone ? 1 : 0}
            max={1}
            valueText={state}
            color={tint}
          />
        </Box>
      )

      return (
        <Box key={`task-${t.id}`} flexDirection="row" alignItems="center" columnGap={2}>
          <Box width={2}>
            <Text size="footnote" color={isDone ? DONE : isRunning ? ACCENT : undefined} dimColor={!isDone && !isRunning}>
              {isDone ? '✓' : isRunning ? '●' : '○'}
            </Text>
          </Box>
          {bar}
          <Button
            key={`x-${t.id}`}
            label="×"
            plain
            onPress={() => update($, dismissed, ids => [...ids, t.id])}
          />
        </Box>
      )
    }

    // The pet stays outside the box, running along its top edge
    return (
      <Box flexDirection="column">
        {buddy}
        <Box
          key="box"
          flexDirection="column"
          borderStyle="round"
          borderColor={allDone ? DONE : ACCENT}
          paddingX={2}
          paddingY="sm"
          rowGap="xs"
        >
          <Box flexDirection="row" justifyContent="space-between" alignItems="center">
            <Text size="footnote" bold>
              Tasks {done} / {list.length}
              {allDone ? '  All done' : ''}
            </Text>
            <Box flexDirection="row" columnGap={2}>
              {shown.length < list.length ? restoreBtn : null}
              <Button key="hide" label="Hide" plain onPress={() => update($, isHidden, () => true)} />
            </Box>
          </Box>
          {shown.map(row)}
        </Box>
      </Box>
    )
  })
}
