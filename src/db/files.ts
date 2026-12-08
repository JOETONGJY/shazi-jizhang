import * as Sharing from 'expo-sharing';
import { Directory, File, Paths } from 'expo-file-system';
import * as LegacyFS from 'expo-file-system/legacy';
import { getDb } from './database';
import { backupFileName, txToCsv } from '../logic/csv';
import { getMeta, setMeta, listTxAll } from './repo';
import { restoreLedger } from './restore';

const SAF = LegacyFS.StorageAccessFramework;
const BACKUP_DIR_META_KEY = 'backup_dir_uri';
const SAF_KEEP = 3;
let fileSequence = 0;

/** 用户授权的持久备份文件夹（SAF，卸载后文件夹仍在）；未设置返回 null */
export function getBackupDirUri(): string | null {
  const v = getMeta(BACKUP_DIR_META_KEY, '');
  return v !== '' ? v : null;
}

export async function setBackupDirUri(uri: string | null): Promise<void> {
  setMeta(BACKUP_DIR_META_KEY, uri ?? '');
}

/** 把当前数据库写入 SAF 文件夹（base64 中转），滚动保留最近 SAF_KEEP 份 */
async function backupToDir(dirUri: string): Promise<string> {
  const snapshot = new File(Paths.cache, `jizhang-export-${Date.now()}-${fileSequence++}.db`);
  let fileUri: string | undefined;
  try {
    writeSnapshot(snapshot);
    const base64 = await LegacyFS.readAsStringAsync(snapshot.uri, { encoding: LegacyFS.EncodingType.Base64 });
    fileUri = await SAF.createFileAsync(dirUri, backupFileName(new Date()), 'application/octet-stream');
    await LegacyFS.writeAsStringAsync(fileUri, base64, { encoding: LegacyFS.EncodingType.Base64 });
  } catch (error) {
    if (fileUri) await SAF.deleteAsync(fileUri).catch(() => {});
    throw error;
  } finally {
    removeTempFile(snapshot);
  }
  // 滚动清理：名字含 jizhang- 且字典序即时间序
  try {
    const uris = await SAF.readDirectoryAsync(dirUri);
    const ours = uris
      .filter((u) => decodeURIComponent(u).includes('/jizhang-'))
      .sort()
      .reverse();
    for (const old of ours.slice(SAF_KEEP)) {
      await SAF.deleteAsync(old).catch(() => {});
    }
  } catch {
    // 清理失败不影响本次备份
  }
  return fileUri;
}

/** 确保安装更新前有一份外部可达的备份：SAF 文件夹优先，否则弹分享面板 */
export async function ensureBackupBeforeInstall(): Promise<{ msg: string }> {
  const dir = getBackupDirUri();
  if (dir) {
    await backupToDir(dir);
    return { msg: '已把数据备份到自动备份文件夹' };
  }
  const f = createBackup(3);
  const ok = await share(f);
  return { msg: ok ? '已生成备份，请在分享面板选择保存位置（如「保存到文件」）' : `备份已生成：${f.name}` };
}

export function backupDir(): Directory {
  return new Directory(Paths.document, 'jizhang-backups');
}

export function backupCount(): number {
  try {
    const dir = backupDir();
    if (!dir.exists) return 0;
    return dir.list().filter((e) => e instanceof File && e.name.endsWith('.db')).length;
  } catch {
    return 0;
  }
}

