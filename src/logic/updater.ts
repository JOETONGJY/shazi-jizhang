import Constants from 'expo-constants';
import { supportedCpuArchitectures } from 'expo-device';
import { Platform } from 'react-native';
import { resolveAndroidUpdate, type ApkRelease, type UpdateInfo } from './updatePackages';

export { isNewer, type UpdateInfo } from './updatePackages';

const REPO = 'JOETONGJY/shazi-jizhang';
const CHECK_TIMEOUT_MS = 10_000;
const PACKAGE_LOOKUP_TIMEOUT_MS = 3_000;
/** GitHub 资产加速镜像（国内直连 release 资产经常完全超时），失败按序回退 */
const DOWNLOAD_MIRRORS = ['https://gh-proxy.com/', 'https://ghproxy.net/'];

/** APK 下载地址候选：直连优先，失败依次切镜像 */
export function apkDownloadCandidates(url: string): string[] {
  return [url, ...DOWNLOAD_MIRRORS.map((m) => m + url)];
}

export function currentVersion(): string {
  return Constants.expoConfig?.version ?? '0.0.0';
}

async function fetchRelease(tag?: string): Promise<ApkRelease | null> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), tag ? PACKAGE_LOOKUP_TIMEOUT_MS : CHECK_TIMEOUT_MS);
  const path = tag ? `tags/${encodeURIComponent(tag)}` : 'latest';
  try {
    const res = await fetch(`https://api.github.com/repos/${REPO}/releases/${path}`, {
      headers: { Accept: 'application/vnd.github+json' },
      signal: abort.signal,
    });
    return res.ok ? await res.json() : null;
  } finally {
    clearTimeout(timer);
  }
}

export async function checkForUpdate(): Promise<UpdateInfo | null> {
  const architectures = Platform.OS === 'android' ? supportedCpuArchitectures : null;
  return resolveAndroidUpdate(currentVersion(), architectures, fetchRelease);
}
