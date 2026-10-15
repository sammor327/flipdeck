# Create a Winning Point episode folder the way EP68 was set up by hand.
#
#   pwsh -File scripts/wp/new-episode-folder.ps1 -Date 2026-10-27 -Episode 69
#
# Makes <ShowRoot>\<yyyy>\<yyyy-mm-dd>_WP-EP<N>\ with:
#   FINALS\  SHORTS\  THUMBNAIL\  VODS\TALENT VODS\  VODS\VMIX VODS\
#   PROJECT FILES\  <template contents, project renamed to WPEP<N>.prproj/.prin>
#
# The template's copies of the previous episode's raw VODs (the COMBINED program
# and the tease) are not copied, as EP68 has them: raw VODs go in VODS\ by hand.
# Refuses to touch a folder that already exists.
[CmdletBinding()]
param(
  [Parameter(Mandatory)][string]$Date,
  [Parameter(Mandatory)][int]$Episode,
  [string]$ShowRoot = 'G:\Shared drives\TES-CONTENT\Recurring Content\Main Shows\The Winning Point Podcast',
  [string]$Template = (Join-Path 'G:\Shared drives\TES-CONTENT\Recurring Content\Main Shows\The Winning Point Podcast' 'Resources\Project Template\WinningPoint-EP67')
)
$ErrorActionPreference = 'Stop'

if ($Date -notmatch '^\d{4}-\d{2}-\d{2}$') { throw "Date must be yyyy-mm-dd, got '$Date'" }
$year = $Date.Substring(0, 4)
$dst = Join-Path $ShowRoot (Join-Path $year ('{0}_WP-EP{1}' -f $Date, $Episode))
if (Test-Path -LiteralPath $dst) { throw "Already exists, not touching it: $dst" }
if (-not (Test-Path -LiteralPath $Template)) { throw "Template not found: $Template" }

New-Item -ItemType Directory -Path $dst | Out-Null
foreach ($d in 'FINALS', 'PROJECT FILES', 'SHORTS', 'THUMBNAIL', 'VODS', 'VODS\TALENT VODS', 'VODS\VMIX VODS') {
  New-Item -ItemType Directory -Path (Join-Path $dst $d) | Out-Null
}

$pf = Join-Path $dst 'PROJECT FILES'
& robocopy $Template $pf /E /R:3 /W:5 /NP /NFL /NDL /XF 'MultiCorder6 - Output 1*COMBINED.mp4' 'TWP EP * Intro.mkv' | Out-Null
$rc = $LASTEXITCODE
if ($rc -ge 8) { throw "robocopy failed (exit $rc) copying the template into $pf" }

Get-ChildItem -LiteralPath $pf -File -Filter '*.pr*' | ForEach-Object {
  $new = 'WPEP{0}{1}' -f $Episode, $_.Extension
  Rename-Item -LiteralPath $_.FullName -NewName $new
  Write-Output ('renamed ' + $_.Name + ' -> ' + $new)
}
Write-Output ('created ' + $dst)
