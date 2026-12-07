import React, { useMemo, useState } from 'react';
import {
  Alert, ScrollView, StyleSheet, Text,
  TextInput, TouchableOpacity, Vibration, View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useApp } from '../state/AppStore';
import { addCategory, insertTx, updateTx, deleteTx, getTxWithNames, listAccounts, topCategories, subCategories } from '../db/repo';
import { backspace, fmtAmountInput, parseAmount, pushDigit, pushDot } from '../logic/amount';
import { todayStr, dayLabel } from '../logic/dates';
import type { NewTx, TxType } from '../types';
import { SheetModal } from './ui';
import { GlassCard } from './GlassCard';
import { CategoryBadge } from './CategoryIcon';

const CAT_EMOJIS = ['🍚', '🚕', '🛍️', '💊', '🎮', '🧩', '🏠', '📱', '🎁', '🛡️', '📚', '🐾', '✈️', '📷', '🏋️', '🎧'];

type SheetKind = null | 'date' | 'account' | 'addcat' | 'other';

export function TxEditor({ mode, txId, onClose }: {
  mode: 'create' | 'edit';
  txId?: number;
  onClose: () => void;
}) {
  const { palette, revision, bump } = useApp();
  const today = todayStr();

  const [type, setType] = useState<TxType>('expense');
  const [amount, setAmount] = useState('');
  const [catId, setCatId] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [date, setDate] = useState(today);
  const [accountId, setAccountId] = useState<number | null>(null);
  const [sheet, setSheet] = useState<SheetKind>(null);
  const [keypadOpen, setKeypadOpen] = useState(mode === 'create');
  const [inputMode, setInputMode] = useState<'amount' | 'note'>('amount');
  const [flash, setFlash] = useState('');
  const [newName, setNewName] = useState('');
  const [newIcon, setNewIcon] = useState('🏷️');

  // 数据（revision 变化时刷新，例如新增自定义分类后）
  const expenseTops = useMemo(() => topCategories('expense'), [revision]);
  const incomeTops = useMemo(() => topCategories('income'), [revision]);
  const { otherCat, subs } = useMemo(() => {
    const otherCat = expenseTops.find((c) => c.name === '其他') ?? null;
    return { otherCat, subs: otherCat ? subCategories(otherCat.id) : [] };
  }, [expenseTops]);
  const accounts = useMemo(() => listAccounts(false), [revision]);

  /** 类目列表：只放5个常用直选；其余收进「更多分类」面板 */
  const listCats: Array<{ id: number; name: string; icon: string; custom: boolean }> = useMemo(() => {
    if (type === 'income') {
      return [...incomeTops.map((c) => ({ id: c.id, name: c.name, icon: c.icon, custom: false }))];
    }
    return expenseTops
      .filter((c) => c.name !== '其他')
      .map((c) => ({ id: c.id, name: c.name, icon: c.icon, custom: false }));
  }, [type, expenseTops, incomeTops]);

  /** 「更多分类」面板里的类目（其他+分项） */
  const moreCats: Array<{ id: number; name: string; icon: string }> = useMemo(() => {
    if (type !== 'expense' || !otherCat) return [];
    return [{ id: otherCat.id, name: otherCat.name, icon: otherCat.icon }, ...subs.map((c) => ({ id: c.id, name: c.name, icon: c.icon }))];
  }, [type, otherCat, subs]);

  // 编辑模式：载入原账单
  React.useEffect(() => {
    if (mode === 'edit' && txId) {
      const t = getTxWithNames(txId);
      if (!t) { onClose(); return; }
      setType(t.type);
      setAmount(String(t.amount));
      setCatId(t.categoryId);
      setNote(t.note);
      setDate(t.date);
      setAccountId(t.accountId);
    } else if (mode === 'create') {
      setCatId(expenseTops[0]?.id ?? null);
    }
  }, [mode]);

  React.useEffect(() => {
    if (mode === 'create' && accountId === null && accounts.length > 0) {
      setAccountId(accounts[0].id);
    }
  }, [accounts, mode, accountId]);

  const account = accounts.find((a) => a.id === accountId) ?? null;

  function switchType(t: TxType) {
    setType(t);
    const list = t === 'expense' ? expenseTops : incomeTops;
    setCatId(list[0]?.id ?? null);
  }

  function press(k: string) {
    if (/^[0-9]$/.test(k)) setAmount((a) => pushDigit(a, k));
    else if (k === '.') setAmount((a) => pushDot(a));
    else if (k === '⌫') setAmount((a) => backspace(a));
    else if (k === 'C') setAmount('');
    else if (k === 'save') doSave(false);
    else if (k === 'again') doSave(true);
    else if (k === 'done') setKeypadOpen(false);
  }

  function doSave(again: boolean) {
    const amt = parseAmount(amount);
    if (amt === null) { setFlash('请输入金额'); return; }
    if (catId === null) { setFlash('请选择分类'); return; }
    if (accountId === null) { setFlash('请选择账户'); return; }
    const n: NewTx = { type, amount: amt, categoryId: catId, accountId, date, note: note.trim() };
    try {
      if (mode === 'create') {
        insertTx(n);
        bump();
        Vibration.vibrate(15);
        if (again) {
          setAmount('');
          setNote('');
          setInputMode('amount');
          setFlash('✓ 已记一笔，继续');
        } else {
          onClose();
        }
      } else if (txId) {
        updateTx(txId, n);
        bump();
        onClose();
      }
    } catch (e) {
      setFlash(`保存失败：${String(e)}`);
    }
  }

  function doDelete() {
    if (!txId) return;
    Alert.alert('删除这笔账单？', '删除后不可恢复', [
      { text: '取消', style: 'cancel' },
      {
        text: '删除', style: 'destructive',
        onPress: () => { deleteTx(txId); bump(); onClose(); },
      },
    ]);
  }

  const keysRows: Array<Array<{ k: string; label: string; fn?: boolean; wide?: boolean }>> = [
    [{ k: '7', label: '7' }, { k: '8', label: '8' }, { k: '9', label: '9' }, { k: '⌫', label: '⌫', fn: true }],
    [{ k: '4', label: '4' }, { k: '5', label: '5' }, { k: '6', label: '6' }, { k: 'C', label: 'C', fn: true }],
    [{ k: '1', label: '1' }, { k: '2', label: '2' }, { k: '3', label: '3' }, { k: '.', label: '.', fn: true }],
    [
      { k: '0', label: '0' },
      mode === 'create'
        ? { k: 'again', label: '再记', fn: true }
        : { k: 'done', label: '收起', fn: true },
      { k: 'save', label: '保存', wide: true },
    ],
  ];

  return (
    <View style={st.root}>
      {/* 顶栏 */}
      <View style={st.topbar}>
        <TouchableOpacity onPress={onClose} hitSlop={10}>
          <Text style={[st.cancel, { color: palette.sub }]}>{mode === 'create' ? '取消' : '‹ 返回'}</Text>
        </TouchableOpacity>

        <GlassCard radius={999} contentStyle={st.typeSeg}>
          <TouchableOpacity
            style={[st.typeBtn, type === 'expense' && { backgroundColor: palette.primarySoft }]}
            onPress={() => switchType('expense')}
          >
            <Text style={[st.typeTxt, { color: type === 'expense' ? palette.primary : palette.sub, fontWeight: type === 'expense' ? '700' : '500' }]}>
              支出
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[st.typeBtn, type === 'income' && { backgroundColor: palette.primarySoft }]}
            onPress={() => switchType('income')}
          >
            <Text style={[st.typeTxt, { color: type === 'income' ? palette.primary : palette.sub, fontWeight: type === 'income' ? '700' : '500' }]}>
              收入
            </Text>
          </TouchableOpacity>
        </GlassCard>

        <TouchableOpacity onPress={() => doSave(false)} hitSlop={10}>
          <Text style={[st.saveTxt, { color: palette.primary }]}>保存</Text>
        </TouchableOpacity>
      </View>

      {flash !== '' && (
        <Text style={[st.flash, { color: palette.primary }]}>{flash}</Text>
      )}

      {/* 金额：居中唯一焦点 */}
      <TouchableOpacity activeOpacity={mode === 'edit' ? 0.7 : 1} onPress={() => { setKeypadOpen(true); setInputMode('amount'); }}>
        <Text style={[st.amount, { color: palette.text }]} adjustsFontSizeToFit minimumFontScale={0.6} numberOfLines={1}>
          <Text style={{ fontSize: 28, color: palette.faint, fontWeight: '300' }}>¥ </Text>{fmtAmountInput(amount)}
        </Text>
      </TouchableOpacity>

      {/* 元信息胶囊行：备注 / 日期 / 账户 */}
      <View style={st.metaRow}>
        <TouchableOpacity
          style={[st.metaChip, { backgroundColor: inputMode === 'note' ? palette.primarySoft : palette.bubble }]}
          onPress={() => { setInputMode(inputMode === 'note' ? 'amount' : 'note'); setKeypadOpen(false); }}
        >
          <Ionicons name="create-outline" size={13} color={inputMode === 'note' ? palette.primary : palette.sub} />
          <Text style={{ fontSize: 12, color: inputMode === 'note' ? palette.primary : note ? palette.text : palette.sub, fontWeight: inputMode === 'note' ? '700' : '500', maxWidth: 92 }} numberOfLines={1}>
            {note || '备注'}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity style={[st.metaChip, { backgroundColor: palette.bubble }]} onPress={() => setSheet('date')}>
          <Ionicons name="calendar-outline" size={13} color={palette.sub} />
          <Text style={{ fontSize: 12, color: palette.sub, fontWeight: '500' }}>{date === today ? '今天' : date.slice(5)}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[st.metaChip, { backgroundColor: palette.bubble }]} onPress={() => setSheet('account')}>
          <Ionicons name="card-outline" size={13} color={palette.sub} />
          <Text style={{ fontSize: 12, color: palette.sub, fontWeight: '500' }}>{account?.name ?? '账户'}</Text>
        </TouchableOpacity>
      </View>

      {/* 类目列表：透光磨砂卡片 */}
      <ScrollView style={{ flex: 1 }} contentContainerStyle={st.clistWrap} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <GlassCard radius={22} contentStyle={st.clist}>
          {(() => {
            const visibleSel = listCats.find((c) => c.id === catId);
            const pinned = !visibleSel && catId !== null
              ? moreCats.find((c) => c.id === catId) ?? null
              : null;
            return pinned ? (
              <View style={[st.crow, { borderBottomColor: palette.border }]}>
                <View style={st.badgeWrap}>
                  <CategoryBadge icon={pinned.icon} size={30} iconSize={15} tone="primary" />
                </View>
                <Text style={[st.cn, { color: palette.text, fontWeight: '700' }]}>{pinned.name}</Text>
                <Ionicons name="checkmark" size={18} color={palette.primary} />
              </View>
            ) : null;
          })()}
          {listCats.map((c) => {
            const on = catId === c.id;
            return (
              <TouchableOpacity
                key={c.id}
                style={[st.crow, { borderBottomColor: palette.border }]}
                onPress={() => { setCatId(c.id); setInputMode('amount'); }}
              >
                <View style={st.badgeWrap}>
                  <CategoryBadge icon={c.icon} size={30} iconSize={15} tone={on ? 'primary' : 'default'} />
                </View>
                <Text style={[st.cn, { color: palette.text }, on && { fontWeight: '700', color: palette.primary }]}>{c.name}</Text>
                {on && <Ionicons name="checkmark" size={18} color={palette.primary} />}
              </TouchableOpacity>
            );
          })}
          <TouchableOpacity style={[st.crow, { borderBottomWidth: 0 }]} onPress={() => setSheet('other')}>
            <View style={[st.cic, { borderWidth: 1.5, borderStyle: 'dashed', borderColor: palette.primary, backgroundColor: 'transparent' }]}>
              <Ionicons name="add" size={16} color={palette.primary} />
            </View>
            <Text style={[st.cn, { color: palette.primary, fontWeight: '600' }]}>更多分类与自定义</Text>
          </TouchableOpacity>
        </GlassCard>
      </ScrollView>

      {/* 底部：备注输入条 / 磨砂数字键盘 / 编辑删除 */}
      {inputMode === 'note' ? (
        <GlassCard variant="bar" contentStyle={st.noteBar}>
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="输入备注（账单的补充说明）…"
            placeholderTextColor={palette.faint}
            maxLength={50}
            autoFocus
            style={[st.noteInput, { color: palette.text }]}
          />
          <TouchableOpacity style={[st.noteDone, { backgroundColor: palette.primary }]} onPress={() => setInputMode('amount')}>
            <Text style={{ color: palette.onAccent, fontWeight: '700', fontSize: 13 }}>完成</Text>
          </TouchableOpacity>
        </GlassCard>
      ) : keypadOpen ? (
        <GlassCard variant="sheet" radius={28} contentStyle={st.keypad}>
          {keysRows.map((row, ri) => (
            <View key={ri} style={st.krow}>
              {row.map((k) => {
                if (k.wide) {
                  return (
                    <TouchableOpacity key={k.k} style={st.keyWideTouch} activeOpacity={0.85} onPress={() => press(k.k)}>
                      <LinearGradient
                        colors={[palette.gradFrom, palette.gradTo]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={st.keyWide}
                      >
                        <Ionicons name="checkmark" size={18} color={palette.onGrad} />
                        <Text style={[st.keySaveTxt, { color: palette.onGrad }]}>{k.label}</Text>
                      </LinearGradient>
                    </TouchableOpacity>
                  );
                }
                return (
                  <TouchableOpacity
                    key={k.k}
                    style={[st.key, { backgroundColor: k.fn ? palette.primarySoft : palette.bubble }]}
                    activeOpacity={0.65}
                    onPress={() => press(k.k)}
                  >
                    <Text style={[st.keyTxt, { color: k.fn ? palette.primary : palette.text, fontSize: k.label.length > 1 ? 14 : 21, fontWeight: k.fn ? '700' : '500' }]}>
                      {k.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          ))}
        </GlassCard>
      ) : (
        <View style={st.editActions}>
          <TouchableOpacity style={[st.ebtn, { borderWidth: 1.5, borderColor: palette.danger, backgroundColor: palette.card }]} onPress={doDelete}>
            <Text style={{ color: palette.danger, fontSize: 14, fontWeight: '700' }}>删除这笔账单</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* 日期 */}
      <SheetModal visible={sheet === 'date'} onClose={() => setSheet(null)} title="选择日期">
        {Array.from({ length: 7 }, (_, i) => {
          const dd = new Date();
          dd.setDate(dd.getDate() - i);
          const s = `${dd.getFullYear()}-${String(dd.getMonth() + 1).padStart(2, '0')}-${String(dd.getDate()).padStart(2, '0')}`;
          return (
            <TouchableOpacity key={s} style={[st.pickRow, date === s && { backgroundColor: palette.primarySoft }]} onPress={() => { setDate(s); setSheet(null); }}>
              <Text style={{ color: date === s ? palette.primary : palette.text, fontWeight: date === s ? '700' : '400' }}>
                {dayLabel(s, today)}
              </Text>
            </TouchableOpacity>
          );
        })}
      </SheetModal>

      {/* 账户 */}
      <SheetModal visible={sheet === 'account'} onClose={() => setSheet(null)} title="选择账户">
        {accounts.map((a) => (
          <TouchableOpacity key={a.id} style={[st.pickRow, accountId === a.id && { backgroundColor: palette.primarySoft }]} onPress={() => { setAccountId(a.id); setSheet(null); }}>
            <CategoryBadge icon={a.icon} size={30} iconSize={15} tone={accountId === a.id ? 'primary' : 'default'} />
            <Text style={{ marginLeft: 10, color: accountId === a.id ? palette.primary : palette.text, fontWeight: accountId === a.id ? '700' : '400' }}>{a.name}</Text>
          </TouchableOpacity>
        ))}
      </SheetModal>

      {/* 更多分类面板（其他+分项+自定义） */}
      <SheetModal visible={sheet === 'other'} onClose={() => setSheet(null)} title="更多分类">
        <ScrollView style={{ maxHeight: 420 }} keyboardShouldPersistTaps="handled">
          {moreCats.map((c) => (
            <TouchableOpacity
              key={c.id}
              style={[st.pickRow, catId === c.id && { backgroundColor: palette.primarySoft }]}
              onPress={() => { setCatId(c.id); setInputMode('amount'); setSheet(null); }}
            >
              <CategoryBadge icon={c.icon} size={30} iconSize={15} tone={catId === c.id ? 'primary' : 'default'} />
              <Text style={{ marginLeft: 10, flex: 1, color: catId === c.id ? palette.primary : palette.text, fontWeight: catId === c.id ? '700' : '400' }}>{c.name}</Text>
              {catId === c.id && <Ionicons name="checkmark" size={18} color={palette.primary} />}
            </TouchableOpacity>
          ))}
          <TouchableOpacity style={[st.pickRow]} onPress={() => { setNewName(''); setNewIcon('🏷️'); setSheet('addcat'); }}>
            <Ionicons name="add-circle-outline" size={22} color={palette.primary} />
            <Text style={{ marginLeft: 10, color: palette.primary, fontWeight: '700', flex: 1 }}>自定义分类</Text>
          </TouchableOpacity>
        </ScrollView>
      </SheetModal>

      <SheetModal visible={sheet === 'addcat'} onClose={() => setSheet(null)} title="新增自定义分类">
        <TextInput
          value={newName}
          onChangeText={setNewName}
          placeholder="分类名称（如：化妆护肤）"
          placeholderTextColor={palette.faint}
          maxLength={10}
          style={[st.input, { backgroundColor: palette.keyFnBg, color: palette.text, borderColor: palette.border }]}
        />
        <View style={st.emojiRow}>
          {CAT_EMOJIS.map((e) => (
            <TouchableOpacity key={e} onPress={() => setNewIcon(e)} style={[st.emojiCell, newIcon === e && { backgroundColor: palette.primarySoft, borderWidth: 2, borderColor: palette.primary }]}>
              <Text style={{ fontSize: 22 }}>{e}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <TouchableOpacity
          style={[st.primaryBtn, { backgroundColor: palette.primary }]}
          onPress={() => {
            const name = newName.trim();
            if (!name) return;
            try {
              const parentId = type === 'expense' ? (otherCat?.id ?? null) : null;
              const id = addCategory(name, newIcon, type, parentId);
              bump();
              setCatId(id);
              setSheet(null);
            } catch {
              setSheet(null);
              Alert.alert('提示', '该分类可能已存在');
            }
          }}
        >
          <Text style={{ color: palette.onAccent, fontWeight: '700' }}>确定添加</Text>
        </TouchableOpacity>
      </SheetModal>
    </View>
  );
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: 'transparent' },
  topbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 48, paddingBottom: 8 },
  cancel: { fontSize: 14.5, fontWeight: '500' },
  saveTxt: { fontSize: 15, fontWeight: '700' },
  typeSeg: { flexDirection: 'row', alignItems: 'center', padding: 3, gap: 2 },
  typeBtn: { paddingHorizontal: 14, paddingVertical: 5, borderRadius: 999 },
  typeTxt: { fontSize: 14 },
  flash: { textAlign: 'center', fontSize: 12.5, paddingVertical: 6 },
  amount: { textAlign: 'center', fontSize: 54, fontWeight: '300', letterSpacing: -1.2, paddingVertical: 18, paddingHorizontal: 20, fontVariant: ['tabular-nums'] },
  metaRow: { flexDirection: 'row', justifyContent: 'center', gap: 10, paddingBottom: 14, paddingHorizontal: 16 },
  metaChip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 11, paddingVertical: 6, borderRadius: 999 },
  clistWrap: { flexGrow: 1, paddingHorizontal: 18, paddingBottom: 14 },
  clist: { paddingHorizontal: 14, paddingVertical: 4 },
  crow: { flexDirection: 'row', alignItems: 'center', height: 46, borderBottomWidth: StyleSheet.hairlineWidth },
  badgeWrap: { marginRight: 12 },
  cic: { width: 30, height: 30, borderRadius: 11, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  cn: { flex: 1, fontSize: 14.5 },
  keypad: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 22, gap: 8 },
  krow: { flexDirection: 'row', gap: 8 },
  key: { flex: 1, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 15 },
  keyWideTouch: { flex: 2, borderRadius: 15, overflow: 'hidden' },
  keyWide: { flex: 1, height: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 15 },
  keyTxt: { fontVariant: ['tabular-nums'] },
  keySaveTxt: { fontSize: 15, fontWeight: '700' },
  noteBar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 18, paddingVertical: 12 },
  noteInput: { flex: 1, fontSize: 14, paddingVertical: 8 },
  noteDone: { paddingHorizontal: 16, paddingVertical: 9, borderRadius: 20 },
  editActions: { paddingHorizontal: 20, paddingBottom: 22 },
  ebtn: { paddingVertical: 13, borderRadius: 16, alignItems: 'center' },
  input: { borderWidth: 1, borderRadius: 11, paddingHorizontal: 13, paddingVertical: 10, fontSize: 14, marginBottom: 10 },
  emojiRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 },
  emojiCell: { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  primaryBtn: { alignItems: 'center', paddingVertical: 12, borderRadius: 12 },
  pickRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11, paddingHorizontal: 8, borderRadius: 12 },
});
