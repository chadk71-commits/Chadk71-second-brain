export type SfxCue = {
  /** Seconds from the start of the scene. */
  at: number;
  /** Sound id from public/audio/manifest.json (sfx). */
  id: string;
  volume?: number;
};
