<#
.SYNOPSIS
  PowerShell 版索引构建器（与 build-indexes.mjs 完全等价，无需 Node 也可运行）
#>
$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
$RawDir = Join-Path $Root 'data\raw'
$ShardDir = Join-Path $Root 'data\shards'
$DataDir = Join-Path $Root 'data'

New-Item -ItemType Directory -Force -Path $RawDir, $ShardDir | Out-Null

# Move stray subagent batch if present
$StrayFile = 'd:\hk3d-data\raw\batch-l4-warch-craft.json'
if (Test-Path $StrayFile) {
  Move-Item -Force $StrayFile (Join-Path $RawDir 'batch-l4-warch-craft.json')
  Remove-Item -Recurse -Force 'd:\hk3d-data' -ErrorAction SilentlyContinue
}

$Buckets = @(-50000, -10000, -3000, -1500, -600, -200, 0, 200, 500, 800, 1100, 1300, 1500, 1600, 1700, 1780, 1840, 1880, 1915, 1945, 1965, 1985, 2000, 2012, 2020, 2026)

$byId = [ordered]@{}
$dupCount = 0
$files = Get-ChildItem -Path $RawDir -Filter '*.json' | Sort-Object Name

foreach ($f in $files) {
  $text = Get-Content -Raw -Encoding UTF8 $f.FullName
  $parsed = $text | ConvertFrom-Json
  $list = if ($parsed -is [System.Array]) { $parsed } elseif ($parsed.nodes) { $parsed.nodes } else { @($parsed) }
  foreach ($raw in $list) {
    if (-not $raw.id -or -not $raw.name) { continue }
    $id = [string]$raw.id
    if ($byId.Contains($id)) { $dupCount++; continue }
    $sy = if ($null -ne $raw.startYear) { [int]$raw.startYear } else { 0 }
    $py = if ($null -ne $raw.peakYear) { [int]$raw.peakYear } else { $sy }
    $ey = if ($null -ne $raw.endYear -and "$($raw.endYear)" -ne '') { [int]$raw.endYear } else { $null }
    $cl = @()
    if ($raw.crossLinks) { $cl = @($raw.crossLinks | ForEach-Object { [string]$_ }) }
    $st = [string]$raw.status
    if (@('active','tradition','evolved','superseded','frontier') -notcontains $st) { $st = 'active' }

    $node = [ordered]@{
      id = $id
      name = [string]$raw.name
      en = [string]$raw.en
      level = [int]($raw.level)
      parentId = $raw.parentId
      rootId = if ($raw.rootId) { [string]$raw.rootId } else { $id }
      color = $raw.color
      icon = $raw.icon
      startYear = $sy
      peakYear = $py
      endYear = $ey
      eraLabel = [string]$raw.eraLabel
      civ = if ($raw.civ) { [string]$raw.civ } else { '现代全球' }
      status = $st
      summary = [string]$raw.summary
      figures = [string]$raw.figures
      crossLinks = $cl
      estimatedTotal = if ($raw.estimatedTotal) { [int]$raw.estimatedTotal } else { 1 }
    }
    $byId[$id] = $node
  }
}

$childrenMap = @{}
foreach ($n in $byId.Values) {
  $pidKey = $n.parentId
  if ($pidKey -and $byId.Contains($pidKey)) {
    if (-not $childrenMap.ContainsKey($pidKey)) { $childrenMap[$pidKey] = New-Object System.Collections.ArrayList }
    [void]$childrenMap[$pidKey].Add($n)
  }
}

$subtreeCache = @{}
function Get-SubtreeCount($nid) {
  if ($subtreeCache.ContainsKey($nid)) { return $subtreeCache[$nid] }
  $sum = 1
  if ($childrenMap.ContainsKey($nid)) {
    foreach ($k in $childrenMap[$nid]) { $sum += (Get-SubtreeCount $k.id) }
  }
  $subtreeCache[$nid] = $sum
  return $sum
}

function Get-PathIds($nid) {
  $chain = New-Object System.Collections.ArrayList
  $seen = @{}
  $curId = $nid
  while ($curId -and $byId.Contains($curId) -and -not $seen.ContainsKey($curId)) {
    $seen[$curId] = $true
    $chain.Insert(0, $curId)
    $curId = $byId[$curId].parentId
  }
  return ,$chain.ToArray()
}

