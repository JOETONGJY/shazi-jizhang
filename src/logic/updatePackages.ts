export interface UpdateInfo {
  version: string;
  notes: string;
  apkUrl: string;
  size: number;
}

interface ReleaseAsset {
  name: string;
  browser_download_url: string;
  size: number;
  state: string;
}

export interface ApkRelease {
  tag_name: string;
  body?: string | null;
  prerelease: boolean;
  draft: boolean;
  assets?: ReleaseAsset[];
}

const ARCHITECTURES = new Set(['arm64-v8a', 'armeabi-v7a', 'x86_64', 'x86']);

export class UpdateCheckError extends Error {}

/** 仅主发布页的错误会传给用户。分包查询失败时仍可下载通用包。 */
export async function fetchRelease(url: string, timeoutMs: number): Promise<ApkRelease> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      headers: { Accept: 'application/vnd.github+json', 'Cache-Control': 'no-cache' },
      signal: abort.signal,
    });
    const rateLimited = response.status === 403 &&
      (response.headers.get('x-ratelimit-remaining') === '0' || response.headers.has('retry-after'));
    if (response.status === 429 || rateLimited) {
      throw new UpdateCheckError('检查更新过于频繁，请稍后再试');
    }
    if (!response.ok) throw new UpdateCheckError('更新服务暂时不可用，请稍后再试');
    return await response.json();
  } catch (error) {
    if (error instanceof UpdateCheckError) throw error;
    if (abort.signal.aborted) throw new UpdateCheckError('检查更新超时，请稍后重试');
    if (error instanceof SyntaxError) throw new UpdateCheckError('无法读取版本信息，请稍后重试');
    throw new UpdateCheckError('检查更新失败，请检查网络后重试');
  } finally {
    clearTimeout(timer);
  }
}

function normVer(v: string): number[] {
  const parts = v.replace(/^v/i, '').split('-')[0].split('.').map(Number);
  while (parts.length < 3) parts.push(0);
  return parts;
}

export function isNewer(remote: string, local: string): boolean {
  const a = normVer(remote);
  const b = normVer(local);
  for (let i = 0; i < 3; i++) {
    if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) > (b[i] ?? 0);
  }
  return false;
}

function findApk(release: ApkRelease, name: string): ReleaseAsset | undefined {
  if (Array.isArray(release.assets)) {
    return release.assets.find((asset) =>
      asset?.name === name && asset.state === 'uploaded' && Number.isSafeInteger(asset.size) &&
      asset.size > 0 && typeof asset.browser_download_url === 'string' && asset.browser_download_url.startsWith('https://'));
  }
}

export async function resolveAndroidUpdate(
  localVersion: string,
  deviceArchitectures: readonly string[] | null,
  getRelease: (tag?: string) => Promise<ApkRelease | null>,
): Promise<UpdateInfo | null> {
  const latest = await getRelease();
  const tag = latest?.tag_name;
  if (latest?.draft !== false || latest.prerelease !== false || typeof tag !== 'string' || !/^v\d+\.\d+\.\d+$/.test(tag)) {
    throw new UpdateCheckError('无法读取版本信息，请稍后重试');
  }
  if (!isNewer(tag, localVersion)) return null;

  const prefix = `shazi-jizhang-${tag}`;
  const universal = findApk(latest, `${prefix}-universal.apk`);
  if (!universal) throw new UpdateCheckError('发现新版本，安装包暂不可用，请稍后重试');

  let apk = universal;
  const architectures = deviceArchitectures?.filter((abi) => ARCHITECTURES.has(abi)) ?? [];
  if (architectures.length > 0) {
    // 单架构包放在独立的预发布页，旧版仍只会从 latest 取到通用 APK。
    const packageTag = `${tag}-apks`;
    const packages = await getRelease(packageTag).catch(() => null);
    if (packages?.tag_name === packageTag && packages.prerelease && !packages.draft) {
      for (const abi of architectures) {
        const match = findApk(packages, `${prefix}-${abi}.apk`);
        if (match) {
          apk = match;
          break;
        }
      }
    }
  }

  return { version: tag.slice(1), notes: latest.body ?? '', apkUrl: apk.browser_download_url, size: apk.size };
}