function sqlitePath(file: File): string {
  return decodeURIComponent(file.uri.replace(/^file:\/\//, ''));
}

function removeTempFile(file: File): void {
  try {
    if (file.exists) file.delete();
  } catch {
    // 清理缓存失败不影响已完成的操作。
  }
}

function writeSnapshot(target: File): void {
  if (target.exists) throw new Error('备份文件名冲突，请重试');
  try {
    getDb().runSync('VACUUM main INTO ?', sqlitePath(target));
  } catch (error) {
    removeTempFile(target);
    throw error;
  }
}

function createSnapshot(dir: Directory): File {
  dir.create({ idempotent: true, intermediates: true });
  const now = new Date();
  const suffix = `${String(now.getMilliseconds()).padStart(3, '0')}-${String(fileSequence++).padStart(6, '0')}`;
  const name = backupFileName(now).replace(/\.db$/, `-${suffix}.db`);
  const target = new File(dir, name);
  writeSnapshot(target);
  return target;
}

function listBackups(dir: Directory): File[] {
  if (!dir.exists) return [];
  return dir.list()
    .filter((e): e is File => e instanceof File && e.name.endsWith('.db'))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** 生成一份备份文件并保留最近几份。 */
function createBackup(keep = 3): File {
  const dir = backupDir();
  const target = createSnapshot(dir);
  const older = listBackups(dir).filter((f) => f.uri !== target.uri);
  for (const old of older.slice(0, Math.max(0, older.length - keep + 1))) removeTempFile(old);
  return target;
}

/** 退到后台时调用：静默自动备份，失败不影响使用 */
export function autoBackup(): void {
  void (async () => {
    try {
      createBackup(3); // 私有目录滚动备份（防数据库损坏）
    } catch {
      // 备份失败不打扰用户
    }
    const dir = getBackupDirUri();
    if (dir) {
      try {
        await backupToDir(dir); // 用户文件夹备份（卸载也不丢）
      } catch {
        // 同上
      }
    }
  })();
}

async function share(file: File): Promise<boolean> {
  if (!(await Sharing.isAvailableAsync())) return false;
  await Sharing.shareAsync(file.uri);
  return true;
}

/** 导出全量账单 CSV（用系统分享面板，可存文件/发给自己） */
export async function exportCsv(): Promise<{ ok: boolean; msg: string }> {
  try {
    const csv = txToCsv(listTxAll());
    const f = new File(Paths.cache, `jizhang-export-${Date.now()}.csv`);
    f.write(csv);
    const ok = await share(f);
    return ok ? { ok: true, msg: '已生成，请在分享面板选择保存位置' } : { ok: false, msg: '当前设备不支持分享面板' };
  } catch (e) {
    return { ok: false, msg: `导出失败：${String(e)}` };
  }
}

/** 手动备份到文件并分享出去 */
export async function shareBackup(): Promise<{ ok: boolean; msg: string }> {
  try {
    const f = createBackup(3);
    const ok = await share(f);
    return ok ? { ok: true, msg: `备份完成：${f.name}` } : { ok: false, msg: `备份已生成但无法分享：${f.name}` };
  } catch (e) {
    return { ok: false, msg: `备份失败：${String(e)}` };
  }
}

function rollbackDir(): Directory {
  return new Directory(Paths.document, 'jizhang-before-restore');
}

export function canUndoRestore(): boolean {
  try {
    return listBackups(rollbackDir()).length > 0;
  } catch {
    return false;
  }
}

export async function undoRestore(): Promise<{ ok: boolean; msg: string }> {
  try {
    const previous = listBackups(rollbackDir()).slice(-1)[0];
    if (!previous) return { ok: false, msg: '没有可恢复的原账本' };
    return await restoreFrom(previous.uri);
  } catch (error) {
    return { ok: false, msg: `撤销恢复失败：${String(error)}` };
  }
}

/** 先验证缓存副本并保留原账本快照，再在单个事务中恢复。 */
export async function restoreFrom(fileUri: string): Promise<{ ok: boolean; msg: string }> {
  const staged = new File(Paths.cache, `jizhang-restore-${Date.now()}-${fileSequence++}.db`);
  let rollback: File | undefined;
  try {
    const src = new File(fileUri);
    if (!src.exists) return { ok: false, msg: '文件不存在' };
    if (src.size > 50 * 1024 * 1024) return { ok: false, msg: '文件过大，不是有效的备份' };
    await src.copy(staged);
    restoreLedger(getDb(), sqlitePath(staged), () => {
      rollback = createSnapshot(rollbackDir());
    });
  } catch (e) {
    if (rollback) removeTempFile(rollback);
    return { ok: false, msg: `恢复失败：${String(e)}` };
  } finally {
    removeTempFile(staged);
  }
  try {
    for (const old of listBackups(rollbackDir())) {
      if (old.uri !== rollback?.uri) removeTempFile(old);
    }
  } catch {
    // 清理旧快照失败不影响恢复。
  }
  return { ok: true, msg: '恢复成功，可以从备份与恢复撤销' };
}
