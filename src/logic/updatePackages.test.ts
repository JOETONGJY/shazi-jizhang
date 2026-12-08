import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveAndroidUpdate, type ApkRelease } from './updatePackages';

const tag = 'v1.0.12';
const packageTag = `${tag}-apks`;

function asset(abi: string, size: number, releaseTag = packageTag) {
  const name = `shazi-jizhang-${tag}-${abi}.apk`;
  return {
    name,
    size,
    state: 'uploaded',
    browser_download_url: `https://github.com/JOETONGJY/shazi-jizhang/releases/download/${releaseTag}/${name}`,
  };
}

const universal = asset('universal', 86_684_232, tag);
const arm64 = asset('arm64-v8a', 34_174_085);
const armv7 = asset('armeabi-v7a', 28_536_987);
const latest: ApkRelease = { tag_name: tag, body: '更新说明', prerelease: false, draft: false, assets: [universal] };
const packages: ApkRelease = { tag_name: packageTag, prerelease: true, draft: false, assets: [armv7, arm64] };

test('以设备支持的架构顺序选包，并保留正式版的更新说明', async () => {
  const requests: (string | undefined)[] = [];
  const update = await resolveAndroidUpdate('1.0.11', ['arm64-v8a', 'armeabi-v7a'], async (requestedTag) => {
    requests.push(requestedTag);
    return requestedTag ? packages : latest;
  });
  assert.deepEqual(requests, [undefined, packageTag]);
  assert.deepEqual(update, { version: '1.0.12', notes: '更新说明', apkUrl: arm64.browser_download_url, size: arm64.size });
});

test('只在设备支持该架构时使用可用的小包', async () => {
  const fetchRelease = async (requestedTag?: string) =>
    requestedTag ? { ...packages, assets: [armv7] } : latest;
  const compatible = await resolveAndroidUpdate('1.0.11', ['arm64-v8a', 'armeabi-v7a'], fetchRelease);
  const incompatible = await resolveAndroidUpdate('1.0.11', ['arm64-v8a'], fetchRelease);
  assert.equal(compatible?.apkUrl, armv7.browser_download_url);
  assert.equal(incompatible?.apkUrl, universal.browser_download_url);
});

test('小包页缺失、请求失败或附件尚未上传时使用通用包', async () => {
  const fetchSmallPackages = [
    async () => null,
    async () => { throw new Error('请求超时'); },
    async () => ({ ...packages, tag_name: 'v1.0.13-apks' }),
    async () => ({ ...packages, draft: true }),
    async () => ({ ...packages, assets: [{ ...arm64, state: 'starter' }] }),
  ];
  for (const fetchPackages of fetchSmallPackages) {
    const update = await resolveAndroidUpdate('1.0.11', ['arm64-v8a'], async (requestedTag) =>
      requestedTag ? fetchPackages() : latest);
    assert.equal(update?.apkUrl, universal.browser_download_url);
    assert.equal(update?.size, universal.size);
  }
});

test('架构未知时直接选通用包，不查询小包页', async () => {
  for (const architectures of [null, [], ['unknown']]) {
    const update = await resolveAndroidUpdate('1.0.11', architectures, async (requestedTag) => {
      assert.equal(requestedTag, undefined);
      return latest;
    });
    assert.equal(update?.apkUrl, universal.browser_download_url);
  }
});

test('缺少通用包时不会误选正式发布页内其他架构的 APK', async () => {
  const update = await resolveAndroidUpdate('1.0.11', ['arm64-v8a'], async (requestedTag) => {
    assert.equal(requestedTag, undefined);
    return { ...latest, assets: [armv7] };
  });
  assert.equal(update, null);
});

test('已经是最新版本时不查询小包页', async () => {
  const update = await resolveAndroidUpdate('1.0.12', ['arm64-v8a'], async (requestedTag) => {
    assert.equal(requestedTag, undefined);
    return latest;
  });
  assert.equal(update, null);
});
