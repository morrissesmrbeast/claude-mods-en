/** A color set: background, text and accent, each #RRGGBB */
export type Colors = { bg: string; text: string; accent: string }

/** The chosen preset ('custom' for custom colors, 'none' for the app's own colors) and the hex codes in the panel */
export type Draft = { preset: string } & Colors

/** Animated background and holidays: scene is the background id; festive switches looks during holidays; preview is the holiday being previewed ('' for none) */
export type Look = { scene: string; festive: boolean; preview: string }

declare module 'claude-code' {
  interface PluginState {
    palette: { draft: Draft; message: string; showHex: boolean; look: Look }
  }
}
