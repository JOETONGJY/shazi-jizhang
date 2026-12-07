import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../state/AppStore';
import { listTxByMonth, listTxAll, categoryMap, monthSums } from '../db/repo';
import { sumByCategory, fmtMoney, monthTotals, round2, monthlyTrend, dailyExpense } from '../logic/stats';
import { addMonths, calendarGrid, lastNMonths, monthLabel, todayStr } from '../logic/dates';
import { DonutChart } from '../components/DonutChart';
import { TrendChart, CalendarHeat } from '../components/charts';
import { GlassCard } from '../components/GlassCard';
import { CategoryBadge, CategoryGlyph } from '../components/CategoryIcon';
import type { TxType } from '../types';

/** 金额拆成整数与小数两部分：整数大字一行，小数（含小数点）以小字下标缀于右下角 */
function splitMoney(n: number): { int: string; dec: string } {
  const [int, dec = '00'] = fmtMoney(n).split('.');
  return { int, dec };
}

/** 整数部分属性：单行 + 超 6 位数时轻微缩号兜底 */
const bigIntProps = { numberOfLines: 1, adjustsFontSizeToFit: true, minimumFontScale: 0.75 } as const;

export function StatsScreen() {
  const { palette, revision } = useApp();
  const today = todayStr();
  const curMonth = today.slice(0, 7);
  const [month, setMonth] = useState(curMonth);
  const [type, setType] = useState<TxType>('expense');

  const txs = useMemo(() => listTxByMonth(month), [month, revision]);
  const catMap = useMemo(() => categoryMap(), [revision]);
  const sums = useMemo(() => monthTotals(txs), [txs]);
  const all = useMemo(() => sumByCategory(txs, catMap, type), [txs, catMap, type]);
  const allTx = useMemo(() => listTxAll(), [revision]);
  const calendarValues = useMemo(() => {
    const m = dailyExpense(txs);
    const out = new Map<number, number>();
    m.forEach((v, k) => out.set(Number(k.slice(8)), v));
    return out;
  }, [txs]);

  const months = useMemo(() => lastNMonths(month, 6), [month]);
  const trend = useMemo(() => monthlyTrend(allTx, months), [allTx, months]);

  const balance = round2(sums.income - sums.expense);
  const { days } = monthRangeOf(month);
  const isCurrent = month === curMonth;
  const dayNum = Number(today.slice(8));
  const elapsed = isCurrent ? dayNum : days;
  const dailyAvg = elapsed > 0 ? round2(sums.expense / elapsed) : 0;
  const prev = monthSums(addMonths(month, -1));
  const changePct = prev.expense > 0 ? Math.round(((sums.expense - prev.expense) / prev.expense) * 100) : null;
  const saveRate = sums.income > 0 ? Math.round((balance / sums.income) * 100) : null;
  const mExpense = splitMoney(sums.expense);
  const mIncome = splitMoney(sums.income);
  const mBalance = splitMoney(Math.abs(balance));
  const mDaily = splitMoney(dailyAvg);
  const maxTotal = all[0]?.total ?? 1;

  const sliceColors = palette.chartSlices;
  const top5 = all.slice(0, 5);
  const rest = all.slice(5);
  const restTotal = rest.reduce((s, x) => s + x.total, 0);
  const slices = [
    ...top5.map((s, i) => ({ value: s.total, color: sliceColors[i], label: s.name })),
    // 第 6 名之后：只有 1 个分类时直接显示它的名字，多个则合并为「其余」——避免与真实分类「其他」重名撞车
    ...(rest.length === 1
      ? [{ value: rest[0].total, color: sliceColors[5], label: rest[0].name }]
      : restTotal > 0
        ? [{ value: restTotal, color: sliceColors[5], label: '其余' }]
        : []),
  ];

  const changeMonth = (d: number) => {
    const next = addMonths(month, d);
    if (next > curMonth) return;
    setMonth(next);
  };

  // 日历点击某天 → 当日明细弹层（只读查看）
  const [daySheet, setDaySheet] = useState<number | null>(null);
  const dayTxs = useMemo(
    () => (daySheet === null ? [] : txs.filter((t) => Number(t.date.slice(8)) === daySheet)),
    [daySheet, txs],
  );
  const dayExpense = dayTxs.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const dayIncome = dayTxs.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);

  return (
    <View style={st.root}>
      <ScrollView contentContainerStyle={st.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={st.pageT}>
          <Text style={{ fontSize: 21, fontWeight: '800', color: palette.text }}>统计</Text>
          <GlassCard radius={999} contentStyle={st.monRow}>
            <TouchableOpacity onPress={() => changeMonth(-1)} hitSlop={8}>
              <Ionicons name="chevron-back" size={14} color={palette.sub} />
            </TouchableOpacity>
            <Text style={{ fontSize: 12.5, fontWeight: '600', color: palette.text, paddingHorizontal: 8 }}>{monthLabel(month)}</Text>
            <TouchableOpacity onPress={() => changeMonth(1)} hitSlop={8} disabled={month >= curMonth}>
              <Ionicons name="chevron-forward" size={14} color={palette.sub} style={{ opacity: month >= curMonth ? 0.35 : 1 }} />
            </TouchableOpacity>
          </GlassCard>
        </View>

        {/* 2×2 概览透光卡 */}
        <GlassCard radius={24} style={st.sumCard} contentStyle={st.sumInner}>
          <View style={st.sumGrid}>
            <View style={[st.sg, st.sgTL, { borderRightColor: palette.border, borderBottomColor: palette.border }]}>
              <Text style={{ fontSize: 12, color: palette.sub, fontWeight: '600' }}>支出</Text>
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', marginTop: 3 }}>
                <Text style={{ fontSize: 25, fontWeight: '800', color: palette.danger, fontVariant: ['tabular-nums'] }} {...bigIntProps}>¥{mExpense.int}</Text>
                <Text style={{ fontSize: 12.5, fontWeight: '800', color: palette.danger, paddingBottom: 3, fontVariant: ['tabular-nums'] }}>.{mExpense.dec}</Text>
              </View>
              <Text style={{ fontSize: 10.5, color: palette.faint, marginTop: 2 }}>{changePct !== null ? `环比上月 ${changePct >= 0 ? '+' : ''}${changePct}%` : ' '}</Text>
            </View>
            <View style={[st.sg, st.sgTR, { borderBottomColor: palette.border }]}>
              <Text style={{ fontSize: 12, color: palette.sub, fontWeight: '600' }}>收入</Text>
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', marginTop: 3 }}>
                <Text style={{ fontSize: 25, fontWeight: '800', color: palette.income, fontVariant: ['tabular-nums'] }} {...bigIntProps}>¥{mIncome.int}</Text>
                <Text style={{ fontSize: 12.5, fontWeight: '800', color: palette.income, paddingBottom: 3, fontVariant: ['tabular-nums'] }}>.{mIncome.dec}</Text>
              </View>
              <Text style={{ fontSize: 10.5, color: palette.faint, marginTop: 2 }}>本月到账</Text>
            </View>
            <View style={[st.sg, st.sgBL, { borderRightColor: palette.border }]}>
              <Text style={{ fontSize: 12, color: palette.sub, fontWeight: '600' }}>结余</Text>
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', marginTop: 3 }}>
                <Text style={{ fontSize: 25, fontWeight: '800', color: balance >= 0 ? palette.income : palette.danger, fontVariant: ['tabular-nums'] }} {...bigIntProps}>{balance >= 0 ? '+' : '-'}¥{mBalance.int}</Text>
                <Text style={{ fontSize: 12.5, fontWeight: '800', color: balance >= 0 ? palette.income : palette.danger, paddingBottom: 3, fontVariant: ['tabular-nums'] }}>.{mBalance.dec}</Text>
              </View>
              <Text style={{ fontSize: 10.5, color: palette.faint, marginTop: 2 }}>{sums.income > 0 ? `储蓄率 ${Math.max(saveRate ?? 0, 0)}%` : ' '}</Text>
            </View>
            <View style={st.sg}>
              <Text style={{ fontSize: 12, color: palette.sub, fontWeight: '600' }}>日均支出</Text>
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', marginTop: 3 }}>
                <Text style={{ fontSize: 25, fontWeight: '800', color: palette.text, fontVariant: ['tabular-nums'] }} {...bigIntProps}>¥{mDaily.int}</Text>
                <Text style={{ fontSize: 12.5, fontWeight: '800', color: palette.text, paddingBottom: 3, fontVariant: ['tabular-nums'] }}>.{mDaily.dec}</Text>
              </View>
              <Text style={{ fontSize: 10.5, color: palette.faint, marginTop: 2 }}>按已过{elapsed}天</Text>
            </View>
          </View>
        </GlassCard>

        {/* 收支趋势 */}
        <GlassCard radius={24} style={st.card} contentStyle={st.cardInner}>
          <View style={st.cardHead}>
            <Text style={{ fontSize: 14.5, fontWeight: '700', color: palette.text }}>收支趋势（近6个月）</Text>
            <View style={st.trendLegend}>
              <View style={st.legendItem}>
                <View style={[st.legendDot, { backgroundColor: palette.trendExpense }]} />
                <Text style={{ fontSize: 11, color: palette.sub }}>支出</Text>
              </View>
              <View style={st.legendItem}>
                <View style={[st.legendDot, { backgroundColor: palette.trendIncome }]} />
                <Text style={{ fontSize: 11, color: palette.sub }}>收入</Text>
              </View>
            </View>
          </View>
          <TrendChart data={trend} />
        </GlassCard>

        {/* 支出/收入构成 */}
        <GlassCard radius={24} style={st.card} contentStyle={st.cardInner}>
          <View style={st.cardHead}>
            <Text style={{ fontSize: 14.5, fontWeight: '700', color: palette.text }}>{type === 'expense' ? '支出' : '收入'}构成</Text>
            <View style={[st.typeToggle, { backgroundColor: palette.bubble }]}>
              {([['expense', '支出'], ['income', '收入']] as const).map(([k, label]) => (
                <TouchableOpacity
                  key={k}
                  style={[st.typePill, type === k && { backgroundColor: palette.primarySoft }]}
                  onPress={() => setType(k)}
                >
                  <Text style={{ fontSize: 11.5, color: type === k ? palette.primary : palette.sub, fontWeight: type === k ? '700' : '500' }}>{label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
          {all.length === 0 ? (
            <Text style={{ color: palette.faint, fontSize: 12.5, textAlign: 'center', paddingVertical: 20 }}>暂无{type === 'expense' ? '支出' : '收入'}数据</Text>
          ) : (
            <>
              <View style={st.donutRow}>
                <DonutChart
                  slices={slices}
                  centerLabel={`本月${type === 'expense' ? '支出' : '收入'}`}
                  centerValue={`¥${fmtMoney(type === 'expense' ? sums.expense : sums.income)}`}
                  centerLabelColor={palette.sub}
                  centerValueColor={palette.text}
                />
                <View style={{ gap: 8, flexShrink: 1 }}>
                  {slices.map((s, i) => (
                    <View key={`${s.label}-${i}`} style={st.legendRow}>
                      <View style={[st.dot, { backgroundColor: s.color }]} />
                      <Text style={{ fontSize: 12.5, color: palette.text }} numberOfLines={1}>{s.label}</Text>
                    </View>
                  ))}
                </View>
              </View>
              <View style={[st.divider, { backgroundColor: palette.border }]} />
              {all.map((s, i) => {
                const c = sliceColors[i % sliceColors.length];
                return (
                  <View key={s.categoryId} style={st.rk}>
                    <CategoryGlyph icon={s.icon} size={16} color={c} />
                    <Text style={[st.rkName, { color: palette.text }]} numberOfLines={1}>{s.name}</Text>
                    <View style={[st.rkBarBg, { backgroundColor: palette.keyFnBg }]}>
                      <View style={{
                        height: 6, borderRadius: 3,
                        width: `${Math.max((s.total / maxTotal) * 100, 3)}%` as `${number}%`,
                        backgroundColor: c,
                      }} />
                    </View>
                    <Text style={[st.rkVal, { color: palette.text }]}>¥{fmtMoney(s.total)}</Text>
                    <Text style={[st.rkPct, { color: palette.faint }]}>{s.pct}%</Text>
                  </View>
                );
              })}
            </>
          )}
        </GlassCard>

        {/* 日历热力图 */}
        <GlassCard radius={24} style={st.card} contentStyle={st.cardInner}>
          <View style={st.cardHead}>
            <Text style={{ fontSize: 14.5, fontWeight: '700', color: palette.text }}>日历 · 每日支出</Text>
            <Text style={{ fontSize: 11, color: palette.faint }}>颜色越深花得越多</Text>
          </View>
          <CalendarHeat
            cells={calendarGrid(month)}
            values={calendarValues}
            today={today}
            month={month}
            activeDays={new Set(txs.map((t) => Number(t.date.slice(8))))}
            onDayPress={(d) => setDaySheet(d)}
          />
        </GlassCard>
      </ScrollView>

      {/* 当日明细弹层：只读查看 */}
      {daySheet !== null && (
        <View style={st.backdrop}>
          <TouchableOpacity style={[StyleSheet.absoluteFill, { backgroundColor: palette.dim }]} activeOpacity={1} onPress={() => setDaySheet(null)} />
          <GlassCard variant="sheet" radius={28} contentStyle={st.sheet}>
            <Text style={{ fontSize: 15, fontWeight: '700', color: palette.text }}>{monthLabel(month)}{daySheet}日</Text>
            <Text style={{ fontSize: 11.5, color: palette.sub, marginTop: 3 }}>
              支出 ¥{fmtMoney(dayExpense)} · 收入 ¥{fmtMoney(dayIncome)} · 共 {dayTxs.length} 笔
            </Text>
            <ScrollView style={{ maxHeight: 340, marginTop: 10 }}>
              {dayTxs.map((t) => (
                <View key={t.id} style={[st.dayRow, { borderBottomColor: palette.border }]}>
                  <CategoryBadge icon={t.categoryIcon} size={34} iconSize={16} tone={t.type === 'income' ? 'income' : 'default'} />
                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <Text style={{ fontSize: 13.5, fontWeight: '600', color: palette.text }} numberOfLines={1}>{t.categoryName}{t.note ? ` · ${t.note}` : ''}</Text>
                    <Text style={{ fontSize: 10.5, color: palette.faint, marginTop: 2 }}>{t.accountName}</Text>
                  </View>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: t.type === 'expense' ? palette.danger : palette.income, fontVariant: ['tabular-nums'] }}>
                    {t.type === 'expense' ? '-' : '+'}¥{fmtMoney(t.amount)}
                  </Text>
                </View>
              ))}
              {dayTxs.length === 0 && (
                <Text style={{ fontSize: 12, color: palette.faint, textAlign: 'center', paddingVertical: 18 }}>当天没有账单</Text>
              )}
            </ScrollView>
            <TouchableOpacity style={{ alignItems: 'center', paddingVertical: 12 }} onPress={() => setDaySheet(null)}>
              <Text style={{ fontSize: 13.5, fontWeight: '700', color: palette.primary }}>关闭</Text>
            </TouchableOpacity>
          </GlassCard>
        </View>
      )}
    </View>
  );
}

function monthRangeOf(month: string): { start: string; end: string; days: number } {
  const ym = month.slice(0, 7);
  const [y, m] = ym.split('-').map(Number);
  return { start: `${ym}-01`, end: `${ym}-${new Date(y, m, 0).getDate()}`, days: new Date(y, m, 0).getDate() };
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: 'transparent' },
  scrollContent: { paddingBottom: 28 },
  pageT: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 50, paddingBottom: 10 },
  monRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 6 },
  sumCard: { marginHorizontal: 18, marginTop: 4 },
  sumInner: { paddingHorizontal: 14, paddingVertical: 4 },
  sumGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  sg: { width: '50%', paddingVertical: 13, paddingHorizontal: 12 },
  sgTL: { borderRightWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth },
  sgTR: { borderBottomWidth: StyleSheet.hairlineWidth },
  sgBL: { borderRightWidth: StyleSheet.hairlineWidth },
  card: { marginHorizontal: 18, marginTop: 14 },
  cardInner: { padding: 16 },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  trendLegend: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  legendDot: { width: 7, height: 7, borderRadius: 4 },
  typeToggle: { flexDirection: 'row', padding: 3, borderRadius: 999, gap: 2 },
  typePill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  donutRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 20, paddingBottom: 6 },
  divider: { height: StyleSheet.hairlineWidth, marginTop: 6, marginBottom: 12 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  dot: { width: 9, height: 9, borderRadius: 4 },
  rk: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
  rkName: { width: 52, fontSize: 12.5, fontWeight: '500' },
  rkBarBg: { flex: 1, height: 6, borderRadius: 3 },
  rkVal: { width: 64, textAlign: 'right', fontSize: 12, fontWeight: '600', fontVariant: ['tabular-nums'] },
  rkPct: { width: 32, textAlign: 'right', fontSize: 10.5, fontVariant: ['tabular-nums'] },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'flex-end' },
  sheet: { padding: 18, paddingBottom: 28 },
  dayRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
});
