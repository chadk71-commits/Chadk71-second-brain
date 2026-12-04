import './fonts';
import React from 'react';
import { AbsoluteFill, Sequence } from 'remotion';
import { AudioLayer } from './components/AudioLayer';
import { Captions } from './components/Captions';
import { parseConfig, sceneStarts, type VideoConfig } from './config/schema';
import { VideoProvider } from './lib/context';
import { SCENES } from './scenes';

export type TrailerProps = {
  config: VideoConfig;
  /** Audio stems to include (all by default). Used to export voice / music / effects separately. */
  stems?: { music?: boolean; narration?: boolean; sfx?: boolean };
};

/** One marketing video = the enabled scenes of a config, back to back, plus audio and captions. */
export const Trailer: React.FC<TrailerProps> = ({ config: raw, stems }) => {
  const config = parseConfig(raw);
  return (
    <VideoProvider config={config}>
      <AbsoluteFill style={{ background: config.brand.colors.deep }}>
        {sceneStarts(config).map(({ scene, from, durationInFrames }) => {
          const Scene = SCENES[scene.type].component;
          return (
            <Sequence key={scene.id} from={from} durationInFrames={durationInFrames} name={scene.label}>
              <Scene scene={scene} />
            </Sequence>
          );
        })}
        <Captions config={config} />
        <AudioLayer config={config} stems={stems} />
      </AbsoluteFill>
    </VideoProvider>
  );
};
