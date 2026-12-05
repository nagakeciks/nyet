param([string]$Studio = '.tooling/pwa-icon')
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$root = Split-Path -Parent $PSScriptRoot
$studioPath = (Resolve-Path -LiteralPath $Studio).Path
$icons = Join-Path $root 'public/icons'
[void][IO.Directory]::CreateDirectory($icons)
$normal = Join-Path $studioPath 'icon-master.png'
$maskable = Join-Path $studioPath 'maskable-master.png'
Copy-Item -LiteralPath $normal -Destination (Join-Path $icons 'icon-master.png')

function Resize-Icon($source, $size, $name) {
  $image = [Drawing.Image]::FromFile($source)
  $bitmap = [Drawing.Bitmap]::new($size, $size, [Drawing.Imaging.PixelFormat]::Format24bppRgb)
  $graphics = [Drawing.Graphics]::FromImage($bitmap)
  $attributes = [Drawing.Imaging.ImageAttributes]::new()
  try {
    $graphics.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $graphics.PixelOffsetMode = [Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $attributes.SetWrapMode([Drawing.Drawing2D.WrapMode]::TileFlipXY)
    $graphics.DrawImage($image, [Drawing.Rectangle]::new(0, 0, $size, $size), 0, 0, $image.Width, $image.Height,
      [Drawing.GraphicsUnit]::Pixel, $attributes)
    $bitmap.Save((Join-Path $icons $name), [Drawing.Imaging.ImageFormat]::Png)
  } finally { $attributes.Dispose(); $graphics.Dispose(); $bitmap.Dispose(); $image.Dispose() }
}

foreach ($size in @(192, 512)) {
  Resize-Icon $normal $size "icon-$size.png"
  Resize-Icon $maskable $size "icon-maskable-$size.png"
}
Resize-Icon $normal 180 'apple-touch-icon.png'
Resize-Icon $normal 16 'favicon-16.png'
Resize-Icon $normal 32 'favicon-32.png'

$stream = [IO.File]::Create((Join-Path $root 'public/favicon.ico'))
$writer = [IO.BinaryWriter]::new($stream)
try {
  $writer.Write([uint16]0); $writer.Write([uint16]1); $writer.Write([uint16]2)
  $offset = 38
  foreach ($size in @(16, 32)) {
    $bytes = [IO.File]::ReadAllBytes((Join-Path $icons "favicon-$size.png"))
    $writer.Write([byte]$size); $writer.Write([byte]$size); $writer.Write([byte]0); $writer.Write([byte]0)
    $writer.Write([uint16]1); $writer.Write([uint16]24)
    $writer.Write([int]$bytes.Length); $writer.Write([int]$offset)
    $offset += $bytes.Length
  }
  foreach ($size in @(16, 32)) { $writer.Write([IO.File]::ReadAllBytes((Join-Path $icons "favicon-$size.png"))) }
} finally { $writer.Dispose() }
