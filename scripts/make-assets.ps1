#requires -Version 5.1
# Generates the app icon and splash screens from code so the repository does
# not depend on binary design files. Run with: pwsh ./scripts/make-assets.ps1
# Requires Windows (System.Drawing).
param(
  [string]$Root = (Split-Path -Parent $PSScriptRoot)
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$ink = [System.Drawing.Color]::FromArgb(255, 7, 7, 13)
$gold = [System.Drawing.Color]::FromArgb(255, 241, 199, 94)

function New-Canvas([int]$width, [int]$height) {
  return New-Object System.Drawing.Bitmap($width, $height, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
}

function New-RoundedPath([single]$x, [single]$y, [single]$w, [single]$h, [single]$r) {
  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $d = [single]($r * 2)
  $path.AddArc([single]$x, [single]$y, $d, $d, [single]180, [single]90)
  $path.AddArc([single]($x + $w - $d), [single]$y, $d, $d, [single]270, [single]90)
  $path.AddArc([single]($x + $w - $d), [single]($y + $h - $d), $d, $d, [single]0, [single]90)
  $path.AddArc([single]$x, [single]($y + $h - $d), $d, $d, [single]90, [single]90)
  $path.CloseFigure()
  return $path
}

function Draw-Stars($g, [int]$size, [int]$count) {
  $rand = New-Object System.Random(20261207)
  for ($i = 0; $i -lt $count; $i++) {
    $x = [single]($rand.NextDouble() * $size)
    $y = [single]($rand.NextDouble() * $size)
    $radius = [single](0.6 + $rand.NextDouble() * 1.9) * ($size / 1024.0)
    $alpha = 28 + $rand.Next(0, 120)
    $brush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb($alpha, 255, 250, 235))
    $g.FillEllipse($brush, $x - $radius, $y - $radius, $radius * 2, $radius * 2)
    $brush.Dispose()
  }
}

function Draw-Background($g, [int]$size) {
  $rect = New-Object System.Drawing.Rectangle(0, 0, $size, $size)
  $g.FillRectangle((New-Object System.Drawing.SolidBrush($ink)), $rect)

  $glow = New-Object System.Drawing.Drawing2D.GraphicsPath
  $glow.AddEllipse([single](-0.25 * $size), [single](-0.45 * $size), [single](1.5 * $size), [single](1.5 * $size))
  $brush = New-Object System.Drawing.Drawing2D.PathGradientBrush($glow)
  $brush.CenterColor = [System.Drawing.Color]::FromArgb(255, 47, 40, 92)
  $brush.SurroundColors = @($ink)
  $g.FillPath($brush, $glow)
  $brush.Dispose()
  $glow.Dispose()

  Draw-Stars $g $size 110
}

function Draw-Emblem($g, [single]$centerX, [single]$centerY, [single]$cardHeight, [single]$rotation, [bool]$shadow) {
  $cardWidth = [single]($cardHeight * 0.697)
  $radius = [single]($cardWidth * 0.075)

  $state = $g.Save()
  $g.TranslateTransform($centerX, $centerY)
  $g.RotateTransform($rotation)

  $left = [single](-$cardWidth / 2)
  $top = [single](-$cardHeight / 2)
  $cardRect = New-Object System.Drawing.RectangleF($left, $top, $cardWidth, $cardHeight)

  $cardPath = New-RoundedPath $left $top $cardWidth $cardHeight $radius
  if ($shadow) {
    for ($i = 4; $i -ge 1; $i--) {
      $shadowPath = New-RoundedPath ([single]($left + 4 * $i)) ([single]($top + 6 * $i)) $cardWidth $cardHeight $radius
      $g.FillPath((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(16, 0, 0, 0))), $shadowPath)
      $shadowPath.Dispose()
    }
  }

  $goldBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush($cardRect, [System.Drawing.Color]::FromArgb(255, 255, 239, 176), [System.Drawing.Color]::FromArgb(255, 176, 122, 38), [single]90)
  $g.FillPath($goldBrush, $cardPath)
  $goldBrush.Dispose()

  $inset = [single]($cardWidth * 0.035)
  $innerRect = New-Object System.Drawing.RectangleF(($left + $inset), ($top + $inset), ($cardWidth - 2 * $inset), ($cardHeight - 2 * $inset))
  $innerPath = New-RoundedPath $innerRect.X $innerRect.Y $innerRect.Width $innerRect.Height ([single]($radius * 0.75))
  $innerBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush($innerRect, [System.Drawing.Color]::FromArgb(255, 26, 22, 56), [System.Drawing.Color]::FromArgb(255, 10, 9, 24), [single]90)
  $g.FillPath($innerBrush, $innerPath)
  $innerBrush.Dispose()

  $linePen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(90, 241, 199, 94), [single]($cardWidth * 0.007))
  $g.DrawPath($linePen, (New-RoundedPath ([single]($innerRect.X + 10 * $cardWidth / 471)) ([single]($innerRect.Y + 10 * $cardWidth / 471)) ([single]($innerRect.Width - 20 * $cardWidth / 471)) ([single]($innerRect.Height - 20 * $cardWidth / 471)) ([single]($radius * 0.6))))
  $linePen.Dispose()

  $fontSize = [single]($cardHeight * 0.68)
  $font = New-Object System.Drawing.Font('Georgia', $fontSize, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
  $format = New-Object System.Drawing.StringFormat
  $format.Alignment = [System.Drawing.StringAlignment]::Center
  $format.LineAlignment = [System.Drawing.StringAlignment]::Center
  $textBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush($innerRect, [System.Drawing.Color]::FromArgb(255, 255, 246, 205), [System.Drawing.Color]::FromArgb(255, 214, 156, 52), [single]90)
  $g.DrawString('1', $font, $textBrush, $innerRect, $format)
  $textBrush.Dispose()
  $format.Dispose()
  $font.Dispose()

  $innerPath.Dispose()
  $cardPath.Dispose()
  $g.Restore($state)
}

