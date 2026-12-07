import type { ThemeName } from '../types';

export interface ThemeMeta {
  label: string;
  subtitle: string;
  group: 'classic' | 'editorial';
  swatches: [string, string, string];
  primary: string;
  primaryDark: string;
  fitnessAccent: string;
  onAccent: string;
  lightOnAccent: string;
}

export const THEME_COLORS: Record<ThemeName, ThemeMeta> = {
  crimson: {
    label: '纸红复古',
    subtitle: '米白 · 朱红 · 夜蓝',
    group: 'editorial',
    swatches: ['#F1E6D8', '#AA2B3A', '#28314E'],
    primary: '#AA2B3A',
    primaryDark: '#28314E',
    fitnessAccent: '#E45263',
    onAccent: '#F8F2EA',
    lightOnAccent: '#FBF5EE',
  },
  meadow: {
    label: '麦浪青野',
    subtitle: '麻纸 · 草木 · 麦黄',
    group: 'editorial',
    swatches: ['#F1ECE0', '#117C0D', '#FAC75E'],
    primary: '#117C0D',
    primaryDark: '#0D5C0A',
    fitnessAccent: '#FAC75E',
    onAccent: '#172214',
    lightOnAccent: '#F8F5EC',
  },
  gilded: {
    label: '古纸鎏金',
    subtitle: '奶杏 · 琥珀 · 砖红',
    group: 'editorial',
    swatches: ['#F0DEBF', '#F6C12C', '#B22A2A'],
    primary: '#B22A2A',
    primaryDark: '#841B1B',
    fitnessAccent: '#F6C12C',
    onAccent: '#22140D',
    lightOnAccent: '#FFF5E2',
  },
  green: {
    label: '薄荷绿',
    subtitle: '经典清新',
    group: 'classic',
    swatches: ['#F3F5FA', '#10B981', '#047857'],
    primary: '#10B981',
    primaryDark: '#047857',
    fitnessAccent: '#30D158',
    onAccent: '#06130A',
    lightOnAccent: '#FFFFFF',
  },
  blue: {
    label: '天空蓝',
    subtitle: '经典冷静',
    group: 'classic',
    swatches: ['#F3F5FA', '#3B82F6', '#1D4ED8'],
    primary: '#3B82F6',
    primaryDark: '#1D4ED8',
    fitnessAccent: '#0A84FF',
    onAccent: '#FFFFFF',
    lightOnAccent: '#FFFFFF',
  },
  purple: {
    label: '暮光紫',
    subtitle: '经典典雅',
    group: 'classic',
    swatches: ['#F3F5FA', '#8B5CF6', '#6D28D9'],
    primary: '#8B5CF6',
    primaryDark: '#6D28D9',
    fitnessAccent: '#BF5AF2',
    onAccent: '#FFFFFF',
    lightOnAccent: '#FFFFFF',
  },
  orange: {
    label: '落日橙',
    subtitle: '经典暖阳',
    group: 'classic',
    swatches: ['#F3F5FA', '#F97316', '#C2410C'],
    primary: '#F97316',
    primaryDark: '#C2410C',
    fitnessAccent: '#FF9F0A',
    onAccent: '#1A0D00',
    lightOnAccent: '#FFFFFF',
  },
};

export const EDITORIAL_THEME_NAMES: ThemeName[] = ['crimson', 'meadow', 'gilded'];
export const CLASSIC_THEME_NAMES: ThemeName[] = ['green', 'blue', 'purple', 'orange'];
export const ALL_THEME_NAMES: ThemeName[] = [...EDITORIAL_THEME_NAMES, ...CLASSIC_THEME_NAMES];

