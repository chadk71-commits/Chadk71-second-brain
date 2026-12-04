import React from 'react';
import { Audio, Sequence, staticFile } from 'remotion';
import { FPS, type VideoConfig } from '../config/schema';
import { allSfx, musicVolume, sfxFile } from '../lib/audio';

/**
 * Three independent audio stems: music, narration, sound effects. Each can be muted, swapped or
 * re-levelled from the config without touching the others (and rendered as separate stems).
 */
export const AudioLayer: React.FC<{ config: VideoConfig; stems?: { music?: boolean; narration?: boolean; sfx?: boolean } }> = ({ config, stems = {} }) => {
  const { music, narration, sfx } = config.audio;
  return (
    <>
      {music.enabled && music.file && stems.music !== false && <Audio src={staticFile(music.file)} volume={(f) => musicVolume(config, f)} />}
      {narration.enabled &&
        stems.narration !== false &&
        narration.lines
          .filter((l) => l.file)
          .map((l) => (
            <Sequence key={l.id} from={Math.round(l.startSec * FPS)} layout="none">
              <Audio src={staticFile(l.file)} volume={narration.volume} />
            </Sequence>
          ))}
      {sfx.enabled &&
        stems.sfx !== false &&
        allSfx(config).map((cue, i) => {
          const file = sfxFile(cue.id);
          if (!file) return null;
          return (
            <Sequence key={`${cue.sceneId}-${i}`} from={cue.frame} layout="none">
              <Audio src={staticFile(file)} volume={(cue.volume ?? 1) * sfx.volume} />
            </Sequence>
          );
        })}
    </>
  );
};