function Save-Png($bitmap, [string]$path) {
  $dir = Split-Path -Parent $path
  if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
  $bitmap.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
}

function New-IconBitmap([int]$size, [ValidateSet('square', 'round', 'foreground')][string]$mode) {
  $bmp = New-Canvas $size $size
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit

  if ($mode -eq 'foreground') {
    Draw-Emblem $g ([single]($size / 2)) ([single]($size / 2)) ([single]($size * 0.56)) ([single]-7) $true
  } else {
    Draw-Background $g $size
    Draw-Emblem $g ([single]($size / 2)) ([single]($size * 0.52)) ([single]($size * 0.66)) ([single]-7) $true
    if ($mode -eq 'round') {
      $round = New-Canvas $size $size
      $rg = [System.Drawing.Graphics]::FromImage($round)
      $rg.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
      $clip = New-Object System.Drawing.Drawing2D.GraphicsPath
      $clip.AddEllipse(0, 0, $size, $size)
      $rg.SetClip($clip)
      $rg.DrawImage($bmp, 0, 0, $size, $size)
      $clip.Dispose()
      $rg.Dispose()
      $g.Dispose()
      $bmp.Dispose()
      return $round
    }
  }
  $g.Dispose()
  return $bmp
}

function Scale-Bitmap($source, [int]$size) {
  $bmp = New-Canvas $size $size
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
  $g.DrawImage($source, 0, 0, $size, $size)
  $g.Dispose()
  return $bmp
}

function New-SplashBitmap([int]$width, [int]$height) {
  $bmp = New-Canvas $width $height
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit

  $rect = New-Object System.Drawing.Rectangle(0, 0, $width, $height)
  $g.FillRectangle((New-Object System.Drawing.SolidBrush($ink)), $rect)

  $glow = New-Object System.Drawing.Drawing2D.GraphicsPath
  $glow.AddEllipse([single]($width * 0.5 - $height * 0.62), [single]($height * 0.5 - $height * 0.62), [single]($height * 1.24), [single]($height * 1.24))
  $brush = New-Object System.Drawing.Drawing2D.PathGradientBrush($glow)
  $brush.CenterColor = [System.Drawing.Color]::FromArgb(150, 47, 40, 92)
  $brush.SurroundColors = @([System.Drawing.Color]::FromArgb(0, 7, 7, 13))
  $g.FillPath($brush, $glow)
  $brush.Dispose()
  $glow.Dispose()

  $rand = New-Object System.Random(42)
  for ($i = 0; $i -lt 160; $i++) {
    $x = [single]($rand.NextDouble() * $width)
    $y = [single]($rand.NextDouble() * $height)
    $radius = [single](0.8 + $rand.NextDouble() * 2.4)
    $alpha = 20 + $rand.Next(0, 90)
    $g.FillEllipse((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb($alpha, 255, 250, 235))), $x - $radius, $y - $radius, $radius * 2, $radius * 2)
  }

  $cardHeight = [single]([Math]::Min($width, $height) * 0.26)
  Draw-Emblem $g ([single]($width / 2)) ([single]($height / 2)) $cardHeight ([single]-7) $true

  $g.Dispose()
  return $bmp
}

