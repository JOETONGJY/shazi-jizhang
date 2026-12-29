import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fetchRelease, resolveAndroidUpdate, UpdateCheckError, type ApkRelease } from './updatePackages';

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

test('缺少通用包时提示安装包不可用，不误报已是最新', async () => {
  await assert.rejects(resolveAndroidUpdate('1.0.11', ['arm64-v8a'], async (requestedTag) => {
    assert.equal(requestedTag, undefined);
    return { ...latest, assets: [armv7] };
  }), /安装包暂不可用/);
});

test('主发布页缺失、版本号错误或返回预发布版时报告异常', async () => {
  for (const release of [null, { ...latest, tag_name: 'unknown' }, packages]) {
    await assert.rejects(resolveAndroidUpdate('1.0.11', null, async () => release), UpdateCheckError);
  }
});

test('主发布页断网、限流、服务错误和无效响应均不能当成查询成功', async (t) => {
  const request = t.mock.method(globalThis, 'fetch', async () => { throw new TypeError('offline'); });
  const check = () => resolveAndroidUpdate('1.0.11', null, () => fetchRelease('https://example.invalid', 1000));
  await assert.rejects(check(), /检查网络/);
  for (const status of [403, 429]) {
    request.mock.mockImplementation(async () => new Response('', { status, headers: { 'x-ratelimit-remaining': '0' } }));
    await assert.rejects(check(), /过于频繁/);
  }
  request.mock.mockImplementation(async () => new Response('', { status: 503 }));
  await assert.rejects(check(), /暂时不可用/);
  request.mock.mockImplementation(async () => new Response('<html>'));
  await assert.rejects(check(), /无法读取版本信息/);
});

test('请求超时单独提示重试', async (t) => {
  t.mock.method(globalThis, 'fetch', (_url: string, options: RequestInit) =>
    new Promise((_resolve, reject) => options.signal?.addEventListener('abort', () => reject(new Error('aborted')))));
  await assert.rejects(fetchRelease('https://example.invalid', 5), /超时/);
});

test('上一次请求失败后可立即重试，并以服务器的最新响应为准', async (t) => {
  const request = t.mock.method(globalThis, 'fetch', async () => new Response('', { status: 503 }));
  const check = () => resolveAndroidUpdate('1.0.12', null, () => fetchRelease('https://example.invalid', 1000));
  await assert.rejects(check(), /暂时不可用/);
  request.mock.mockImplementation(async (_url, options) => {
    assert.equal(new Headers(options?.headers).get('Cache-Control'), 'no-cache');
    return Response.json(latest);
  });
  assert.equal(await check(), null);
  assert.equal(request.mock.callCount(), 2);
});

test('已经是最新版本时不查询小包页', async () => {
  const update = await resolveAndroidUpdate('1.0.12', ['arm64-v8a'], async (requestedTag) => {
    assert.equal(requestedTag, undefined);
    return latest;
  });
  assert.equal(update, null);
});