export interface Palette {
  primary: string;
  primaryDark: string;
  primarySoft: string;
  /** 深色模式标志 */
  fitness: boolean;
  /** 是否为复古纸感主题 */
  isEditorial: boolean;
  /** 强调色上的文字 */
  onAccent: string;
  /** Hero 渐变卡与主按钮起止色 */
  gradFrom: string;
  gradTo: string;
  /** 渐变上的文字主色 */
  onGrad: string;
  /** 渐变上的次要文字 */
  onGradSub: string;
  bg: string;
  card: string;
  cardBorder: string;
  /** 透光磨砂卡片底色与高光描边 */
  glassBg: string;
  glassBorder: string;
  glassSpecFrom: string;
  glassSpecTo: string;
  /** 磨砂底栏底色 */
  tabBg: string;
  /** 底层流动光晕 3 枚主题色 */
  orbColors: [string, string, string];
  /** 首页三同心圆环配色（花钱/时间/存钱） */
  rings: [string, string, string];
  /** 统计页环形图与排行配色 */
  chartSlices: [string, string, string, string, string, string];
  /** 趋势双柱配色 */
  trendExpense: string;
  trendIncome: string;
  /** 日历热力图基准色（HEX） */
  heatColor: string;
  keyBg: string;
  keyFnBg: string;
  text: string;
  sub: string;
  faint: string;
  border: string;
  income: string;
  danger: string;
  warn: string;
  dim: string;
  onPrimary: string;
  /** 流水图标气泡底色 */
  bubble: string;
  /** 卡片阴影色 */
  shadow: string;
}

const CLASSIC_LIGHT = {
  fitness: false,
  isEditorial: false,
  onGrad: '#FFFFFF',
  onGradSub: 'rgba(255,255,255,0.84)',
  bg: '#F3F5FA',
  card: '#FFFFFF',
  cardBorder: 'rgba(17,24,39,0.06)',
  glassBg: 'rgba(255,255,255,0.72)',
  glassBorder: 'rgba(255,255,255,0.90)',
  glassSpecFrom: 'rgba(255,255,255,0.68)',
  glassSpecTo: 'rgba(255,255,255,0.04)',
  tabBg: 'rgba(248,250,253,0.86)',
  rings: ['#FF375F', '#34C759', '#0A84FF'] as [string, string, string],
  chartSlices: ['#FF375F', '#0A84FF', '#FF9F0A', '#BF5AF2', '#30D158', '#6B7280'] as [string, string, string, string, string, string],
  trendExpense: '#F87171',
  trendIncome: '#34D399',
  keyBg: '#FFFFFF',
  keyFnBg: '#EEF1F6',
  text: '#111827',
  sub: '#6B7280',
  faint: '#9AA3AF',
  border: '#E5E7EB',
  income: '#059669',
  danger: '#EF4444',
  warn: '#F59E0B',
  dim: 'rgba(15,23,42,0.52)',
  onPrimary: '#FFFFFF',
  bubble: '#EEF2F7',
  shadow: 'rgba(15,23,42,0.10)',
};

const CLASSIC_DARK = {
  fitness: true,
  isEditorial: false,
  onGrad: '#FFFFFF',
  onGradSub: 'rgba(255,255,255,0.86)',
  bg: '#000000',
  card: '#1C1C1E',
  cardBorder: 'rgba(255,255,255,0.08)',
  glassBg: 'rgba(28,28,30,0.62)',
  glassBorder: 'rgba(255,255,255,0.14)',
  glassSpecFrom: 'rgba(255,255,255,0.14)',
  glassSpecTo: 'rgba(255,255,255,0.01)',
  tabBg: 'rgba(18,18,20,0.86)',
  rings: ['#FF375F', '#A3FF2E', '#0A84FF'] as [string, string, string],
  chartSlices: ['#FFD60A', '#FF375F', '#0A84FF', '#BF5AF2', '#30D158', '#636366'] as [string, string, string, string, string, string],
  trendExpense: '#FF375F',
  trendIncome: '#30D158',
  keyBg: '#2C2C2E',
  keyFnBg: '#2C2C2E',
  text: '#FFFFFF',
  sub: '#8E8E93',
  faint: '#636366',
  border: '#2C2C2E',
  income: '#30D158',
  danger: '#FF375F',
  warn: '#FF9F0A',
  dim: 'rgba(0,0,0,0.62)',
  onPrimary: '#FFFFFF',
  bubble: '#2C2C2E',
  shadow: 'rgba(0,0,0,0.60)',
};

