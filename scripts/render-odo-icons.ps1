$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$assets = Join-Path $PSScriptRoot '../apps/mobile/assets/images'

function Write-OdoIcon($name, $size, $background, $foreground, $scale, $eye) {
    $image = [Drawing.Bitmap]::new($size, $size)
    $graphics = [Drawing.Graphics]::FromImage($image)
    $graphics.SmoothingMode = [Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $graphics.Clear($background)
    $graphics.TranslateTransform($size / 2, $size / 2)
    $graphics.ScaleTransform($size * $scale / 24, $size * $scale / 24)
    $graphics.TranslateTransform(-12, -12)
    $shape = [Drawing.Drawing2D.GraphicsPath]::new()
    $shape.AddLine(1, 21, 6, 13)
    $shape.AddBezier(6, 13, 7, 3, 17, 1, 20, 8)
    $shape.AddLines([Drawing.Point[]]@([Drawing.Point]::new(20, 8), [Drawing.Point]::new(23, 10), [Drawing.Point]::new(20, 11)))
    $shape.AddBezier(20, 11, 19, 16.33, 15.33, 18.67, 9, 18)
    $shape.AddLine(9, 18, 3, 22)
    $shape.CloseFigure()
    $brush = [Drawing.SolidBrush]::new($foreground)
    $graphics.FillPath($brush, $shape)
    if ($eye) {
        $pen = [Drawing.Pen]::new($eye, 2)
        $graphics.DrawLine($pen, 15, 8, 17, 8)
        $pen.Dispose()
    }
    $image.Save((Join-Path $assets $name), [Drawing.Imaging.ImageFormat]::Png)
    $brush.Dispose()
    $shape.Dispose()
    $graphics.Dispose()
    $image.Dispose()
}

$gold = [Drawing.ColorTranslator]::FromHtml('#FFD128')
$ink = [Drawing.ColorTranslator]::FromHtml('#161714')
$clear = [Drawing.Color]::Transparent
$white = [Drawing.Color]::White
Write-OdoIcon 'icon.png' 1024 $gold $ink 0.57 $gold
Write-OdoIcon 'favicon.png' 64 $gold $ink 0.65 $gold
Write-OdoIcon 'android-icon-foreground.png' 1024 $clear $ink 0.46 $gold
Write-OdoIcon 'android-icon-monochrome.png' 1024 $clear $white 0.46 $null
