import raw from '../../public/captures/manifest.json';

/** Typed view of public/captures/manifest.json (written by `npm run capture`). */
export type Rect = { x: number; y: number; w: number; h: number };
export type ScreenCapture = { file: string; width: number; height: number; title?: string; rects?: Record<string, Rect> };
export type SequenceCapture = { file: string; width: number; height: number; fps: number; frames: number; title?: string };
export type GameInfo = { id: string; title: string; month?: number | string; theme?: string; thumb?: string };
export type Manifest = {
  generatedAt?: string;
  source?: { repo?: string; commit?: string };
  viewport: { width: number; height: number; dpr: number };
  screens: Record<string, ScreenCapture>;
  sequences: Record<string, SequenceCapture>;
  games?: GameInfo[];
};

export const manifest = raw as unknown as Manifest;
export const VIEW = { w: manifest.viewport?.width ?? 1920, h: manifest.viewport?.height ?? 1080 };
export const FULL: Rect = { x: 0, y: 0, w: VIEW.w, h: VIEW.h };

export const screen = (id: string): ScreenCapture | undefined => manifest.screens?.[id];
export const sequence = (id: string): SequenceCapture | undefined => manifest.sequences?.[id];
export const game = (id: string): GameInfo | undefined => manifest.games?.find((g) => g.id === id || `game-${g.id}` === id);

/** Resolve a focus target: a named rect on a screen, an explicit rect, or the full screen. */
export const rectOf = (screenId: string, focus: string | Rect | undefined): Rect => {
  if (!focus || focus === 'full') return FULL;
  if (typeof focus !== 'string') return focus;
  return screen(screenId)?.rects?.[focus] ?? FULL;
};

/** First screen id that exists (lets scenes degrade gracefully when a capture is missing). */
export const firstScreen = (...ids: string[]) => ids.find((id) => !!screen(id)) ?? ids[0];
export const firstSequence = (...ids: string[]) => ids.find((id) => !!sequence(id));
