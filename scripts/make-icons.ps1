# make-icons.ps1 - generate all app icons + logo assets from the final logo.
# Source: scripts/final-logo.png (1024x1024, the hand-drawn bin + DUMP mark).
# Outputs to public/:
#   icon-192.png / icon-512.png          rounded "any" PWA icons (full logo)
#   icon-maskable-192/512.png            full-bleed maskable icons
#   apple-touch-icon.png                 180px full-bleed (iOS rounds it itself)
#   favicon.png                          48px, full logo
#   logo.png                             512px full logo (all in-app uses)
param([string]$OutDir = "public")

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$srcPath = Join-Path $PSScriptRoot 'final-logo.png'
$src = [System.Drawing.Image]::FromFile($srcPath)
Write-Host "source: $($src.Width)x$($src.Height)"

function Convert-Icon([System.Drawing.Rectangle]$srcRect, [int]$size, [double]$roundFraction, [string]$outPath) {
  $bmp = New-Object System.Drawing.Bitmap($size, $size)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  if ($roundFraction -gt 0) {
    # rounded-rect clip, matching the old icon.svg rx=140/512 look
    $r = $size * $roundFraction
    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    $d = 2 * $r
    $path.AddArc(0, 0, $d, $d, 180, 90)
    $path.AddArc($size - $d, 0, $d, $d, 270, 90)
    $path.AddArc($size - $d, $size - $d, $d, $d, 0, 90)
    $path.AddArc(0, $size - $d, $d, $d, 90, 90)
    $path.CloseFigure()
    $g.SetClip($path)
  }
  $dest = New-Object System.Drawing.Rectangle(0, 0, $size, $size)
  $g.DrawImage($src, $dest, $srcRect, [System.Drawing.GraphicsUnit]::Pixel)
  $g.Dispose()
  $bmp.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
  Write-Host "wrote $outPath ($size x $size)"
}

$full = New-Object System.Drawing.Rectangle(0, 0, $src.Width, $src.Height)

# PWA "any" icons: rounded corners
Convert-Icon $full 192 0.2734 (Join-Path $OutDir 'icon-192.png')
Convert-Icon $full 512 0.2734 (Join-Path $OutDir 'icon-512.png')
# Maskable + iOS: full-bleed, launcher/OS applies its own mask
Convert-Icon $full 192 0 (Join-Path $OutDir 'icon-maskable-192.png')
Convert-Icon $full 512 0 (Join-Path $OutDir 'icon-maskable-512.png')
Convert-Icon $full 180 0 (Join-Path $OutDir 'apple-touch-icon.png')
# Badge + favicon (full logo, no crops anywhere)
Convert-Icon $full 48 0 (Join-Path $OutDir 'favicon.png')
# Full logo for every in-app use
Convert-Icon $full 512 0 (Join-Path $OutDir 'logo.png')

$src.Dispose()
