# Go bo thiet lap GPU roi cho trinh duyet (tro lai de Windows tu chon).
$ErrorActionPreference = 'SilentlyContinue'
$regPath = 'HKCU:\Software\Microsoft\DirectX\UserGpuPreferences'
if (Test-Path $regPath) {
  $item = Get-Item -Path $regPath
  foreach ($name in $item.GetValueNames()) {
    if ($name -match '(chrome|msedge|browser|opera|brave)\.exe$') {
      Remove-ItemProperty -Path $regPath -Name $name -ErrorAction SilentlyContinue
      Write-Host "Da go: $name"
    }
  }
}
Write-Host ''
Write-Host 'Da xong. Khoi dong lai trinh duyet de ap dung.'
Write-Host ''
