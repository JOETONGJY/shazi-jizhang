import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View, Alert } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import Constants from 'expo-constants';
import { useApp } from '../state/AppStore';
import { countTx, countDistinctDays, getMeta, setMeta } from '../db/repo';
import { CLASSIC_THEME_NAMES, EDITORIAL_THEME_NAMES, THEME_COLORS } from '../theme/themes';
import { backupCount, canUndoRestore, exportCsv, restoreFrom, shareBackup, getBackupDirUri, setBackupDirUri, undoRestore } from '../db/files';
import * as LegacyFS from 'expo-file-system/legacy';
import { setDailyReminder } from '../logic/reminder';
import { UpdateCheckError, type UpdateInfo } from '../logic/updatePackages';
import { dbFile } from '../db/database';
import { GlassCard } from '../components/GlassCard';
import type { SurfaceMode, ThemeName } from '../types';

type IonName = React.ComponentProps<typeof Ionicons>['name'];

const SURFACE_OPTIONS: { key: SurfaceMode; label: string }[] = [
  { key: 'flow', label: '流动磨砂' },
  { key: 'static', label: '静谧磨砂' },
  { key: 'flat', label: '纯色极简' },
];

export function MineScreen({ onOpen, onCheckUpdate }: { onOpen: (page: 'catManage' | 'accountManage' | 'budget' | 'recurrence') => void; onCheckUpdate: () => Promise<UpdateInfo | null> }) {
  const { palette, revision, themeName, dark, surface, setThemeName, setDark, setSurface, bump } = useApp();
  const [msg, setMsg] = useState('');
  const [updateStatus, setUpdateStatus] = useState('');
  const txCount = useMemo(() => countTx(), [revision]);
  const days = useMemo(() => countDistinctDays(), [revision]);
  const backups = useMemo(() => backupCount(), [revision]);
  const reminderOn = useMemo(() => getMeta('reminder', '0') === '1', [revision]);
  const backupDirSet = useMemo(() => getBackupDirUri() !== null, [revision]);

  async function requestBackupDir() {
    try {
      const res = await LegacyFS.StorageAccessFramework.requestDirectoryPermissionsAsync();
      if (res.granted) {
        await setBackupDirUri(res.directoryUri);
        bump();
        setMsg('已设置自动备份文件夹：退到后台和更新前会自动备份到那里（卸载后文件夹仍在）');
      }
    } catch (e) {
      setMsg(`设置失败：${String(e).slice(0, 50)}`);
    }
  }

  function pickBackupDir() {
    const cur = getBackupDirUri();
    if (!cur) {
      void requestBackupDir();
      return;
    }
    Alert.alert(
      '自动备份文件夹',
      '已设置。退到后台和安装更新前会自动把数据备份到该文件夹；卸载后文件夹不会被删除，重装后重新设置一次即可恢复。',
      [
        { text: '取消', style: 'cancel' },
        { text: '清除设置', style: 'destructive', onPress: () => { void setBackupDirUri(null).then(() => { bump(); setMsg('已清除自动备份文件夹'); }); } },
        { text: '更换文件夹', onPress: () => { void requestBackupDir(); } },
      ],
    );
  }

  async function toggleReminder(v: boolean) {
    const r = await setDailyReminder(v, 21, 0);
    setMeta('reminder', r.ok && v ? '1' : '0');
    bump();
    setMsg(r.msg);
  }

  async function doRestore() {
    const res = await DocumentPicker.getDocumentAsync({ multiple: false, copyToCacheDirectory: true });
    if (res.canceled) return;
    const uri = res.assets?.[0]?.uri;
    if (!uri) return;
    const r = await restoreFrom(uri);
    if (r.ok) bump();
    setMsg(r.msg);
  }

  function pickRestore() {
    if (!canUndoRestore()) {
      void doRestore();
      return;
    }
    Alert.alert('恢复账本', '可以导入备份文件，也可以恢复上次操作前的账本。', [
      { text: '取消', style: 'cancel' },
      { text: '从文件恢复', onPress: () => { void doRestore(); } },
      { text: '撤销上次恢复', onPress: () => {
        void undoRestore().then((r) => {
          if (r.ok) bump();
          setMsg(r.ok ? '已恢复上次操作前的账本' : r.msg);
        });
      } },
    ]);
  }

  function showAbout() {
    AlertAbout(dbFile().uri);
  }

  return (
    <View style={st.root}>
      <ScrollView contentContainerStyle={st.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={st.pageT}>
          <Text style={{ fontSize: 21, fontWeight: '800', color: palette.text }}>我的</Text>
          <TouchableOpacity onPress={showAbout} hitSlop={10}>
            <Ionicons name="information-circle-outline" size={20} color={palette.sub} />
          </TouchableOpacity>
        </View>

        <TouchableOpacity activeOpacity={0.9} onPress={showAbout}>
          <LinearGradient
            colors={[palette.gradFrom, palette.gradTo]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[st.hero, { borderColor: palette.glassBorder }]}
          >
            <View style={st.blob1} />
            <View style={st.blob2} />
            <Text style={{ fontSize: 17, fontWeight: '800', color: palette.onGrad }}>✦ 啥子记账</Text>
            <Text style={{ fontSize: 11.5, color: palette.onGradSub, marginTop: 5 }}>数据保存在这台手机，无账号、无广告</Text>
            <View style={st.heroNums}>
              <Num v={String(txCount)} k="已记笔数" textColor={palette.onGrad} subColor={palette.onGradSub} />
              <Num v={String(days)} k="坚持天数" textColor={palette.onGrad} subColor={palette.onGradSub} />
              <Num v={String(backups)} k="份本地备份" textColor={palette.onGrad} subColor={palette.onGradSub} />
            </View>
          </LinearGradient>
        </TouchableOpacity>

        {/* 外观与质感 */}
        <Group title="外观与质感" palette={palette}>
          {/* 新增：复古纸感三套定制主题 */}
          <View style={[st.themeBlock, { borderBottomColor: palette.border }]}>
            <View style={st.themeHeader}>
              <Text style={{ fontSize: 13, fontWeight: '700', color: palette.text }}>复古纸感主题</Text>
              <Text style={{ fontSize: 11, color: palette.faint }}>适配日间纸感 / 夜间流光</Text>
            </View>
            <View style={st.editorialGrid}>
              {EDITORIAL_THEME_NAMES.map((k: ThemeName) => {
                const t = THEME_COLORS[k];
                const active = themeName === k;
                return (
                  <TouchableOpacity
                    key={k}
                    activeOpacity={0.75}
                    onPress={() => setThemeName(k)}
                    style={[
                      st.editorialCard,
                      {
                        backgroundColor: active ? palette.primarySoft : palette.bubble,
                        borderColor: active ? palette.primary : palette.border,
                      },
                    ]}
                  >
                    <View style={st.swatchRow}>
                      {t.swatches.map((hex, idx) => (
                        <View
                          key={`${k}-${idx}`}
                          style={[
                            st.swatchDot,
                            { backgroundColor: hex, borderColor: palette.card, marginLeft: idx > 0 ? -5 : 0 },
                          ]}
                        />
                      ))}
                    </View>
                    <Text style={{ fontSize: 12.5, fontWeight: '700', color: active ? palette.primary : palette.text, marginTop: 7 }}>
                      {t.label}
                    </Text>
                    <Text style={{ fontSize: 10, color: palette.faint, marginTop: 2 }} numberOfLines={1}>
                      {t.subtitle}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* 保留原版四色经典配色 */}
            <Text style={{ fontSize: 11.5, color: palette.faint, marginTop: 12, marginBottom: 8 }}>经典配色</Text>
            <View style={st.classicRow}>
              {CLASSIC_THEME_NAMES.map((k: ThemeName) => {
                const t = THEME_COLORS[k];
                const active = themeName === k;
                return (
                  <TouchableOpacity
                    key={k}
                    activeOpacity={0.75}
                    onPress={() => setThemeName(k)}
                    style={[
                      st.classicChip,
                      {
                        backgroundColor: active ? palette.primarySoft : palette.bubble,
                        borderColor: active ? palette.primary : 'transparent',
                      },
                    ]}
                  >
                    <View style={[st.classicDot, { backgroundColor: t.primary }]} />
                    <Text style={{ fontSize: 11.5, fontWeight: active ? '700' : '500', color: active ? palette.primary : palette.text }}>
                      {t.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <Row icon="moon-outline" label="深色模式" palette={palette}>
            <TouchableOpacity
              style={[st.switchTrack, { backgroundColor: dark ? palette.primary : palette.border }]}
              onPress={() => setDark(!dark)}
              activeOpacity={0.8}
            >
              <View style={[st.knob, dark && { alignSelf: 'flex-end' }]} />
            </TouchableOpacity>
          </Row>

          <View style={st.surfaceRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
              <View style={[st.rowIcon, { backgroundColor: palette.bubble }]}>
                <Ionicons name="sparkles-outline" size={16} color={palette.primary} />
              </View>
              <Text style={[st.rowLabel, { color: palette.text }]}>界面材质</Text>
            </View>
            <View style={[st.surfaceSeg, { backgroundColor: palette.bubble }]}>
              {SURFACE_OPTIONS.map((opt) => {
                const active = surface === opt.key;
                return (
                  <TouchableOpacity
                    key={opt.key}
                    style={[
                      st.surfaceOpt,
                      active && { backgroundColor: palette.primarySoft, borderWidth: 1, borderColor: palette.primary },
                    ]}
                    onPress={() => setSurface(opt.key)}
                    activeOpacity={0.75}
                  >
                    <Text style={{ fontSize: 12, fontWeight: active ? '700' : '500', color: active ? palette.primary : palette.sub }}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </Group>

        <Group title="记账设置" palette={palette}>
          <Row icon="pricetags-outline" label="分类管理" palette={palette} onPress={() => onOpen('catManage')} />
          <Row icon="card-outline" label="账户管理" palette={palette} onPress={() => onOpen('accountManage')} />
          <Row icon="repeat-outline" label="周期记账" palette={palette} onPress={() => onOpen('recurrence')} />
          <Row icon="disc-outline" label="预算设置" palette={palette} last onPress={() => onOpen('budget')} />
        </Group>

        <Group title="数据" palette={palette}>
          <Row icon="share-outline" label="导出 CSV / Excel" palette={palette} onPress={async () => { const r = await exportCsv(); setMsg(r.msg); }} />
          <Row icon="folder-open-outline" label={backupDirSet ? '自动备份文件夹（已设置）' : '自动备份文件夹（未设置）'} palette={palette} onPress={pickBackupDir} />
          <Row icon="cloud-done-outline" label="备份与恢复" palette={palette} last onPress={() => {
            backupAlert({
              onBackup: async () => { const r = await shareBackup(); setMsg(r.msg); },
              onRestore: pickRestore,
            });
          }} />
        </Group>

        <Group title="通用" palette={palette}>
          <Row icon="notifications-outline" label="每晚记账提醒（21:00）" palette={palette}>
            <TouchableOpacity
              style={[st.switchTrack, { backgroundColor: reminderOn ? palette.primary : palette.border }]}
              onPress={() => toggleReminder(!reminderOn)}
              activeOpacity={0.8}
            >
              <View style={[st.knob, reminderOn && { alignSelf: 'flex-end' }]} />
            </TouchableOpacity>
          </Row>
          <Row icon="lock-closed-outline" label="应用锁" palette={palette} p1 />
          <Row icon="arrow-up-circle-outline" label="检查更新" palette={palette} last onPress={async () => {
            setUpdateStatus('正在检查…');
            try {
              const update = await onCheckUpdate();
              setUpdateStatus(update ? `发现新版本 v${update.version}` : '当前已是最新版本');
            } catch (error) {
              setUpdateStatus(error instanceof UpdateCheckError ? error.message : '检查更新失败，请稍后重试');
            }
          }}>
            {updateStatus ? (
              <Text style={{ maxWidth: '60%', fontSize: 12, color: palette.sub, textAlign: 'right' }}>
                {updateStatus}
              </Text>
            ) : null}
          </Row>
        </Group>

        <View style={st.trust}>
          <Text style={[st.trustChip, { backgroundColor: palette.primarySoft, color: palette.primary }]}>本地存储</Text>
          <Text style={[st.trustChip, { backgroundColor: palette.primarySoft, color: palette.primary }]}>无广告</Text>
          <Text style={[st.trustChip, { backgroundColor: palette.primarySoft, color: palette.primary }]}>数据可导出</Text>
        </View>
        {msg !== '' ? <Text style={{ textAlign: 'center', fontSize: 11.5, color: palette.primary, marginTop: 10, paddingHorizontal: 20 }}>{msg}</Text> : null}
        <View style={{ height: 16 }} />
      </ScrollView>
    </View>
  );
}

function AlertAbout(dbPath: string) {
  const v = Constants.expoConfig?.version ?? '1.0';
  Alert.alert(`关于 · 啥子记账 V${v}`, `本地记账App，无服务器、无账号。\n\n数据文件位置：\n${dbPath}\n\n备份与导出建议定期进行。`);
}

function backupAlert({ onBackup, onRestore }: { onBackup: () => void; onRestore: () => void }) {
  Alert.alert('备份与恢复', '备份可以导出到文件。恢复前会检查备份，并保留一份原账本供撤销。', [
    { text: '取消', style: 'cancel' },
    { text: '从备份恢复', onPress: onRestore },
    { text: '备份到文件', onPress: onBackup },
  ]);
}

function Num({ v, k, textColor, subColor }: { v: string; k: string; textColor: string; subColor: string }) {
  return (
    <View>
      <Text style={{ fontSize: 18, fontWeight: '800', color: textColor, fontVariant: ['tabular-nums'] }}>{v}</Text>
      <Text style={{ fontSize: 10.5, color: subColor, marginTop: 2 }}>{k}</Text>
    </View>
  );
}

function Group({ title, children, palette }: { title: string; children: React.ReactNode; palette: ReturnType<typeof useApp>['palette'] }) {
  return (
    <GlassCard radius={22} style={st.group}>
      <Text style={{ fontSize: 11, fontWeight: '600', color: palette.faint, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 4 }}>{title}</Text>
      {children}
    </GlassCard>
  );
}

function Row({ icon, label, palette, p1, last, onPress, children }: {
  icon: IonName; label: string;
  palette: ReturnType<typeof useApp>['palette'];
  p1?: boolean; last?: boolean;
  onPress?: () => void;
  children?: React.ReactNode;
}) {
  const body = (
    <>
      <View style={[st.rowIcon, { backgroundColor: palette.bubble }]}>
        <Ionicons name={icon} size={16} color={palette.primary} />
      </View>
      <Text style={[st.rowLabel, { color: palette.text }]}>{label}</Text>
      {p1 && <View style={[st.p1tag, { borderColor: palette.warn }]}><Text style={{ fontSize: 9.5, color: palette.warn }}>P1</Text></View>}
      {children ?? (onPress ? <Ionicons name="chevron-forward" size={16} color={palette.faint} /> : null)}
    </>
  );
  if (onPress || p1) {
    return (
      <TouchableOpacity
        style={[st.row, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: palette.border }]}
        onPress={p1 ? undefined : onPress}
        disabled={p1}
        activeOpacity={0.65}
      >
        {body}
      </TouchableOpacity>
    );
  }
  return <View style={[st.row, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: palette.border }]}>{body}</View>;
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: 'transparent' },
  scrollContent: { paddingBottom: 24 },
  pageT: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 50, paddingBottom: 10 },
  hero: { marginHorizontal: 18, borderRadius: 26, padding: 18, overflow: 'hidden', borderWidth: 1 },
  blob1: { position: 'absolute', right: -34, top: -44, width: 150, height: 150, borderRadius: 75, backgroundColor: 'rgba(255,255,255,0.12)' },
  blob2: { position: 'absolute', left: -26, bottom: -56, width: 130, height: 130, borderRadius: 65, backgroundColor: 'rgba(255,255,255,0.08)' },
  heroNums: { flexDirection: 'row', gap: 28, marginTop: 14 },
  group: { marginHorizontal: 18, marginTop: 14 },
  themeBlock: { paddingHorizontal: 14, paddingTop: 6, paddingBottom: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  themeHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  editorialGrid: { flexDirection: 'row', gap: 8 },
  editorialCard: { flex: 1, borderRadius: 16, padding: 10, borderWidth: 1.5 },
  swatchRow: { flexDirection: 'row', alignItems: 'center' },
  swatchDot: { width: 18, height: 18, borderRadius: 9, borderWidth: 1.5 },
  classicRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  classicChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1.2 },
  classicDot: { width: 10, height: 10, borderRadius: 5 },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 11 },
  rowIcon: { width: 32, height: 32, borderRadius: 11, alignItems: 'center', justifyContent: 'center', marginRight: 11 },
  rowLabel: { flex: 1, fontSize: 13.5, fontWeight: '500' },
  p1tag: { borderWidth: 1, borderRadius: 6, paddingHorizontal: 5, paddingVertical: 1, marginRight: 6 },
  switchTrack: { width: 42, height: 24, borderRadius: 12, padding: 2, justifyContent: 'center' },
  knob: { width: 20, height: 20, borderRadius: 10, backgroundColor: '#FFFFFF' },
  surfaceRow: { paddingHorizontal: 14, paddingTop: 11, paddingBottom: 14 },
  surfaceSeg: { flexDirection: 'row', borderRadius: 14, padding: 3, gap: 4 },
  surfaceOpt: { flex: 1, alignItems: 'center', paddingVertical: 7, borderRadius: 11 },
  trust: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 16 },
  trustChip: { fontSize: 10.5, fontWeight: '600', borderRadius: 999, paddingHorizontal: 11, paddingVertical: 4, overflow: 'hidden' },
});
