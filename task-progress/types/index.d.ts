export type TaskStatus = 'pending' | 'in_progress' | 'completed'
export type Task = { id: string; title: string; status: TaskStatus }

declare module 'claude-code' {
  interface PluginState {
    'task-progress': {
      tasks: Task[]
      isHidden: boolean
      dismissed: string[]
      /** Pixel pet: when this turn started, when the celebration ends, when the oops face ends, and a counter for timed redraws */
      turnStart: number | null
      celebrateUntil: number
      oopsUntil: number
      tick: number
    }
  }
}