foreach ($n in $byId.Values) {
  $rootNode = $byId[$n.rootId]
  if (-not $n.color -and $rootNode -and $rootNode.color) { $n.color = $rootNode.color }
  $kids = if ($childrenMap.ContainsKey($n.id)) { $childrenMap[$n.id] } else { @() }
  $n['childCount'] = $kids.Count
  $n['hasChildren'] = ($kids.Count -gt 0)
  $n['actualTotal'] = Get-SubtreeCount $n.id
  $n.crossLinks = @($n.crossLinks | Where-Object { $byId.Contains($_) -and $_ -ne $n.id })
}

# Clean and write shards
Get-ChildItem -Path $ShardDir -Filter '*.json' -ErrorAction SilentlyContinue | Remove-Item -Force
$shardBundle = [ordered]@{}
foreach ($pidKey in $childrenMap.Keys) {
  $sortedKids = @($childrenMap[$pidKey] | Sort-Object { $_.startYear })
  $shardObj = [ordered]@{ parentId = $pidKey; count = $sortedKids.Count; children = $sortedKids }
  $json = $shardObj | ConvertTo-Json -Depth 10
  [System.IO.File]::WriteAllText((Join-Path $ShardDir "$pidKey.json"), $json, [System.Text.UTF8Encoding]::new($false))
  $shardBundle[$pidKey] = $shardObj
}

$roots = @($byId.Values | Where-Object { $_.level -eq 1 })
$levelCounts = [ordered]@{}
foreach ($n in $byId.Values) {
  $lk = "L$($n.level)"
  if (-not $levelCounts.Contains($lk)) { $levelCounts[$lk] = 0 }
  $levelCounts[$lk]++
}
$targetScale = 0
foreach ($r in $roots) { $targetScale += $r.estimatedTotal }

$manifest = [ordered]@{
  version = '1.0.0'
  generatedAt = (Get-Date).ToString('o')
  totalNodes = $byId.Count
  targetScale = $targetScale
  shardCount = $childrenMap.Count
  levelCounts = $levelCounts
  timelineBuckets = $Buckets
  roots = $roots
}
[System.IO.File]::WriteAllText((Join-Path $DataDir 'manifest.json'), ($manifest | ConvertTo-Json -Depth 10), [System.Text.UTF8Encoding]::new($false))

# Timeline index
$tlByNode = [ordered]@{}
foreach ($n in $byId.Values) {
  if ($n.level -le 2) {
    $tlByNode[$n.id] = @(for ($i=0; $i -lt $Buckets.Count; $i++) { 0 })
  }
}
foreach ($n in $byId.Values) {
  $chain = Get-PathIds $n.id
  for ($bi = 0; $bi -lt $Buckets.Count; $bi++) {
    if ($n.startYear -le $Buckets[$bi]) {
      foreach ($anc in $chain) {
        if ($tlByNode.Contains($anc)) { $tlByNode[$anc][$bi]++ }
      }
    }
  }
}
$timelineIndex = [ordered]@{ buckets = $Buckets; byNode = $tlByNode }
[System.IO.File]::WriteAllText((Join-Path $DataDir 'timeline-index.json'), ($timelineIndex | ConvertTo-Json -Depth 6 -Compress), [System.Text.UTF8Encoding]::new($false))

# Search index
$searchList = New-Object System.Collections.ArrayList
foreach ($n in $byId.Values) {
  [void]$searchList.Add([ordered]@{
    id = $n.id; n = $n.name; en = $n.en; lv = $n.level; r = $n.rootId
    p = (Get-PathIds $n.id); y = $n.startYear; ey = $n.endYear
    st = $n.status; c = $n.civ; f = $n.figures
  })
}
[System.IO.File]::WriteAllText((Join-Path $DataDir 'search-index.json'), ($searchList | ConvertTo-Json -Depth 6 -Compress), [System.Text.UTF8Encoding]::new($false))

# Fallback bundle for direct file:// opening
$fallbackObj = [ordered]@{
  manifest = $manifest
  timelineIndex = $timelineIndex
  searchIndex = $searchList
  shards = $shardBundle
}
$fbJs = "window.__ATLAS_FALLBACK__ = " + ($fallbackObj | ConvertTo-Json -Depth 12 -Compress) + ";`n"
[System.IO.File]::WriteAllText((Join-Path $DataDir 'bundle-fallback.js'), $fbJs, [System.Text.UTF8Encoding]::new($false))

Write-Output "Build complete! Files: $($files.Count) | Nodes: $($byId.Count) | Dupes skipped: $dupCount | Shards: $($childrenMap.Count)"
foreach ($k in $levelCounts.Keys) { Write-Output "  $k : $($levelCounts[$k])" }
