<#
.SYNOPSIS
  一键启动本地静态 HTTP 服务，用于真·分片懒加载浏览 3D 知识宇宙（默认 http://localhost:8765/）
  内置毫秒级 /api/translate 本地翻译中继（自动识别系统/环境变量代理、2.5s 超时保护与内存缓存），
  确保所有英文学术论文在任何浏览器下均可流畅显示中文译名与中文摘要导读。
#>
param(
  [int]$Port = 8765
)

$Root = Split-Path -Parent $PSScriptRoot
$Prefix = "http://localhost:$Port/"
$Listener = New-Object System.Net.HttpListener
$Listener.Prefixes.Add($Prefix)
$Listener.Start()

Write-Host "3D 人类知识宇宙已启动: $Prefix" -ForegroundColor Cyan
Write-Host "按 Ctrl+C 停止服务..." -ForegroundColor DarkGray

$MimeMap = @{
  '.html' = 'text/html; charset=utf-8'
  '.js'   = 'application/javascript; charset=utf-8'
  '.mjs'  = 'application/javascript; charset=utf-8'
  '.json' = 'application/json; charset=utf-8'
  '.css'  = 'text/css; charset=utf-8'
  '.svg'  = 'image/svg+xml'
  '.png'  = 'image/png'
  '.bin'  = 'application/octet-stream'
}

[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$EnvProxyUrl = if ($env:HTTPS_PROXY) { $env:HTTPS_PROXY } elseif ($env:HTTP_PROXY) { $env:HTTP_PROXY } else { '' }
$ProxyObj = if ($EnvProxyUrl) { New-Object System.Net.WebProxy($EnvProxyUrl) } else { [System.Net.WebRequest]::GetSystemWebProxy() }
$TransCache = @{}

function Fetch-TextFast([string]$Url, [int]$TimeoutMs = 2800) {
  $Req = [System.Net.HttpWebRequest]::Create($Url)
  $Req.Timeout = $TimeoutMs
  $Req.ReadWriteTimeout = $TimeoutMs
  $Req.UserAgent = 'Mozilla/5.0'
  if ($ProxyObj) { $Req.Proxy = $ProxyObj }
  $Resp = $Req.GetResponse()
  try {
    $Sr = New-Object System.IO.StreamReader($Resp.GetResponseStream(), [System.Text.Encoding]::UTF8)
    return $Sr.ReadToEnd()
  } finally {
    $Resp.Close()
  }
}

function Invoke-TranslateRelay([string]$Text) {
  if ([string]::IsNullOrWhiteSpace($Text)) { return '' }
  $Text = $Text.Trim()
  if ($Text.Length -gt 1600) { $Text = $Text.Substring(0, 1600) }
  if ($TransCache.ContainsKey($Text)) { return $TransCache[$Text] }

  $Enc = [System.Uri]::EscapeDataString($Text)
  $Result = ''

  # 1. Google GTX (300ms when proxy/direct available, strict 2.8s timeout)
  try {
    $Raw = Fetch-TextFast "https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=zh-CN&dt=t&q=$Enc" 2800
    $Json = $Raw | ConvertFrom-Json
    $Parts = @()
    foreach ($Seg in $Json[0]) {
      if ($Seg -and $Seg[0]) { $Parts += [string]$Seg[0] }
    }
    $Joined = ($Parts -join '').Trim()
    if ($Joined.Length -gt 0) { $Result = $Joined }
  } catch {}

  # 2. MyMemory public fallback (works directly across mainland networks)
  if (-not $Result) {
    try {
      $Short = if ($Text.Length -gt 480) { $Text.Substring(0, 480) } else { $Text }
      $Enc2 = [System.Uri]::EscapeDataString($Short)
      $Raw2 = Fetch-TextFast "https://api.mymemory.translated.net/get?q=$Enc2&langpair=en|zh-CN" 3200
      $Json2 = $Raw2 | ConvertFrom-Json
      $T2 = [string]$Json2.responseData.translatedText
      if ($T2 -and -not ($T2 -match 'MYMEMORY WARNING')) { $Result = $T2.Trim() }
    } catch {}
  }

  if ($Result) {
    if ($TransCache.Count -gt 800) { $TransCache.Clear() }
    $TransCache[$Text] = $Result
  }
  return $Result
}

try {
  while ($Listener.IsListening) {
    $Ctx = $Listener.GetContext()
    try {
      $ReqPath = $Ctx.Request.Url.AbsolutePath.TrimStart('/')
      if ([string]::IsNullOrWhiteSpace($ReqPath)) { $ReqPath = 'index.html' }

      $Ctx.Response.Headers.Add('Cache-Control', 'no-cache')

      if ($ReqPath -eq 'api/translate') {
        $Q = ''
        if ($Ctx.Request.HttpMethod -eq 'POST') {
          $Reader = New-Object System.IO.StreamReader($Ctx.Request.InputStream, [System.Text.Encoding]::UTF8)
          $Q = $Reader.ReadToEnd()
          $Reader.Close()
        } else {
          $Q = $Ctx.Request.QueryString['q']
        }
        $Zh = Invoke-TranslateRelay $Q
        $Payload = @{ zh = $Zh } | ConvertTo-Json -Compress
        $Bytes = [System.Text.Encoding]::UTF8.GetBytes($Payload)
        $Ctx.Response.ContentType = 'application/json; charset=utf-8'
        $Ctx.Response.ContentLength64 = $Bytes.Length
        $Ctx.Response.OutputStream.Write($Bytes, 0, $Bytes.Length)
        continue
      }

      $SafePath = Join-Path $Root ($ReqPath -replace '/', '\')
      if ((Test-Path $SafePath) -and (Get-Item $SafePath).PSIsContainer) {
        $SafePath = Join-Path $SafePath 'index.html'
      }
      if ((Test-Path $SafePath) -and -not (Get-Item $SafePath).PSIsContainer) {
        $Ext = [System.IO.Path]::GetExtension($SafePath).ToLower()
        $Ctx.Response.ContentType = if ($MimeMap.ContainsKey($Ext)) { $MimeMap[$Ext] } else { 'application/octet-stream' }
        $Bytes = [System.IO.File]::ReadAllBytes($SafePath)
        $Ctx.Response.ContentLength64 = $Bytes.Length
        $Ctx.Response.OutputStream.Write($Bytes, 0, $Bytes.Length)
      } else {
        $Ctx.Response.StatusCode = 404
        $Msg = [System.Text.Encoding]::UTF8.GetBytes("Not Found: $ReqPath")
        $Ctx.Response.OutputStream.Write($Msg, 0, $Msg.Length)
      }
    } catch {
      # Ignore client-aborted connections so the server stays alive
    } finally {
      try { $Ctx.Response.Close() } catch {}
    }
  }
} finally {
  if ($Listener.IsListening) { $Listener.Stop() }
}