# --- source art -------------------------------------------------------------
$iconSource = New-IconBitmap 1024 'square'
Save-Png $iconSource (Join-Path $Root 'assets/icon-only.png')
$roundSource = New-IconBitmap 1024 'round'
$foregroundSource = New-IconBitmap 1024 'foreground'
$splashSource = New-SplashBitmap 2732 2732
Save-Png $splashSource (Join-Path $Root 'assets/splash.png')

# --- Android launcher icons ------------------------------------------------
$densities = @{
  'mdpi'    = 48
  'hdpi'    = 72
  'xhdpi'   = 96
  'xxhdpi'  = 144
  'xxxhdpi' = 192
}
$foregroundSizes = @{
  'mdpi'    = 108
  'hdpi'    = 162
  'xhdpi'   = 216
  'xxhdpi'  = 324
  'xxxhdpi' = 432
}
foreach ($density in $densities.Keys) {
  $size = $densities[$density]
  $dir = Join-Path $Root "android/app/src/main/res/mipmap-$density"
  $bmp = Scale-Bitmap $iconSource $size; Save-Png $bmp (Join-Path $dir 'ic_launcher.png'); $bmp.Dispose()
  $bmp = Scale-Bitmap $roundSource $size; Save-Png $bmp (Join-Path $dir 'ic_launcher_round.png'); $bmp.Dispose()
  $bmp = Scale-Bitmap $foregroundSource $foregroundSizes[$density]; Save-Png $bmp (Join-Path $dir 'ic_launcher_foreground.png'); $bmp.Dispose()
}

# --- Android splash screens ----------------------------------------------
$splashSizes = @(
  @{ Path = 'drawable'; W = 480; H = 320 },
  @{ Path = 'drawable-land-mdpi'; W = 480; H = 320 },
  @{ Path = 'drawable-land-hdpi'; W = 800; H = 480 },
  @{ Path = 'drawable-land-xhdpi'; W = 1280; H = 720 },
  @{ Path = 'drawable-land-xxhdpi'; W = 1600; H = 960 },
  @{ Path = 'drawable-land-xxxhdpi'; W = 1920; H = 1280 },
  @{ Path = 'drawable-port-mdpi'; W = 320; H = 480 },
  @{ Path = 'drawable-port-hdpi'; W = 480; H = 800 },
  @{ Path = 'drawable-port-xhdpi'; W = 720; H = 1280 },
  @{ Path = 'drawable-port-xxhdpi'; W = 960; H = 1600 },
  @{ Path = 'drawable-port-xxxhdpi'; W = 1280; H = 1920 }
)
foreach ($splash in $splashSizes) {
  $bmp = New-SplashBitmap $splash.W $splash.H
  Save-Png $bmp (Join-Path $Root "android/app/src/main/res/$($splash.Path)/splash.png")
  $bmp.Dispose()
}

# --- iOS icon and splash --------------------------------------------------
Save-Png (Scale-Bitmap $iconSource 1024) (Join-Path $Root 'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png')
foreach ($name in 'splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png') {
  Save-Png $splashSource (Join-Path $Root "ios/App/App/Assets.xcassets/Splash.imageset/$name")
}

$iconSource.Dispose()
$roundSource.Dispose()
$foregroundSource.Dispose()
$splashSource.Dispose()
Write-Host 'Generated app icons and splash screens.'
