param([string]$Cwebp='cwebp')
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$project = Split-Path -Parent $PSScriptRoot
$public = Join-Path $project 'public'
$icons = Join-Path $public 'icons'
$source = [Drawing.Bitmap]::FromFile((Join-Path $public 'PWA.png'))
if ($source.Width -ne 1254 -or $source.Height -ne 1254) { throw 'Recheck the approved PWA portrait crop before generating icons.' }

function Write-Icon([int]$Size, [string]$Name, [string]$Mode) {
  $bitmap = [Drawing.Bitmap]::new($Size,$Size,[Drawing.Imaging.PixelFormat]::Format24bppRgb)
  $drawing = [Drawing.Graphics]::FromImage($bitmap)
  $attributes = [Drawing.Imaging.ImageAttributes]::new()
  try {
    $drawing.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $drawing.PixelOffsetMode = [Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $attributes.SetWrapMode([Drawing.Drawing2D.WrapMode]::TileFlipXY)
    $whole = [Drawing.Rectangle]::new(0,0,$Size,$Size)
    if ($Mode -eq 'full') {
      $drawing.DrawImage($source,$whole,0,0,1254,1254,[Drawing.GraphicsUnit]::Pixel,$attributes)
    } elseif ($Mode -eq 'small') {
      $drawing.DrawImage($source,$whole,386,53,452,452,[Drawing.GraphicsUnit]::Pixel,$attributes)
    } else {
      $background = [Drawing.Drawing2D.LinearGradientBrush]::new($whole,
        [Drawing.Color]::FromArgb(28,162,208),[Drawing.Color]::FromArgb(59,112,72),90.0)
      try { $drawing.FillRectangle($background,$whole) } finally { $background.Dispose() }
      $side = [int][Math]::Round($Size*.99)
      $offset = [int](($Size-$side)/2)
      $portrait = [Drawing.Rectangle]::new($offset,$offset,$side,$side)
      for ($ring=0; $ring -lt 17; $ring++) {
        $inset = [int]($Size*(.024+$ring*.0065))
        $path = [Drawing.Drawing2D.GraphicsPath]::new()
        try {
          $path.AddEllipse($inset,$inset,$Size-2*$inset,$Size-2*$inset)
          $drawing.SetClip($path)
          $matrix = [Drawing.Imaging.ColorMatrix]::new()
          $matrix.Matrix33 = [single]($(if($ring -eq 16){1}else{.23}))
          $attributes.SetColorMatrix($matrix)
          $drawing.DrawImage($source,$portrait,259,16,680,680,[Drawing.GraphicsUnit]::Pixel,$attributes)
        } finally { $drawing.ResetClip(); $path.Dispose() }
      }
    }
    $bitmap.Save((Join-Path $icons $Name),[Drawing.Imaging.ImageFormat]::Png)
  } finally { $attributes.Dispose(); $drawing.Dispose(); $bitmap.Dispose() }
}

try {
  foreach ($size in @(192,512)) {
    Write-Icon $size "icon-$size.png" 'full'
    Write-Icon $size "icon-maskable-$size.png" 'mask'
  }
  Write-Icon 180 'apple-touch-icon.png' 'mask'
  foreach ($size in @(16,32)) { Write-Icon $size "favicon-$size.png" 'small' }
} finally { $source.Dispose() }

$writer=[IO.BinaryWriter]::new([IO.File]::Create((Join-Path $public 'favicon.ico')))
try {
  $writer.Write([uint16]0); $writer.Write([uint16]1); $writer.Write([uint16]2)
  $offset=38
  $images=@(foreach($size in @(16,32)) {
    $data=[IO.File]::ReadAllBytes((Join-Path $icons "favicon-$size.png"))
    $writer.Write([byte]$size); $writer.Write([byte]$size); $writer.Write([byte]0); $writer.Write([byte]0)
    $writer.Write([uint16]1); $writer.Write([uint16]24)
    $writer.Write([int]$data.Length); $writer.Write([int]$offset); $offset+=$data.Length
    ,$data
  })
  foreach($data in $images){ $writer.Write([byte[]]$data) }
} finally { $writer.Dispose() }

$output=Join-Path $public 'assets/brand'
[void][IO.Directory]::CreateDirectory($output)
& $Cwebp -quiet -m 6 -q 89 -sharp_yuv (Join-Path $public 'Menu.png') -o (Join-Path $output 'menu.webp')
if ($LASTEXITCODE -ne 0) { throw 'Menu artwork encoding failed.' }