const EDITORIAL_PALETTES: Record<'crimson' | 'meadow' | 'gilded', { light: Palette; dark: Palette }> = {
  /** 纸红复古：米白 #F1E6D8 / 复古朱红 #AA2B3A / 深海夜蓝 #28314E */
  crimson: {
    light: {
      fitness: false,
      isEditorial: true,
      primary: '#AA2B3A',
      primaryDark: '#28314E',
      primarySoft: 'rgba(170,43,58,0.12)',
      onAccent: '#FBF5EE',
      gradFrom: '#B83343',
      gradTo: '#28314E',
      onGrad: '#FBF5EE',
      onGradSub: 'rgba(251,245,238,0.84)',
      bg: '#F1E6D8',
      card: '#FAF4EB',
      cardBorder: 'rgba(40,49,78,0.09)',
      glassBg: 'rgba(255,250,244,0.62)',
      glassBorder: 'rgba(255,255,255,0.86)',
      glassSpecFrom: 'rgba(255,255,255,0.72)',
      glassSpecTo: 'rgba(255,255,255,0.04)',
      tabBg: 'rgba(250,243,234,0.86)',
      orbColors: ['#AA2B3A', '#28314E', '#D8B088'],
      rings: ['#AA2B3A', '#28314E', '#C98A4B'],
      chartSlices: ['#AA2B3A', '#28314E', '#C98A4B', '#2A6E5C', '#6B7A9E', '#8E8880'],
      trendExpense: '#AA2B3A',
      trendIncome: '#28314E',
      heatColor: '#AA2B3A',
      keyBg: '#FAF4EB',
      keyFnBg: 'rgba(40,49,78,0.075)',
      text: '#242C46',
      sub: '#575F79',
      faint: '#8D8780',
      border: 'rgba(40,49,78,0.11)',
      income: '#2A6E5C',
      danger: '#AA2B3A',
      warn: '#C98A4B',
      dim: 'rgba(20,25,40,0.52)',
      onPrimary: '#FBF5EE',
      bubble: 'rgba(40,49,78,0.08)',
      shadow: 'rgba(40,49,78,0.12)',
    },
    dark: {
      fitness: true,
      isEditorial: true,
      primary: '#E45263',
      primaryDark: '#AA2B3A',
      primarySoft: 'rgba(228,82,99,0.18)',
      onAccent: '#F8F2EA',
      gradFrom: '#D13E50',
      gradTo: '#2D395B',
      onGrad: '#F8F2EA',
      onGradSub: 'rgba(248,242,234,0.84)',
      bg: '#101524',
      card: '#1A2136',
      cardBorder: 'rgba(241,230,216,0.10)',
      glassBg: 'rgba(34,43,70,0.52)',
      glassBorder: 'rgba(241,230,216,0.18)',
      glassSpecFrom: 'rgba(241,230,216,0.16)',
      glassSpecTo: 'rgba(170,43,58,0.04)',
      tabBg: 'rgba(19,25,42,0.86)',
      orbColors: ['#AA2B3A', '#28314E', '#F1E6D8'],
      rings: ['#E45263', '#8CA4DE', '#F1E6D8'],
      chartSlices: ['#E45263', '#8CA4DE', '#E3B482', '#5EC9A7', '#B589D6', '#727C99'],
      trendExpense: '#E45263',
      trendIncome: '#8CA4DE',
      heatColor: '#E45263',
      keyBg: '#232C47',
      keyFnBg: 'rgba(241,230,216,0.09)',
      text: '#F1E6D8',
      sub: '#B1B8CC',
      faint: '#727C99',
      border: 'rgba(241,230,216,0.12)',
      income: '#5EC9A7',
      danger: '#F06475',
      warn: '#E3B482',
      dim: 'rgba(6,9,18,0.68)',
      onPrimary: '#F8F2EA',
      bubble: 'rgba(241,230,216,0.10)',
      shadow: 'rgba(0,0,0,0.58)',
    },
  },

  /** 麦浪青野：麻纸米白 #F1ECE0 / 草木深绿 #117C0D / 麦秆暖黄 #FAC75E */
  meadow: {
    light: {
      fitness: false,
      isEditorial: true,
      primary: '#117C0D',
      primaryDark: '#0D5C0A',
      primarySoft: 'rgba(17,124,13,0.11)',
      onAccent: '#F8F5EC',
      gradFrom: '#199114',
      gradTo: '#0D5C0A',
      onGrad: '#F8F5EC',
      onGradSub: 'rgba(248,245,236,0.85)',
      bg: '#F1ECE0',
      card: '#FAF7F0',
      cardBorder: 'rgba(23,44,21,0.09)',
      glassBg: 'rgba(255,253,247,0.62)',
      glassBorder: 'rgba(255,255,255,0.88)',
      glassSpecFrom: 'rgba(255,255,255,0.76)',
      glassSpecTo: 'rgba(250,199,94,0.06)',
      tabBg: 'rgba(250,247,238,0.86)',
      orbColors: ['#FAC75E', '#117C0D', '#E4BE6D'],
      rings: ['#117C0D', '#E2A62B', '#5D9B59'],
      chartSlices: ['#117C0D', '#E8AE33', '#5D9B59', '#C4684B', '#3B7A75', '#8C9485'],
      trendExpense: '#C4684B',
      trendIncome: '#117C0D',
      heatColor: '#117C0D',
      keyBg: '#FAF7F0',
      keyFnBg: 'rgba(17,124,13,0.08)',
      text: '#192918',
      sub: '#556652',
      faint: '#8B9484',
      border: 'rgba(25,41,24,0.10)',
      income: '#117C0D',
      danger: '#B94A39',
      warn: '#D69A1F',
      dim: 'rgba(14,24,13,0.50)',
      onPrimary: '#F8F5EC',
      bubble: 'rgba(17,124,13,0.085)',
      shadow: 'rgba(17,72,15,0.11)',
    },
    dark: {
      fitness: true,
      isEditorial: true,
      primary: '#FAC75E',
      primaryDark: '#117C0D',
      primarySoft: 'rgba(250,199,94,0.16)',
      onAccent: '#172214',
      gradFrom: '#239D1E',
      gradTo: '#0F590C',
      onGrad: '#F6F2E7',
      onGradSub: 'rgba(246,242,231,0.84)',
      bg: '#0C150D',
      card: '#162418',
      cardBorder: 'rgba(241,236,224,0.10)',
      glassBg: 'rgba(22,38,24,0.54)',
      glassBorder: 'rgba(250,199,94,0.20)',
      glassSpecFrom: 'rgba(250,199,94,0.15)',
      glassSpecTo: 'rgba(17,124,13,0.06)',
      tabBg: 'rgba(16,28,18,0.86)',
      orbColors: ['#117C0D', '#FAC75E', '#2E8F36'],
      rings: ['#FAC75E', '#4AC75B', '#A5D6A7'],
      chartSlices: ['#FAC75E', '#4AC75B', '#88C984', '#EF7568', '#5BB5A2', '#6F7D6C'],
      trendExpense: '#EF7568',
      trendIncome: '#4AC75B',
      heatColor: '#FAC75E',
      keyBg: '#1F3222',
      keyFnBg: 'rgba(250,199,94,0.10)',
      text: '#F1ECE0',
      sub: '#B0BBA9',
      faint: '#6F7D6C',
      border: 'rgba(241,236,224,0.11)',
      income: '#4AC75B',
      danger: '#EF7568',
      warn: '#FAC75E',
      dim: 'rgba(5,10,6,0.68)',
      onPrimary: '#172214',
      bubble: 'rgba(250,199,94,0.11)',
      shadow: 'rgba(0,0,0,0.60)',
    },
  },

  /** 古纸鎏金：奶杏米 #F0DEBF / 琥珀柠黄 #F6C12C / 砖红褐 #B22A2A */
  gilded: {
    light: {
      fitness: false,
      isEditorial: true,
      primary: '#B22A2A',
      primaryDark: '#841B1B',
      primarySoft: 'rgba(178,42,42,0.12)',
      onAccent: '#FFF5E2',
      gradFrom: '#C73630',
      gradTo: '#841B1B',
      onGrad: '#FFF5E2',
      onGradSub: 'rgba(255,245,226,0.86)',
      bg: '#F0DEBF',
      card: '#FAF1E1',
      cardBorder: 'rgba(54,32,22,0.09)',
      glassBg: 'rgba(255,249,239,0.62)',
      glassBorder: 'rgba(255,252,244,0.88)',
      glassSpecFrom: 'rgba(255,255,255,0.78)',
      glassSpecTo: 'rgba(246,193,44,0.09)',
      tabBg: 'rgba(251,242,226,0.86)',
      orbColors: ['#F6C12C', '#B22A2A', '#FFF4DC'],
      rings: ['#B22A2A', '#DF9F0B', '#785A4A'],
      chartSlices: ['#B22A2A', '#E5AD19', '#B97240', '#387653', '#6E5A4F', '#A08573'],
      trendExpense: '#B22A2A',
      trendIncome: '#387653',
      heatColor: '#B22A2A',
      keyBg: '#FAF1E1',
      keyFnBg: 'rgba(178,42,42,0.08)',
      text: '#362016',
      sub: '#765848',
      faint: '#A18674',
      border: 'rgba(54,32,22,0.11)',
      income: '#387653',
      danger: '#B22A2A',
      warn: '#D99B00',
      dim: 'rgba(30,16,10,0.52)',
      onPrimary: '#FFF5E2',
      bubble: 'rgba(178,42,42,0.085)',
      shadow: 'rgba(96,42,24,0.12)',
    },
    dark: {
      fitness: true,
      isEditorial: true,
      primary: '#F6C12C',
      primaryDark: '#B22A2A',
      primarySoft: 'rgba(246,193,44,0.16)',
      onAccent: '#22140D',
      gradFrom: '#CF3A34',
      gradTo: '#861D1D',
      onGrad: '#FFF4DC',
      onGradSub: 'rgba(255,244,220,0.85)',
      bg: '#160F0C',
      card: '#241813',
      cardBorder: 'rgba(240,222,191,0.10)',
      glassBg: 'rgba(42,28,22,0.54)',
      glassBorder: 'rgba(246,193,44,0.22)',
      glassSpecFrom: 'rgba(246,193,44,0.17)',
      glassSpecTo: 'rgba(178,42,42,0.07)',
      tabBg: 'rgba(27,18,14,0.88)',
      orbColors: ['#B22A2A', '#F6C12C', '#F0DEBF'],
      rings: ['#EB5C5C', '#F6C12C', '#F0DEBF'],
      chartSlices: ['#F6C12C', '#EB5C5C', '#D99B58', '#69C48E', '#B58E74', '#85705E'],
      trendExpense: '#EB5C5C',
      trendIncome: '#69C48E',
      heatColor: '#F6C12C',
      keyBg: '#30201A',
      keyFnBg: 'rgba(246,193,44,0.11)',
      text: '#F5E7CF',
      sub: '#C2AE98',
      faint: '#85705E',
      border: 'rgba(240,222,191,0.11)',
      income: '#69C48E',
      danger: '#EB5C5C',
      warn: '#F6C12C',
      dim: 'rgba(10,6,4,0.70)',
      onPrimary: '#22140D',
      bubble: 'rgba(246,193,44,0.11)',
      shadow: 'rgba(0,0,0,0.62)',
    },
  },
};

