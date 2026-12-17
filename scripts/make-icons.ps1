# make-icons.ps1 - generate all app icons + favicon from the coded "d." mark
# (the logo in "uireference.html": Inter Black "d" + dot on an accent squircle,
# 22.5% radius, mark at 72% of the tile). Drawn with GDI+; uses Segoe UI Black
# as the closest rasterized stand-in for Inter Black (Inter is not installed
# on this machine).
# Outputs to public/:
#   icon-192.png / icon-512.png          rounded "any" PWA icons
#   icon-maskable-192/512.png            full-bleed maskable icons
#   apple-touch-icon.png                 180px full-bleed (iOS rounds it itself)
#   favicon.png                          48px
param([string]$OutDir = "public")

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$accent = [System.Drawing.Color]::FromArgb(255, 0xFF, 0x1E, 0x56)
$fg     = [System.Drawing.Color]::FromArgb(255, 0x11, 0x11, 0x11)
$accentBrush = New-Object System.Drawing.SolidBrush($accent)
$fgBrush     = New-Object System.Drawing.SolidBrush($fg)
$fmt = [System.Drawing.StringFormat]::GenericTypographic

function New-Icon([int]$size, [bool]$rounded, [string]$outPath) {
  $bmp = New-Object System.Drawing.Bitmap($size, $size)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit

  # accent squircle, 22.5% corner radius when rounded
  if ($rounded) {
    $r = $size * 0.225
    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    $d = 2 * $r
    $path.AddArc(0, 0, $d, $d, 180, 90)
    $path.AddArc($size - $d, 0, $d, $d, 270, 90)
    $path.AddArc($size - $d, $size - $d, $d, $d, 0, 90)
    $path.AddArc(0, $size - $d, $d, $d, 90, 90)
    $path.CloseFigure()
    $g.FillPath($accentBrush, $path)
    $path.Dispose()
  } else {
    $g.FillRectangle($accentBrush, 0, 0, $size, $size)
  }

  # the mark occupies 72% of the tile, centered — uireference.html coordinates
  # (viewBox 120: text baseline x=52 y=92 size 96, dot cx=92 cy=83 r=10.5,
  # offset 16.8 and scaled by 0.72)
  $s = $size / 120.0
  $em = 96 * 0.72 * $s
  $font = New-Object System.Drawing.Font('Segoe UI Black', $em, [System.Drawing.FontStyle]::Regular, [System.Drawing.GraphicsUnit]::Pixel)
  $textW = $g.MeasureString('d', $font, [System.Drawing.PointF]::Empty, $fmt).Width
  $ascent = $font.FontFamily.GetCellAscent($font.Style) * $em / $font.FontFamily.GetEmHeight($font.Style)
  $baselineX = (16.8 + 52 * 0.72) * $s
  $baselineY = (16.8 + 92 * 0.72) * $s
  $g.DrawString('d', $font, $fgBrush, ($baselineX - $textW / 2), ($baselineY - $ascent), $fmt)
  $font.Dispose()

  $dotR = 10.5 * 0.72 * $s
  $g.FillEllipse($fgBrush,
    ((16.8 + 92 * 0.72) * $s - $dotR), ((16.8 + 83 * 0.72) * $s - $dotR),
    2 * $dotR, 2 * $dotR)

  $g.Dispose()
  $bmp.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
  Write-Host "wrote $outPath ($size x $size)"
}

if (-not (Test-Path $OutDir)) { New-Item -ItemType Directory -Path $OutDir | Out-Null }

# PWA "any" icons: rounded corners
New-Icon 192 $true  (Join-Path $OutDir 'icon-192.png')
New-Icon 512 $true  (Join-Path $OutDir 'icon-512.png')
# Maskable + iOS: full-bleed, launcher/OS applies its own mask
# (mark is centered well inside the 80% safe zone)
New-Icon 192 $false (Join-Path $OutDir 'icon-maskable-192.png')
New-Icon 512 $false (Join-Path $OutDir 'icon-maskable-512.png')
New-Icon 180 $false (Join-Path $OutDir 'apple-touch-icon.png')
# Favicon
New-Icon 48  $false (Join-Path $OutDir 'favicon.png')
