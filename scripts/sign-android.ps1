#Requires -Version 7.0
<#
Sign a Gradle release with APK Signature Scheme v3.1. Android 13+ accepts the
new signer via proof of rotation. Earlier devices retain the original signer.
#>
[CmdletBinding()]
param(
    [string]$KeyDirectory = (Join-Path $env:USERPROFILE '.android/shazi-jizhang'),
    [string]$BuildTools = (Join-Path $env:ANDROID_HOME 'build-tools/36.0.0')
)

$ErrorActionPreference = 'Stop'
$project = Split-Path -Parent $PSScriptRoot
$apkDirectory = Join-Path $project 'android/app/build/outputs/apk/release'
$signer = Join-Path $BuildTools 'apksigner.bat'
$aapt = Join-Path $BuildTools 'aapt.exe'
$legacyStore = Join-Path $project 'android/app/debug.keystore'
$releaseStore = Join-Path $KeyDirectory 'release.p12'
$lineage = Join-Path $KeyDirectory 'androidx.lineage'
$legacyDigest = 'fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c'
$releaseDigest = 'ce06e9d211ca0a79be95acf17bda1eb31bd9a401963d041f1b2071482d5d3d33'

# AndroidX declares a signature-level permission. Upgrading requires both installed
# data and permission capabilities. Pin the exact proof with rollback disabled.
if ((Get-FileHash -LiteralPath $lineage -Algorithm SHA256).Hash -ne
    'BD6766980866F7AAA51551B6ACA28A1CEEC8B797BC344B0A79D8A46F43991061') {
    throw 'Unexpected signing certificate lineage.'
}

function Assert-ApkRotation([string]$Apk) {
    $certs = & $signer verify --verbose --print-certs $Apk
    if ($LASTEXITCODE -ne 0 -or
        $certs -notcontains "Signer (minSdkVersion=24, maxSdkVersion=32) certificate SHA-256 digest: $legacyDigest" -or
        $certs -notcontains "Signer (minSdkVersion=33, maxSdkVersion=2147483647) certificate SHA-256 digest: $releaseDigest") {
        throw "Unexpected signing history or invalid APK: $Apk"
    }
}

$metadata = Get-Content -LiteralPath (Join-Path $apkDirectory 'output-metadata.json') -Raw | ConvertFrom-Json
$version = (Get-Content -LiteralPath (Join-Path $project 'app.json') -Raw | ConvertFrom-Json).expo.version
if ($metadata.applicationId -ne 'com.anonymous.jizhang' -or $metadata.variantName -ne 'release') {
    throw 'Expected the shazi-jizhang release variant.'
}
$abis = @('universal', 'arm64-v8a', 'armeabi-v7a', 'x86', 'x86_64')
$inputs = @{}
foreach ($item in $metadata.elements) {
    $abi = if ($item.filters.Count -eq 0) { 'universal' } else { $item.filters[0].value }
    if ($abi -notin $abis -or $inputs.ContainsKey($abi) -or $item.versionName -ne $version -or
        $item.versionCode -ne $metadata.elements[0].versionCode -or
        $item.outputFile -ne "app-$abi-release-unsigned.apk") {
        throw "Unexpected release metadata for $abi. Build a complete set of unsigned release APKs."
    }
    $apk = Join-Path $apkDirectory $item.outputFile
    $info = & $aapt dump badging $apk
    $package = "package: name='com.anonymous.jizhang' versionCode='$($item.versionCode)' versionName='$version'"
    if ($LASTEXITCODE -ne 0 -or !$info[0].StartsWith($package)) { throw "Package mismatch for $apk" }
    $inputs[$abi] = $apk
}
if ($inputs.Count -ne $abis.Count) { throw 'Incomplete APK set.' }

$destination = Join-Path $project "android/app/build/outputs/signed/v$version"
if (Test-Path -LiteralPath $destination) { throw "Signing output already exists: $destination" }
$staging = New-Item -ItemType Directory -Path "$destination-$(New-Guid)" -Force
try {
    $passwordFile = Join-Path $KeyDirectory 'password.dpapi'
    $secret = if (Test-Path -LiteralPath $passwordFile) {
        Get-Content -LiteralPath $passwordFile -Raw | ConvertTo-SecureString
    } else {
        Read-Host 'Release key password' -AsSecureString
    }
    $env:SHAZI_SIGNING_SECRET = [Net.NetworkCredential]::new('', $secret).Password
    $env:SHAZI_LEGACY_SECRET = 'android'
    foreach ($abi in $abis) {
        $output = Join-Path $staging.FullName "shazi-jizhang-v$version-$abi.apk"
        $options = @(
            'sign', '--out', $output, '--debuggable-apk-permitted', 'false',
            '--v4-signing-enabled', 'false', '--rotation-min-sdk-version', '33', '--lineage', $lineage,
            '--ks', $legacyStore, '--ks-key-alias', 'androiddebugkey',
            '--ks-pass', 'env:SHAZI_LEGACY_SECRET', '--key-pass', 'env:SHAZI_LEGACY_SECRET',
            '--next-signer', '--ks', $releaseStore, '--ks-key-alias', 'shazi-release',
            '--ks-pass', 'env:SHAZI_SIGNING_SECRET', '--key-pass', 'env:SHAZI_SIGNING_SECRET',
            $inputs[$abi]
        )
        & $signer @options
        if ($LASTEXITCODE -ne 0) { throw "Signing failed for $abi" }
        Assert-ApkRotation $output
    }
} finally {
    Remove-Item Env:SHAZI_SIGNING_SECRET,Env:SHAZI_LEGACY_SECRET -ErrorAction SilentlyContinue
}
Rename-Item -LiteralPath $staging.FullName -NewName "v$version"
Get-ChildItem -LiteralPath $destination -Filter '*.apk' | Select-Object Name, Length
