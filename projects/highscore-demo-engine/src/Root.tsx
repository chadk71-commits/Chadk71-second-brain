import React from 'react';
import { Composition, Folder, Still } from 'remotion';
import { CONFIGS } from './config/registry';
import { FORMATS, FPS, parseConfig, totalFrames, type FormatId } from './config/schema';
import { Poster } from './Poster';
import { Trailer, type TrailerProps } from './Trailer';

/**
 * Every config in /configs becomes three compositions: <id>-landscape, <id>-vertical, <id>-square.
 * Duration always follows the config (calculateMetadata), so Studio edits and render-time props
 * can change scene lengths without touching code.
 */
export const RemotionRoot: React.FC = () => (
  <>
    {Object.values(CONFIGS).map((config) => (
      <Folder key={config.id} name={config.id}>
        {(Object.keys(FORMATS) as FormatId[]).map((format) => (
          <Composition
            key={format}
            id={`${config.id}-${format}`}
            component={Trailer as unknown as React.FC<Record<string, unknown>>}
            width={FORMATS[format].width}
            height={FORMATS[format].height}
            fps={FPS}
            durationInFrames={totalFrames(config)}
            defaultProps={{ config } as unknown as Record<string, unknown>}
            calculateMetadata={({ props }) => ({ durationInFrames: totalFrames(parseConfig((props as unknown as TrailerProps).config)) })}
          />
        ))}
      </Folder>
    ))}
    <Folder name="render">
      {(Object.keys(FORMATS) as FormatId[]).map((format) => (
        <Composition
          key={format}
          id={`video-${format}`}
          component={Trailer as unknown as React.FC<Record<string, unknown>>}
          width={FORMATS[format].width}
          height={FORMATS[format].height}
          fps={FPS}
          durationInFrames={totalFrames(CONFIGS['flagship-60'])}
          defaultProps={{ config: CONFIGS['flagship-60'] } as unknown as Record<string, unknown>}
          calculateMetadata={({ props }) => ({ durationInFrames: totalFrames(parseConfig((props as unknown as TrailerProps).config)) })}
        />
      ))}
    </Folder>
    <Folder name="stills">
      {(Object.keys(FORMATS) as FormatId[]).map((format) => (
        <Still key={format} id={`poster-${format}`} component={Poster as unknown as React.FC<Record<string, unknown>>} width={FORMATS[format].width} height={FORMATS[format].height} defaultProps={{ config: CONFIGS['flagship-60'] } as unknown as Record<string, unknown>} />
      ))}
      <Still id="thumbnail" component={Poster as unknown as React.FC<Record<string, unknown>>} width={1280} height={720} defaultProps={{ config: CONFIGS['flagship-60'], thumbnail: true } as unknown as Record<string, unknown>} />
    </Folder>
  </>
);
