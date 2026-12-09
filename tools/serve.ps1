<#
.SYNOPSIS
  一键启动本地静态 HTTP 服务，用于真·分片懒加载浏览 3D 知识宇宙（默认 http://localhost:8765/）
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

try {
  while ($Listener.IsListening) {
    $Ctx = $Listener.GetContext()
    try {
      $ReqPath = $Ctx.Request.Url.AbsolutePath.TrimStart('/')
      if ([string]::IsNullOrWhiteSpace($ReqPath)) { $ReqPath = 'index.html' }
      $SafePath = Join-Path $Root ($ReqPath -replace '/', '\')

      $Ctx.Response.Headers.Add('Cache-Control', 'no-cache')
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
