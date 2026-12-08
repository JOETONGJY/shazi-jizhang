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
      asset.name === name && asset.state === 'uploaded' && asset.size > 0 && !!asset.browser_download_url);
  }
}

export async function resolveAndroidUpdate(
  localVersion: string,
  deviceArchitectures: readonly string[] | null,
  fetchRelease: (tag?: string) => Promise<ApkRelease | null>,
): Promise<UpdateInfo | null> {
  const latest = await fetchRelease();
  const tag = latest?.tag_name;
  if (!latest || !tag || !/^v\d+\.\d+\.\d+$/.test(tag) || !isNewer(tag, localVersion)) return null;

  const prefix = `shazi-jizhang-${tag}`;
  const universal = findApk(latest, `${prefix}-universal.apk`);
  if (!universal) return null;

  let apk = universal;
  const architectures = deviceArchitectures?.filter((abi) => ARCHITECTURES.has(abi)) ?? [];
  if (architectures.length > 0) {
    // 单架构包放在独立的预发布页，旧版仍只会从 latest 取到通用 APK。
    const packageTag = `${tag}-apks`;
    const packages = await fetchRelease(packageTag).catch(() => null);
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
