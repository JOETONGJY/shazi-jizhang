import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useApp } from '../state/AppStore';
import type { Palette } from '../theme/themes';
import { GlassCard } from './GlassCard';

export type TabKey = 'home' | 'stats' | 'mine';

const TABS: Array<{ key: TabKey; label: string; icon: string; iconActive: string }> = [
  { key: 'home', label: '明细', icon: 'receipt-outline', iconActive: 'receipt' },
  { key: 'stats', label: '统计', icon: 'stats-chart-outline', iconActive: 'stats-chart' },
  { key: 'mine', label: '我的', icon: 'person-outline', iconActive: 'person' },
];

/** 贴底透光磨砂底栏：保留明细/统计/我的，右侧融合「记一笔」按钮，彻底避免遮挡列表文字 */
export function TabBar({
  active,
  onTab,
  onAdd,
}: {
  active: TabKey;
  onTab: (k: TabKey) => void;
  onAdd?: () => void;
}) {
  const { palette } = useApp();
  return (
    <GlassCard variant="bar" contentStyle={st.bar}>
      <View style={st.tabsWrap}>
        {TABS.map((t) => (
          <TabItem key={t.key} t={t} active={active === t.key} palette={palette} onPress={() => onTab(t.key)} />
        ))}
      </View>
      {onAdd && (
        <TouchableOpacity onPress={onAdd} activeOpacity={0.85} style={st.addTouch}>
          <LinearGradient
            colors={[palette.gradFrom, palette.gradTo]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={st.addPill}
          >
            <Ionicons name="add" size={18} color={palette.onGrad} />
            <Text style={[st.addTxt, { color: palette.onGrad }]}>记一笔</Text>
          </LinearGradient>
        </TouchableOpacity>
      )}
    </GlassCard>
  );
}

function TabItem({
  t,
  active,
  palette,
  onPress,
}: {
  t: { key: TabKey; label: string; icon: string; iconActive: string };
  active: boolean;
  palette: Palette;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      style={[st.tab, active && { backgroundColor: palette.primarySoft }]}
      onPress={onPress}
      activeOpacity={0.65}
    >
      <Ionicons
        name={(active ? t.iconActive : t.icon) as never}
        size={21}
        color={active ? palette.primary : palette.faint}
      />
      <Text style={[st.label, { color: active ? palette.primary : palette.faint, fontWeight: active ? '700' : '500' }]}>
        {t.label}
      </Text>
    </TouchableOpacity>
  );
}

const st = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 8,
    paddingBottom: 20,
    paddingHorizontal: 12,
    gap: 8,
  },
  tabsWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    borderRadius: 16,
  },
  label: {
    fontSize: 10.5,
    marginTop: 2,
  },
  addTouch: {
    borderRadius: 18,
    overflow: 'hidden',
  },
  addPill: {
    height: 44,
    paddingHorizontal: 15,
    borderRadius: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  addTxt: {
    fontSize: 13.5,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});
