import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { View } from 'react-native';
import { initDb } from '../db/database';
import { getMeta, setMeta, generateDueRecurrences } from '../db/repo';
import { todayStr } from '../logic/dates';
import { ALL_THEME_NAMES, makePalette, type Palette } from '../theme/themes';
import type { SurfaceMode, ThemeName } from '../types';

const SURFACE_MODES: SurfaceMode[] = ['flow', 'static', 'flat'];

interface AppCtx {
  ready: boolean;
  /** 任意写操作后 +1，各屏据此重新查询 */
  revision: number;
  bump: () => void;
  themeName: ThemeName;
  dark: boolean;
  surface: SurfaceMode;
  palette: Palette;
  blurTargetRef: React.RefObject<View | null>;
  blurTargetReady: boolean;
  markBlurTargetReady: () => void;
  setThemeName: (t: ThemeName) => void;
  setDark: (d: boolean) => void;
  setSurface: (s: SurfaceMode) => void;
}

const Ctx = createContext<AppCtx | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [revision, setRevision] = useState(0);
  const [themeName, setThemeNameState] = useState<ThemeName>('green');
  const [dark, setDarkState] = useState(false);
  const [surface, setSurfaceState] = useState<SurfaceMode>('flow');
  const [blurTargetReady, setBlurTargetReady] = useState(false);
  const blurTargetRef = useRef<View | null>(null);

  useEffect(() => {
    initDb();
    try {
      generateDueRecurrences(todayStr()); // 周期记账：把到期账单补记入账
    } catch {
      // 补记失败不阻塞启动
    }
    const t = getMeta('theme', 'green') as ThemeName;
    setThemeNameState(ALL_THEME_NAMES.includes(t) ? t : 'green');
    setDarkState(getMeta('dark', '0') === '1');
    const s = getMeta('surface', 'flow') as SurfaceMode;
    setSurfaceState(SURFACE_MODES.includes(s) ? s : 'flow');
    setReady(true);
  }, []);

  const setThemeName = useCallback((t: ThemeName) => {
    setThemeNameState(t);
    setMeta('theme', t);
  }, []);

  const setDark = useCallback((d: boolean) => {
    setDarkState(d);
    setMeta('dark', d ? '1' : '0');
  }, []);

  const setSurface = useCallback((s: SurfaceMode) => {
    setSurfaceState(s);
    setMeta('surface', s);
  }, []);

  const markBlurTargetReady = useCallback(() => {
    setBlurTargetReady(true);
  }, []);

  const bump = useCallback(() => setRevision((r) => r + 1), []);

  const palette = useMemo(() => makePalette(themeName, dark), [themeName, dark]);

  const value = useMemo(
    () => ({
      ready, revision, bump,
      themeName, dark, surface, palette,
      blurTargetRef, blurTargetReady, markBlurTargetReady,
      setThemeName, setDark, setSurface,
    }),
    [
      ready, revision, bump,
      themeName, dark, surface, palette,
      blurTargetReady, markBlurTargetReady,
      setThemeName, setDark, setSurface,
    ],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error('AppProvider missing');
  return v;
}
