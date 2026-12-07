import React from 'react';
import { StyleSheet, Text, View, TouchableOpacity } from 'react-native';
import type { MonthPoint } from '../logic/stats';
import { monthLabel } from '../logic/dates';
import { fmtMoney } from '../logic/stats';
import { useApp } from '../state/AppStore';
import { withAlpha } from '../theme/themes';

/** 近N个月收支双柱（View实现，无需图表库） */
export function TrendChart({ data }: { data: MonthPoint[] }) {
  const { palette } = useApp();
  const max = Math.max(...data.map((d) => Math.max(d.expense, d.income)), 1);
  const eColor = palette.trendExpense;
  const iColor = palette.trendIncome;
  return (
    <View>
      <View style={[st.chart, { borderBottomColor: palette.border }]}>
        {data.map((d, i) => {
          const isLatest = i === data.length - 1;
          return (
            <View key={d.month} style={st.group}>
              <Bar value={d.expense} max={max} color={eColor} highlight={isLatest} ring={palette.danger} />
              <Bar value={d.income} max={max} color={iColor} highlight={isLatest} />
            </View>
          );
        })}
      </View>
      <View style={st.xrow}>
        {data.map((d, i) => {
          const isLatest = i === data.length - 1;
          return (
            <Text
              key={d.month}
              style={[
                st.xlab,
                { color: isLatest ? palette.primary : palette.faint, fontWeight: isLatest ? '700' : '400' },
              ]}
            >
              {monthLabel(d.month).replace(/年|\d{4}/g, '')}
            </Text>
          );
        })}
      </View>
    </View>
  );
}

function Bar({ value, max, color, highlight, ring }: {
  value: number; max: number; color: string; highlight?: boolean; ring?: string;
}) {
  const h = Math.max((value / max) * 100, 3);
  return (
    <View style={[st.bar, {
      height: `${h}%` as `${number}%`,
      backgroundColor: color,
      opacity: highlight ? 1 : 0.72,
      ...(highlight && ring ? { borderWidth: 1, borderColor: ring } : null),
    }]} />
  );
}

/** 日历热力图（跟随当前主题色，有账单的日期可点击，右上角带小圆点提示） */
export function CalendarHeat({ cells, values, today, month, onDayPress, activeDays }: {
  cells: (number | null)[];
  /** day -> expense */
  values: Map<number, number>;
  today: string;
  month: string;
  onDayPress?: (day: number) => void;
  /** 有账单（含收入）的日期集合，决定可点击与圆点提示 */
  activeDays?: Set<number>;
}) {
  const { palette } = useApp();
  const max = Math.max(...[...values.values()], 1);
  return (
    <View style={st.cal}>
      {['一', '二', '三', '四', '五', '六', '日'].map((w) => (
        <Text key={w} style={[st.wd, { color: palette.faint }]}>{w}</Text>
      ))}
      {cells.map((d, i) => {
        if (d === null) return <View key={`b${i}`} style={st.cellWrap} />;
        const v = values.get(d) ?? 0;
        const intensity = v > 0 ? v / max : 0;
        const alpha = v > 0 ? 0.16 + intensity * 0.68 : 0;
        const isToday = `${month}-${String(d).padStart(2, '0')}` === today;
        const hasTx = activeDays ? activeDays.has(d) : v > 0;
        const tappable = hasTx && onDayPress !== undefined;
        const textColor = intensity > 0.58
          ? palette.onPrimary
          : isToday
            ? palette.primary
            : v > 0
              ? palette.text
              : palette.faint;
        const dotColor = intensity > 0.58 ? palette.onPrimary : palette.primary;
        const content = (
          <View style={[st.cell, {
            backgroundColor: v > 0 ? withAlpha(palette.heatColor, Number(alpha.toFixed(2))) : palette.keyFnBg,
            ...(isToday ? { borderWidth: 1.5, borderColor: palette.primary } : null),
          }]}>
            <Text style={[st.cellText, { color: textColor, fontWeight: isToday || v > 0 ? '600' : '400' }]}>{d}</Text>
            {hasTx && <View style={[st.cellDot, { backgroundColor: dotColor }]} />}
          </View>
        );
        return tappable ? (
          <TouchableOpacity key={d} style={st.cellWrap} activeOpacity={0.6} onPress={() => onDayPress(d)}>{content}</TouchableOpacity>
        ) : (
          <View key={d} style={st.cellWrap}>{content}</View>
        );
      })}
    </View>
  );
}

const st = StyleSheet.create({
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: 12, height: 120, paddingHorizontal: 4, borderBottomWidth: StyleSheet.hairlineWidth },
  group: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 4, height: '100%' },
  bar: { width: 10, borderTopLeftRadius: 5, borderTopRightRadius: 5, borderBottomLeftRadius: 2, borderBottomRightRadius: 2 },
  xrow: { flexDirection: 'row', gap: 12, paddingHorizontal: 4, paddingTop: 6 },
  xlab: { flex: 1, textAlign: 'center', fontSize: 10 },
  cal: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  wd: { width: '13.4%' as unknown as number, textAlign: 'center', fontSize: 10, marginBottom: 3 },
  cellWrap: { width: '13.4%' as unknown as number },
  cell: {
    width: '100%', aspectRatio: 1.12, borderRadius: 8,
    alignItems: 'flex-start', justifyContent: 'flex-start', padding: 4,
  },
  cellText: { fontSize: 9.5, fontVariant: ['tabular-nums'] },
  cellDot: { position: 'absolute', top: 4, right: 4, width: 4, height: 4, borderRadius: 2 },
});

export { fmtMoney };
