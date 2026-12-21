# Bat GPU roi (High performance) cho cac trinh duyet Chromium tren Windows.
# Chi ap dung khi may THUC SU co GPU roi (NVIDIA / AMD Radeon RX / Intel Arc).
# May chi co iGPU / khong co GPU roi: script se go bo thiet lap cu va giu mac dinh iGPU.
# Ghi vao HKCU\Software\Microsoft\DirectX\UserGpuPreferences (khong can quyen Admin).
# Khoi dong lai trinh duyet de ap dung. Chay lai file nay de bat lai.

$ErrorActionPreference = 'SilentlyContinue'
$regPath = 'HKCU:\Software\Microsoft\DirectX\UserGpuPreferences'
if (-not (Test-Path $regPath)) { New-Item -Path $regPath -Force | Out-Null }

# --- Phat hien GPU roi ---
$discrete = @()
$adapters = @(Get-CimInstance Win32_VideoController -ErrorAction SilentlyContinue)
foreach ($a in $adapters) {
  $name = [string]$a.Name
  if ($name -match 'Microsoft|Basic|Remote|Virtual|Parsec|spacedesk|VMware|Hyper-V|Citrix|DisplayLink|Oculus') { continue }
  if ($name -match 'NVIDIA|GeForce|Quadro|RTX|GTX|Radeon\s*(RX|Pro|VII)|\bRX\s?\d{3,4}\b|Intel.*\bArc\b') { $discrete += $name }
}
$hasDgpu = $discrete.Count -gt 0

$paths = @()
if ($env:ProgramFiles) { $paths += (Join-Path $env:ProgramFiles 'Google\Chrome\Application\chrome.exe') }
if (${env:ProgramFiles(x86)}) { $paths += (Join-Path ${env:ProgramFiles(x86)} 'Google\Chrome\Application\chrome.exe') }
if (${env:ProgramFiles(x86)}) { $paths += (Join-Path ${env:ProgramFiles(x86)} 'Microsoft\Edge\Application\msedge.exe') }
if ($env:ProgramFiles) { $paths += (Join-Path $env:ProgramFiles 'Microsoft\Edge\Application\msedge.exe') }
if ($env:LOCALAPPDATA) {
  $paths += (Join-Path $env:LOCALAPPDATA 'CocCoc\Browser\Application\browser.exe')
  $paths += (Join-Path $env:LOCALAPPDATA 'Programs\Opera\opera.exe')
}
if ($env:ProgramFiles) { $paths += (Join-Path $env:ProgramFiles 'BraveSoftware\Brave-Browser\Application\brave.exe') }

$item = Get-Item -Path $regPath -ErrorAction SilentlyContinue
$browserEntries = @()
if ($item) {
  foreach ($n in $item.GetValueNames()) {
    if ($n -match '(chrome|msedge|browser|opera|brave)\.exe$') { $browserEntries += $n }
  }
}

Write-Host ''
if ($hasDgpu) {
  $done = @()
  foreach ($p in ($paths | Select-Object -Unique)) {
    if (Test-Path -LiteralPath $p) {
      New-ItemProperty -Path $regPath -Name $p -Value 'GpuPreference=2;' -PropertyType String -Force | Out-Null
      $done += $p
    }
  }
  Write-Host "Da phat hien GPU roi: $($discrete -join ', ')"
  if ($done.Count -eq 0) {
    Write-Host 'Khong tim thay Chrome/Edge/CocCoc tren may nay.'
  } else {
    Write-Host 'Da dat GPU roi (High performance) cho:'
    foreach ($p in $done) { Write-Host "  $p" }
    Write-Host ''
    Write-Host 'Hay DONG HOAN TOAN Chrome/Edge (tat ca cua so, ca icon duoi khay he thong)'
    Write-Host 'roi mo lai. Sau do mo game 26.4 - dong GPU trong trang tai se bao GPU ra'
    Write-Host '(vi du NVIDIA GeForce / AMD Radeon), khong con la Intel HD/UHD.'
  }
} else {
  Write-Host 'Khong phat hien GPU roi tren may nay (chi co iGPU / phan mem).'
  Write-Host 'Se KHONG ep GPU roi: game se render bang iGPU mac dinh de tranh loi.'
  $removed = 0
  foreach ($n in $browserEntries) {
    Remove-ItemProperty -Path $regPath -Name $n -ErrorAction SilentlyContinue
    $removed++
  }
  if ($removed -gt 0) {
    Write-Host "Da go $removed thiet lap GPU roi cu cua trinh duyet."
    Write-Host 'Hay DONG HOAN TOAN trinh duyet roi mo lai de tro ve iGPU mac dinh.'
  } else {
    Write-Host 'Khong co thiet lap cu nao can go.'
  }
}
Write-Host ''
Write-Host 'Hoan tac: chay disable-dgpu.bat (hoac xoa cac gia tri trong khoa tren).'
Write-Host ''
