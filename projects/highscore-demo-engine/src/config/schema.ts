import { z } from 'zod';

/**
 * The single source of truth for what a HighScore marketing video is.
 * Every video (teaser, trailer, flagship, affiliate cut, module demo) is one JSON
 * file in /configs that satisfies this schema. The Demo Studio edits those files;
 * the renderer and Remotion Studio read them. No code changes for routine edits.
 */

export const FORMATS = {
  landscape: { width: 1920, height: 1080, label: 'Landscape 16:9 (website, YouTube, presentations)' },
  vertical: { width: 1080, height: 1920, label: 'Vertical 9:16 (Reels, Shorts, TikTok)' },
  square: { width: 1080, height: 1080, label: 'Square 1:1 (feed posts)' },
} as const;
export type FormatId = keyof typeof FORMATS;
export const FPS = 30;

export const SCENE_TYPES = ['problem', 'oneSource', 'measure', 'gamify', 'rewards', 'operations', 'finale'] as const;
export type SceneType = (typeof SCENE_TYPES)[number];

export const sceneSchema = z.object({
  id: z.string(),
  type: z.enum(SCENE_TYPES),
  label: z.string(),
  enabled: z.boolean().default(true),
  durationSec: z.number().min(1).max(120),
  /** On-screen marketing lines for this scene (kept short: they are shouted, not read). */
  text: z.array(z.string()).default([]),
});
export type SceneConfig = z.infer<typeof sceneSchema>;

export const narrationLineSchema = z.object({
  id: z.string(),
  text: z.string(),
  /** Start time in seconds from the beginning of the video. */
  startSec: z.number().min(0),
  /** Audio file under /public (e.g. "audio/vo/default/line-01.mp3"). Empty = caption only. */
  file: z.string().default(''),
  /** Length of the recorded line; used for captions and music ducking. 0 = estimate from the text. */
  durationSec: z.number().min(0).default(0),
});
export type NarrationLine = z.infer<typeof narrationLineSchema>;

export const videoConfigSchema = z.object({
  id: z.string(),
  title: z.string(),
  purpose: z.string().default(''),
  brand: z.object({
    productName: z.string().default('HIGHSCORE'),
    tagline: z.string().default('THE BUSINESS OF WINNING.'),
    statement: z.array(z.string()).default(['Everything connected.', 'Everything measured.', 'Every win rewarded.']),
    /** Optional replacement logo image under /public. Empty = the real HighScore logo drawn in code. */
    logoFile: z.string().default(''),
    colors: z.object({
      electric: z.string().default('#00D4FF'),
      powder: z.string().default('#A8E6FF'),
      gold: z.string().default('#FFD700'),
      navy: z.string().default('#0A1628'),
      deep: z.string().default('#060D18'),
    }),
  }),
  cta: z.object({
    headline: z.string().default('REQUEST A PERSONAL DEMO'),
    subline: z.string().default(''),
    url: z.string().default(''),
  }),
  affiliate: z.object({
    enabled: z.boolean().default(false),
    partnerName: z.string().default(''),
    referralUrl: z.string().default(''),
    showQr: z.boolean().default(true),
    /** Optional partner logo under /public. */
    logoFile: z.string().default(''),
  }),
  audio: z.object({
    music: z.object({
      enabled: z.boolean().default(true),
      file: z.string().default('audio/music/anthem-60.mp3'),
      volume: z.number().min(0).max(1).default(0.8),
      /** Music level while narration is speaking (fraction of volume). */
      duckTo: z.number().min(0).max(1).default(0.42),
    }),
    narration: z.object({
      enabled: z.boolean().default(true),
      volume: z.number().min(0).max(2).default(1),
      lines: z.array(narrationLineSchema).default([]),
    }),
    sfx: z.object({
      enabled: z.boolean().default(true),
      volume: z.number().min(0).max(1).default(0.7),
    }),
    captions: z.object({ enabled: z.boolean().default(true) }),
  }),
  featured: z.object({
    /** Monthly-game clips cut together in the Arena sequence (ids from captures/manifest.json sequences). */
    arenaGames: z.array(z.string()).default([]),
    /** Celebration clip played after the sale. */
    celebration: z.string().default('celebration-legendary'),
    /** Modules shown in the operations scene (ids from src/config/modules.ts). */
    modules: z.array(z.string()).default([]),
  }),
  /** Synthetic demo story data. Invented people and figures only. */
  story: z.object({
    premiumBefore: z.number().default(14136),
    rivalName: z.string().default('Rowan Hale'),
    rivalPremium: z.number().default(16990),
    aboveName: z.string().default('Dev Marlowe'),
    abovePremium: z.number().default(20530),
    agencyName: z.string().default('Summit Ridge Insurance'),
    employee: z.string().default('Imogen Finch'),
    saleLabel: z.string().default('Auto + Home bundle'),
    salePremium: z.number().default(2840),
    saleTokens: z.number().default(24),
    rankFrom: z.number().default(2),
    rankTo: z.number().default(1),
    walletFrom: z.number().default(1216),
    walletTo: z.number().default(1240),
    redeemReward: z.string().default('$25 gift card'),
    redeemPrice: z.number().default(250),
  }),
  scenes: z.array(sceneSchema).min(1),
});
export type VideoConfig = z.infer<typeof videoConfigSchema>;

export const parseConfig = (raw: unknown): VideoConfig => videoConfigSchema.parse(raw);

export const enabledScenes = (c: VideoConfig) => c.scenes.filter((s) => s.enabled);
export const totalSeconds = (c: VideoConfig) => enabledScenes(c).reduce((t, s) => t + s.durationSec, 0);
export const totalFrames = (c: VideoConfig) => Math.max(1, Math.round(totalSeconds(c) * FPS));

/** Start frame of every enabled scene. */
export const sceneStarts = (c: VideoConfig) => {
  let at = 0;
  return enabledScenes(c).map((s) => {
    const from = Math.round(at * FPS);
    at += s.durationSec;
    return { scene: s, from, durationInFrames: Math.round(at * FPS) - from };
  });
};

export const estimateLineSeconds = (text: string) => Math.max(0.8, text.trim().split(/\s+/).length / 2.7 + 0.25);
export const lineSeconds = (l: NarrationLine) => (l.durationSec > 0 ? l.durationSec : estimateLineSeconds(l.text));
