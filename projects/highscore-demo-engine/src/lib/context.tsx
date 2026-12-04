import React, { createContext, useContext } from 'react';
import type { SceneConfig, VideoConfig } from '../config/schema';

const Ctx = createContext<VideoConfig | null>(null);
export const VideoProvider: React.FC<{ config: VideoConfig; children: React.ReactNode }> = ({ config, children }) => <Ctx.Provider value={config}>{children}</Ctx.Provider>;

export const useVideo = (): VideoConfig => {
  const v = useContext(Ctx);
  if (!v) throw new Error('useVideo must be used inside <VideoProvider>');
  return v;
};
export const useColors = () => useVideo().brand.colors;

export type SceneProps = { scene: SceneConfig };
