import React, { useMemo, useState } from 'react';
import { BackHandler, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../state/AppStore';
import { listTxByMonth, categoryFilterIds, topCategories, listAccounts, listTxAll, countTx, getTotalBudget, monthSums, listRecordMonths } from '../db/repo';
import { fmtMoney, round2, computeStreak, monthTotals } from '../logic/stats';
import { addMonths, dayLabel, monthLabel, monthRange, todayStr } from '../logic/dates';
import { ActivityRings } from '../components/ActivityRings';
import { GlassCard } from '../components/GlassCard';
import { CategoryBadge, CategoryGlyph } from '../components/CategoryIcon';
import { withAlpha } from '../theme/themes';

export function HomeScreen({ onEdit, onAdd }: { onEdit: (id: number) => void; onAdd: () => void }) {
  const { palette, revision } = useApp();
  const today = todayStr();
  const curMonth = today.slice(0, 7);
  const [month, setMonth] = useState(curMonth);
  const [filterCatId, setFilterCatId] = useState<number | null>(null);
  const [filterAccId, setFilterAccId] = useState<number | null>(null);
  const [filterSheet, setFilterSheet] = useState<null | 'cat' | 'acc' | 'mon'>(null);
  // 圆环说明弹层：轻点圆环触发
  const [ringHelp, setRingHelp] = useState(false);
  // 月份选择弹层：年份切换 + 12 宫格（有记录的月份才可选，未来月份不可选）
  const [pickYear, setPickYear] = useState<string | null>(null); // null=跟随当前选中月份的年份

  const selectedYear = month.slice(0, 4);
  const currentYear = curMonth.slice(0, 4);
  const recordMonths = useMemo(() => listRecordMonths(), [revision]);
  const pickYears = useMemo(
    () => Array.from(new Set([...recordMonths.map((m) => m.slice(0, 4)), currentYear, selectedYear])).sort((a, b) => b.localeCompare(a)),
    [recordMonths, currentYear, selectedYear],
  );

  const txs = useMemo(
    () => listTxByMonth(
      month,
      filterCatId ? categoryFilterIds(filterCatId) : undefined,
      filterAccId ?? undefined,
    ),
    [month, filterCatId, filterAccId, revision],
  );
  const allTx = useMemo(() => listTxAll(), [revision]);
  const filterCats = useMemo(() => [
    ...topCategories('expense'),
    ...topCategories('income'),
  ], [revision]);
  const accounts = useMemo(() => listAccounts(false), [revision]);
  const filterName = filterCatId === null ? '全部' : filterCats.find((c) => c.id === filterCatId)?.name ?? '该分类';
  const accName = filterAccId === null ? '全部账户' : accounts.find((a) => a.id === filterAccId)?.name ?? '该账户';
  const streak = useMemo(() => computeStreak(allTx.map((t) => t.date)), [allTx]);
  const txCount = useMemo(() => countTx(), [revision]);

  // 简易按日分组（保持倒序）
  const groups: Array<{ date: string; expense: number; income: number; items: typeof txs }> = [];
  for (const t of txs) {
    const g = groups.find((x) => x.date === t.date);
    if (g) { g.items.push(t); if (t.type === 'expense') g.expense += t.amount; else g.income += t.amount; }
    else groups.push({ date: t.date, expense: t.type === 'expense' ? t.amount : 0, income: t.type === 'income' ? t.amount : 0, items: [t] });
  }

  const sums = useMemo(() => monthTotals(txs), [txs]);
  const [expenseInt, expenseDec = '00'] = fmtMoney(sums.expense).split('.');
  const balance = round2(sums.income - sums.expense);
  const { days } = monthRange(month);
  const isCurrent = month === curMonth;
  const dayNum = Number(today.slice(8));
  const elapsed = isCurrent ? dayNum : days;
  const dailyAvg = elapsed > 0 ? round2(sums.expense / elapsed) : 0;
  const totalBudget = useMemo(() => getTotalBudget(), [revision]);
  // 有预算：外环=预算消耗；无预算：外环=支出占收入比
  const outerPct = totalBudget > 0
    ? Math.min(sums.expense / totalBudget, 1)
    : sums.income > 0 ? sums.expense / sums.income : sums.expense > 0 ? 1 : 0;
  const [ringSpend, ringTime, ringSave] = palette.rings;
  const rings = [
    { pct: outerPct, color: ringSpend },
    { pct: days > 0 ? elapsed / days : 0, color: ringTime },
    { pct: sums.income > 0 ? Math.max(balance, 0) / sums.income : 0, color: ringSave },
  ];
  const overBudget = totalBudget > 0 && sums.expense > totalBudget;
  const totalSpentPct = totalBudget > 0 ? Math.round((sums.expense / totalBudget) * 100) : 0;
  const prevSums = monthSums(addMonths(month, -1));
  const changePct = prevSums.expense > 0 ? Math.round(((sums.expense - prevSums.expense) / prevSums.expense) * 100) : null;
  const changePctText = changePct !== null ? `${changePct >= 0 ? '+' : ''}${changePct}%` : '—';

  React.useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (ringHelp) { setRingHelp(false); return true; }
      if (filterSheet !== null) { setFilterSheet(null); return true; }
      return false;
    });
    return () => sub.remove();
  }, [filterSheet, ringHelp]);

  return (
    <View style={st.root}>
      <ScrollView contentContainerStyle={st.scrollContent} showsVerticalScrollIndicator={false}>
        {/* 顶部大数字区 */}
        <View style={st.hh}>
          <View style={st.topMetaRow}>
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => {
                setPickYear(null);
                setFilterSheet(filterSheet === 'mon' ? null : 'mon');
              }}
            >
              <GlassCard radius={999} contentStyle={st.monPill}>
                <View style={[st.monDot, { backgroundColor: palette.primary }]} />
                <Text style={{ fontSize: 12.5, fontWeight: '600', color: palette.text }}>{monthLabel(month)}</Text>
                <Ionicons name="chevron-down" size={13} color={palette.sub} />
              </GlassCard>
            </TouchableOpacity>
            <Text style={{ fontSize: 11.5, color: palette.faint }}>
              记账 {txCount} 笔 · 连续 {streak} 天
            </Text>
          </View>

          <Text style={[st.hhK, { color: palette.sub }]}>本月支出</Text>
          <View style={st.amountRow}>
            <Text style={[st.hhCurrency, { color: palette.sub }]}>¥</Text>
            <Text style={[st.hhBig, { color: palette.text }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>
              {expenseInt}
            </Text>
            <Text style={[st.hhDec, { color: palette.faint }]}>.{expenseDec}</Text>
          </View>
          <Text style={[st.hhMeta, { color: palette.sub }]}>
            收入 <Text style={{ color: palette.income, fontWeight: '700' }}>¥{fmtMoney(sums.income)}</Text>
            {'  ·  '}结余 <Text style={{ color: balance >= 0 ? palette.income : palette.danger, fontWeight: '700' }}>{balance >= 0 ? '+' : '-'}¥{fmtMoney(Math.abs(balance))}</Text>
            {'  ·  '}日均 <Text style={{ color: palette.text, fontWeight: '700' }}>¥{fmtMoney(dailyAvg)}</Text>
          </Text>
        </View>

        {/* 预算三圆环透光磨砂卡 */}
        <GlassCard radius={24} style={st.ringsWrap} contentStyle={st.ringsCard}>
          <TouchableOpacity activeOpacity={0.75} onPress={() => setRingHelp(true)}>
            <ActivityRings
              size={76}
              rings={rings.map((r) => ({ ...r, bg: withAlpha(r.color, 0.22) }))}
            />
          </TouchableOpacity>
          <TouchableOpacity style={{ flex: 1 }} activeOpacity={0.8} onPress={() => setRingHelp(true)}>
            <Text style={[st.ringTxt, { color: palette.sub }]}>
              {totalBudget > 0 ? (
                <>
                  预算 <Text style={{ color: palette.text, fontWeight: '700' }}>¥{fmtMoney(totalBudget)}</Text> · 已用
                  <Text style={{ color: totalSpentPct >= 100 ? palette.danger : totalSpentPct >= 80 ? palette.warn : palette.primary, fontWeight: '700' }}> {Math.min(Math.round((sums.expense / totalBudget) * 100), 100)}%</Text>
                  {'\n'}还可花 <Text style={{ color: totalBudget - sums.expense >= 0 ? palette.income : palette.danger, fontWeight: '700' }}>¥{fmtMoney(Math.max(totalBudget - sums.expense, 0))}</Text>
                  {overBudget && <Text style={{ color: palette.danger, fontWeight: '700' }}> · 已超支</Text>}
                </>
              ) : (
                <>
                  预算未设置 · 去 <Text style={{ color: palette.primary, fontWeight: '700' }}>我的-预算设置</Text> 开启
                  {'\n'}日均 <Text style={{ color: palette.text, fontWeight: '700' }}>¥{fmtMoney(dailyAvg)}</Text> · 环比上月 {changePctText}
                </>
              )}
              {'\n'}<Text style={{ fontSize: 11, color: palette.faint }}>轻点圆环查看三环节奏说明</Text>
            </Text>
          </TouchableOpacity>
        </GlassCard>

        {/* 月份账单区：标题 + 筛选胶囊 */}
        <View style={st.secLine}>
          <Text style={{ fontSize: 15, fontWeight: '700', color: palette.text }}>{monthLabel(month)}明细</Text>
          <View style={st.filterRow}>
            <TouchableOpacity
              style={[
                st.filterChip,
                { backgroundColor: filterCatId ? palette.primarySoft : palette.bubble },
              ]}
              onPress={() => setFilterSheet(filterSheet === 'cat' ? null : 'cat')}
            >
              <Text style={{ fontSize: 11.5, color: filterCatId ? palette.primary : palette.sub, fontWeight: filterCatId ? '700' : '500' }}>
                {filterName}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                st.filterChip,
                { backgroundColor: filterAccId ? palette.primarySoft : palette.bubble },
              ]}
              onPress={() => setFilterSheet(filterSheet === 'acc' ? null : 'acc')}
            >
              <Text style={{ fontSize: 11.5, color: filterAccId ? palette.primary : palette.sub, fontWeight: filterAccId ? '700' : '500' }}>
                {accName}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* 按日分组透光流水卡 */}
        {groups.length === 0 ? (
          <GlassCard radius={24} style={st.emptyCard} contentStyle={st.empty}>
            <View style={[st.emptyBadge, { backgroundColor: palette.primarySoft }]}>
              <Ionicons name="receipt-outline" size={28} color={palette.primary} />
            </View>
            <Text style={{ color: palette.sub, fontSize: 13.5, fontWeight: '600', marginTop: 12 }}>
              {monthLabel(month)}还没有账单
            </Text>
            <Text style={{ color: palette.faint, fontSize: 12, textAlign: 'center', marginTop: 4 }}>
              点右下角「＋ 记一笔」记录第一笔收支
            </Text>
            <TouchableOpacity
              style={[st.emptyBtn, { backgroundColor: palette.primarySoft }]}
              onPress={onAdd}
              activeOpacity={0.75}
            >
              <Text style={{ color: palette.primary, fontSize: 12.5, fontWeight: '700' }}>立即记一笔</Text>
            </TouchableOpacity>
          </GlassCard>
        ) : (
          <View style={st.list}>
            {groups.map((g) => (
              <GlassCard key={g.date} radius={22} style={st.dayCard} contentStyle={st.dayCardInner}>
                <View style={st.dayHead}>
                  <Text style={{ fontSize: 11.5, fontWeight: '600', color: palette.faint }}>{dayLabel(g.date, today)}</Text>
                  <Text style={{ fontSize: 11, color: palette.faint, fontVariant: ['tabular-nums'] }}>
                    {g.expense > 0 && `支出 ¥${fmtMoney(g.expense)}`}
                    {g.expense > 0 && g.income > 0 && ' · '}
                    {g.income > 0 && `收入 ¥${fmtMoney(g.income)}`}
                  </Text>
                </View>
                {g.items.map((t, idx) => (
                  <TouchableOpacity
                    key={t.id}
                    style={[
                      st.li,
                      idx < g.items.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: palette.border },
                    ]}
                    onPress={() => onEdit(t.id)}
                    activeOpacity={0.65}
                  >
                    <View style={st.badgeWrap}>
                      <CategoryBadge
                        icon={t.categoryIcon}
                        size={36}
                        iconSize={17}
                        tone={t.type === 'income' ? 'income' : 'default'}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 14.5, color: palette.text, fontWeight: '600' }} numberOfLines={1}>
                        {t.note ? `${t.categoryName} · ${t.note}` : t.categoryName}
                      </Text>
                      <Text style={{ fontSize: 11, color: palette.faint, marginTop: 2 }}>{t.accountName}</Text>
                    </View>
                    <Text
                      style={{
                        fontSize: 15,
                        fontWeight: '700',
                        color: t.type === 'income' ? palette.income : palette.text,
                        fontVariant: ['tabular-nums'],
                        marginLeft: 8,
                      }}
                    >
                      {t.type === 'income' ? '+' : '-'}¥{fmtMoney(t.amount)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </GlassCard>
            ))}
          </View>
        )}
      </ScrollView>

      {/* 月份选择弹层：年→月两级 */}
      {filterSheet === 'mon' && (() => {
        const shownYear = pickYear ?? selectedYear;
        const yearIdx = pickYears.indexOf(shownYear);
        return (
          <View style={st.backdrop}>
            <TouchableOpacity style={[StyleSheet.absoluteFill, { backgroundColor: palette.dim }]} activeOpacity={1} onPress={() => setFilterSheet(null)} />
            <GlassCard variant="sheet" radius={28} contentStyle={st.sheet}>
              <View style={st.monYearRow}>
                <TouchableOpacity hitSlop={10} disabled={yearIdx >= pickYears.length - 1} onPress={() => setPickYear(pickYears[yearIdx + 1])}>
                  <Ionicons name="chevron-back" size={18} color={yearIdx >= pickYears.length - 1 ? palette.border : palette.sub} />
                </TouchableOpacity>
                <Text style={{ fontSize: 15, fontWeight: '700', color: palette.text, minWidth: 82, textAlign: 'center' }}>{shownYear}年</Text>
                <TouchableOpacity hitSlop={10} disabled={yearIdx <= 0} onPress={() => setPickYear(pickYears[yearIdx - 1])}>
                  <Ionicons name="chevron-forward" size={18} color={yearIdx <= 0 ? palette.border : palette.sub} />
                </TouchableOpacity>
              </View>
              <View style={st.monGrid}>
                {Array.from({ length: 12 }, (_, i) => {
                  const m = `${shownYear}-${String(i + 1).padStart(2, '0')}`;
                  const selectable = recordMonths.includes(m) || m === curMonth;
                  const selected = month === m;
                  return (
                    <TouchableOpacity
                      key={m}
                      disabled={!selectable}
                      style={[
                        st.monCell,
                        selectable && { backgroundColor: palette.primarySoft },
                        selected && { borderWidth: 1.5, borderColor: palette.primary },
                      ]}
                      onPress={() => { setMonth(m); setFilterSheet(null); }}
                    >
                      <Text style={{ fontSize: 12.5, color: !selectable ? palette.faint : selected ? palette.primary : palette.text, fontWeight: selected ? '700' : '500', opacity: selectable ? 1 : 0.4 }}>
                        {i + 1}月
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </GlassCard>
          </View>
        );
      })()}

      {/* 分类筛选弹层 */}
      {filterSheet === 'cat' && (
        <View style={st.backdrop}>
          <TouchableOpacity style={[StyleSheet.absoluteFill, { backgroundColor: palette.dim }]} activeOpacity={1} onPress={() => setFilterSheet(null)} />
          <GlassCard variant="sheet" radius={28} contentStyle={st.sheet}>
            <Text style={{ fontSize: 15, fontWeight: '700', color: palette.text, marginBottom: 12 }}>按分类筛选</Text>
            <View style={st.filterGrid}>
              <TouchableOpacity
                style={[
                  st.filterCell,
                  { backgroundColor: palette.bubble },
                  filterCatId === null && { backgroundColor: palette.primarySoft, borderWidth: 1.5, borderColor: palette.primary },
                ]}
                onPress={() => { setFilterCatId(null); setFilterSheet(null); }}
              >
                <Ionicons name="pricetags-outline" size={20} color={filterCatId === null ? palette.primary : palette.sub} />
                <Text style={{ fontSize: 11.5, color: filterCatId === null ? palette.primary : palette.text, fontWeight: filterCatId === null ? '700' : '500' }}>全部</Text>
              </TouchableOpacity>
              {filterCats.map((c) => {
                const active = filterCatId === c.id;
                return (
                  <TouchableOpacity
                    key={c.id}
                    style={[
                      st.filterCell,
                      { backgroundColor: palette.bubble },
                      active && { backgroundColor: palette.primarySoft, borderWidth: 1.5, borderColor: palette.primary },
                    ]}
                    onPress={() => { setFilterCatId(c.id); setFilterSheet(null); }}
                  >
                    <CategoryGlyph icon={c.icon} size={20} color={active ? palette.primary : palette.sub} />
                    <Text style={{ fontSize: 11.5, color: active ? palette.primary : palette.text, fontWeight: active ? '700' : '500' }} numberOfLines={1}>
                      {c.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </GlassCard>
        </View>
      )}

      {/* 账户筛选弹层 */}
      {filterSheet === 'acc' && (
        <View style={st.backdrop}>
          <TouchableOpacity style={[StyleSheet.absoluteFill, { backgroundColor: palette.dim }]} activeOpacity={1} onPress={() => setFilterSheet(null)} />
          <GlassCard variant="sheet" radius={28} contentStyle={st.sheet}>
            <Text style={{ fontSize: 15, fontWeight: '700', color: palette.text, marginBottom: 8 }}>按账户筛选</Text>
            <TouchableOpacity
              style={[st.accRow, filterAccId === null && { backgroundColor: palette.primarySoft }]}
              onPress={() => { setFilterAccId(null); setFilterSheet(null); }}
            >
              <CategoryBadge icon="💳" size={32} iconSize={16} tone={filterAccId === null ? 'primary' : 'default'} />
              <Text style={{ flex: 1, fontSize: 13.5, color: palette.text, marginLeft: 10, fontWeight: filterAccId === null ? '700' : '500' }}>全部账户</Text>
              {filterAccId === null && <Ionicons name="checkmark" size={18} color={palette.primary} />}
            </TouchableOpacity>
            {accounts.map((a) => {
              const active = filterAccId === a.id;
              return (
                <TouchableOpacity
                  key={a.id}
                  style={[st.accRow, active && { backgroundColor: palette.primarySoft }]}
                  onPress={() => { setFilterAccId(a.id); setFilterSheet(null); }}
                >
                  <CategoryBadge icon={a.icon} size={32} iconSize={16} tone={active ? 'primary' : 'default'} />
                  <Text style={{ flex: 1, fontSize: 13.5, color: palette.text, marginLeft: 10, fontWeight: active ? '700' : '500' }}>{a.name}</Text>
                  {active && <Ionicons name="checkmark" size={18} color={palette.primary} />}
                </TouchableOpacity>
              );
            })}
          </GlassCard>
        </View>
      )}

      {/* 圆环说明弹层（轻点圆环触发） */}
      {ringHelp && (
        <View style={st.backdrop}>
          <TouchableOpacity style={[StyleSheet.absoluteFill, { backgroundColor: palette.dim }]} activeOpacity={1} onPress={() => setRingHelp(false)} />
          <GlassCard variant="sheet" radius={28} contentStyle={st.sheet}>
            <Text style={{ fontSize: 15, fontWeight: '700', color: palette.text, marginBottom: 14 }}>圆环说明</Text>
            <View style={st.ringLegendRow}>
              <View style={[st.ringLegendDot, { backgroundColor: ringSpend }]} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13, fontWeight: '700', color: palette.text }}>外环 · 花钱进度</Text>
                <Text style={{ fontSize: 11.5, color: palette.sub, marginTop: 2, lineHeight: 18 }}>
                  这个月的预算花掉了多少。
                  {totalBudget > 0
                    ? `当前 ¥${fmtMoney(sums.expense)} / ¥${fmtMoney(totalBudget)}（${Math.round(outerPct * 100)}%）`
                    : `没设预算时按收入算：¥${fmtMoney(sums.expense)} / ¥${fmtMoney(sums.income)}（${Math.round(outerPct * 100)}%）`}
                </Text>
              </View>
            </View>
            <View style={st.ringLegendRow}>
              <View style={[st.ringLegendDot, { backgroundColor: ringTime }]} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13, fontWeight: '700', color: palette.text }}>中环 · 时间进度</Text>
                <Text style={{ fontSize: 11.5, color: palette.sub, marginTop: 2, lineHeight: 18 }}>
                  这个月过去了多少。{monthLabel(month)}已过 {elapsed}/{days} 天（{days > 0 ? Math.round((elapsed / days) * 100) : 0}%）
                </Text>
              </View>
            </View>
            <View style={st.ringLegendRow}>
              <View style={[st.ringLegendDot, { backgroundColor: ringSave }]} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13, fontWeight: '700', color: palette.text }}>内环 · 存下的钱</Text>
                <Text style={{ fontSize: 11.5, color: palette.sub, marginTop: 2, lineHeight: 18 }}>
                  {sums.income > 0
                    ? `赚的钱里存下了多少：结余 ¥${fmtMoney(Math.max(balance, 0))} ÷ 收入 ¥${fmtMoney(sums.income)}，当前存下 ${Math.round((Math.max(balance, 0) / sums.income) * 100)}%。`
                    : '本月暂无收入，记一笔收入后这里显示存下多少。'}
                </Text>
              </View>
            </View>
            <View style={[st.ringTip, { backgroundColor: palette.primarySoft }]}>
              <Text style={{ fontSize: 11.5, color: palette.text, lineHeight: 19 }}>
                外环追上中环 = 花钱速度超过时间节奏，该收敛啦；内环越满，这个月存下越多。
              </Text>
            </View>
            <TouchableOpacity style={{ alignItems: 'center', paddingVertical: 12 }} onPress={() => setRingHelp(false)}>
              <Text style={{ fontSize: 13.5, fontWeight: '700', color: palette.primary }}>知道了</Text>
            </TouchableOpacity>
          </GlassCard>
        </View>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: 'transparent' },
  scrollContent: { paddingBottom: 28 },
  hh: { paddingHorizontal: 20, paddingTop: 50 },
  topMetaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  monPill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 6 },
  monDot: { width: 6, height: 6, borderRadius: 3 },
  hhK: { fontSize: 12, fontWeight: '600', marginTop: 14 },
  amountRow: { flexDirection: 'row', alignItems: 'baseline', marginTop: 2 },
  hhCurrency: { fontSize: 22, fontWeight: '600', marginRight: 3 },
  hhBig: { fontSize: 42, fontWeight: '800', letterSpacing: -1.1, fontVariant: ['tabular-nums'] },
  hhDec: { fontSize: 20, fontWeight: '700', fontVariant: ['tabular-nums'] },
  hhMeta: { fontSize: 12, marginTop: 8, paddingBottom: 14 },
  ringsWrap: { marginHorizontal: 18 },
  ringsCard: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 14 },
  ringLegendRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  ringLegendDot: { width: 14, height: 14, borderRadius: 7, marginTop: 2 },
  ringTip: { borderRadius: 14, padding: 11, marginTop: 2 },
  ringTxt: { fontSize: 12, lineHeight: 21 },
  secLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 20, paddingBottom: 10 },
  filterRow: { flexDirection: 'row', gap: 8 },
  filterChip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  list: { paddingHorizontal: 18, gap: 12 },
  dayCard: {},
  dayCardInner: { paddingHorizontal: 14, paddingVertical: 6 },
  dayHead: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 6, paddingBottom: 6 },
  li: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
  badgeWrap: { marginRight: 12 },
  emptyCard: { marginHorizontal: 18, marginTop: 10 },
  empty: { alignItems: 'center', paddingVertical: 38, paddingHorizontal: 20 },
  emptyBadge: { width: 58, height: 58, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  emptyBtn: { marginTop: 16, paddingHorizontal: 18, paddingVertical: 9, borderRadius: 999 },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'flex-end' },
  sheet: { padding: 18, paddingBottom: 28 },
  monYearRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 22, marginBottom: 12 },
  monGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  monCell: { width: '23%' as unknown as number, alignItems: 'center', paddingVertical: 12, borderRadius: 12 },
  filterGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  filterCell: { width: '22%', alignItems: 'center', gap: 6, paddingVertical: 11, borderRadius: 14 },
  accRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 8, borderRadius: 12 },
});