export function makePalette(name: ThemeName, dark: boolean): Palette {
  if (name === 'crimson' || name === 'meadow' || name === 'gilded') {
    return dark ? EDITORIAL_PALETTES[name].dark : EDITORIAL_PALETTES[name].light;
  }
  const t = THEME_COLORS[name] ?? THEME_COLORS.green;
  if (!dark) {
    return {
      ...CLASSIC_LIGHT,
      primary: t.primary,
      primaryDark: t.primaryDark,
      primarySoft: withAlpha(t.primary, 0.12),
      gradFrom: t.primary,
      gradTo: t.primaryDark,
      onAccent: t.lightOnAccent,
      orbColors: [t.primary, t.primaryDark, '#93C5FD'],
      heatColor: t.primary,
    };
  }
  return {
    ...CLASSIC_DARK,
    primary: t.fitnessAccent,
    primaryDark: t.primary,
    primarySoft: withAlpha(t.fitnessAccent, 0.16),
    gradFrom: t.fitnessAccent,
    gradTo: t.primaryDark,
    onAccent: t.onAccent,
    orbColors: [t.fitnessAccent, t.primaryDark, '#0A84FF'],
    heatColor: t.fitnessAccent,
  };
}

export function withAlpha(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r},${g},${b},${alpha})`;
}
