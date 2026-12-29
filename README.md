# 啥子记账

**一款纯本地、无广告、无账号的极简记账App。**

> 数据保存在你的手机里，不联网、不上传、不需要登录任何账号——记账这件事，就该这么简单。

- **3秒记一笔**：大按钮直达，常用类目一屏选完
- **预算圆环**：每月预算消耗一眼看清，接近上限变黄、超支变红
- **周期记账**：房租、工资、会员费设置一次，自动按日记账
- **深色模式** 不同主题色可选择
- **数据自由**：一键导出CSV，随时备份恢复

---

## 下载安装

前往 [**Releases 页面**](../../releases) 下载最新的 APK 安装包：

1. 手机浏览器打开 Releases 页面，点击 APK 文件下载
2. 点击安装时，系统会提示"允许安装未知来源应用"——允许即可
3. 打开App

> 正式发布页提供通用 APK。发布说明附有分架构下载页时，可以按设备架构手动下载，例如 **arm64-v8a** 版约 33 MB。不确定时可选择通用 APK。新版 App 会在「我的 → 检查更新」优先选择匹配的小包。支持 Android 7.0 及以上系统，使用相同签名覆盖安装可保留已有数据。

---

## 功能一览

### 记账
- **常用类目直选**：饮食、交通、购物、医疗、休闲娱乐，列表一屏选完
- **更多分类**：居家物业、通讯话费、人情往来、金融保险、学习进修、宠物、旅行度假
- **自定义分类**：想要啥类目自己加，图标支持自定义
- **备注、日期、账户**：备注原地输入，支持现金/微信/支付宝/银行卡及自定义账户

### 预算
- **每月总预算 + 分类预算**，双层管控
- 首页预算圆环实时显示消耗进度，接近上限变黄、超支变红
- 预算按自然月计算，每月1日自动清零重新累计

### 周期记账
- 房租、工资、视频会员这类**固定收支**，设置一次
- App打开时自动按日期记入账单，漏开几天也会自动补齐

### 统计
- 本月支出/收入/结余/日均支出，一屏总览
- 收支趋势、分类占比环形图、分类排行、日历热力图

### 数据安全
- **本地SQLite存储**，单文件、可备份
- 退到后台自动备份（滚动保留最近3份）
- **导出 CSV/Excel**，字段与主流记账App对齐，随时迁移

---

## 技术栈

| 层 | 技术 |
|---|---|
| 框架 | React Native 0.81 + Expo SDK 57 |
| 语言 | TypeScript |
| 本地存储 | expo-sqlite（SQLite 单文件） |
| 图表 | react-native-svg 自绘 |
| 构建 | Gradle 9.3 + JDK 17 |

## 从源码构建

```bash
# 环境要求：Node.js 18+，并完成 React Native 安卓环境配置（JDK 17 + Android SDK）
npm install
cd android
./gradlew.bat assembleDebug         # 本地调试包在 app/build/outputs/apk/debug/
```

### Android 发布签名与旧版迁移

v1.0.12 及以前的 GitHub 安装包使用了仓库中的调试证书。后续 GitHub APK 使用 [Android 签名轮换](https://developer.android.com/tools/apksigner) 保留覆盖升级能力。Android 13 及以上通过 v3.1 识别新的正式证书。Android 7 至 12L 仍信任原调试证书，旧密钥公开的风险在这些系统上仍然存在。

维护者使用 PowerShell 7、JDK 17 和 Android SDK Build Tools 36.0.0。在项目根目录运行以下命令。构建环境应关闭 Gradle 的直接签名配置（`jizhangRelease*`），以生成供轮换脚本处理的未签名 APK。

```powershell
.\android\gradlew.bat -p android :app:assembleRelease
if ($LASTEXITCODE -eq 0) { .\scripts\sign-android.ps1 }
```

脚本核对包名、版本、轮换证明和两个系统版本区间的证书指纹。五个包全部通过后，从 `android/app/build/outputs/signed/vX.Y.Z/` 发布。升级验收时从旧版覆盖安装，核对原账本笔数、金额、分类和预算。原签名在轮换证明中保留数据迁移和 AndroidX 签名权限继承能力，禁止签名回滚。

密钥目录默认为 `%USERPROFILE%\.android\shazi-jizhang`。其中 `release.p12` 保存别名为 `shazi-release` 的私钥，`androidx.lineage` 保存轮换证明。Windows 的 `password.dpapi` 只适用于原用户环境。换机前应将密钥库用独立密码加密导出，与轮换证明一起离线保管。新环境可通过 `-KeyDirectory` 指定目录，脚本会在缺少本机加密凭据时提示输入密码。

在原 Windows 账号下，可使用下列命令导出可迁移的加密副本。选择仓库外的空目录，并将备份密码与密钥库分开保存。

```powershell
$keys = Join-Path $env:USERPROFILE '.android/shazi-jizhang'
$offline = Read-Host '离线备份目录的完整路径'
if (!(Test-Path -LiteralPath $offline -PathType Container) -or (Get-ChildItem -LiteralPath $offline -Force)) {
    throw '请选择已创建的空目录'
}
try {
    $original = Get-Content (Join-Path $keys 'password.dpapi') -Raw | ConvertTo-SecureString
    $backup = Read-Host '为备份设置独立的强密码' -AsSecureString
    $env:SHAZI_SOURCE_PASS = [Net.NetworkCredential]::new('', $original).Password
    $env:SHAZI_BACKUP_PASS = [Net.NetworkCredential]::new('', $backup).Password
    & "$env:JAVA_HOME/bin/keytool.exe" -importkeystore -srcalias shazi-release `
        -srckeystore (Join-Path $keys 'release.p12') -srcstorepass:env SHAZI_SOURCE_PASS `
        -destkeystore (Join-Path $offline 'release.p12') -deststoretype PKCS12 `
        -deststorepass:env SHAZI_BACKUP_PASS -destkeypass:env SHAZI_BACKUP_PASS
    if ($LASTEXITCODE -ne 0) { throw '导出密钥失败' }
    Copy-Item -LiteralPath (Join-Path $keys 'androidx.lineage') -Destination $offline
} finally {
    Remove-Item Env:SHAZI_SOURCE_PASS,Env:SHAZI_BACKUP_PASS -ErrorAction SilentlyContinue
}
```

### GitHub Android 分包发布

1. 由同一次源码构建产出通用 APK 与各架构的 APK。核对各包的包名、版本号、`versionCode` 和签名证书一致。
2. 先将小包发布到同一提交的预发布页，标签使用 `vX.Y.Z-apks`。文件名使用 `shazi-jizhang-vX.Y.Z-<ABI>.apk`，其中 ABI 为 `arm64-v8a`、`armeabi-v7a`、`x86_64` 或 `x86`。
3. 将 `shazi-jizhang-vX.Y.Z-universal.apk` 作为唯一的 APK 上传到正式发布 `vX.Y.Z`，在发布说明中链接预发布页，再将正式版设为最新。旧版 App 可以跨版本升级到通用包。新版按设备架构查询同版本的小包，查不到时使用通用包。

开发调试：

```bash
npm install
npx expo start                      # 配合 Expo Go 扫码，或安卓模拟器
npm test                            # 逻辑层单元测试
```

## 隐私

- 不收集任何数据、无任何网络请求、无任何追踪
- 全部数据存储在App私有目录，卸载即清除
- 支持导出的字段：`日期,类型,分类,金额,账户,备注`

## 协议

[MIT](LICENSE)
