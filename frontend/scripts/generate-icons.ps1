# Original FuelScope pin + pump artwork, matching public/favicon.svg.
# Uses Windows' built-in drawing API; no downloaded fonts, assets or dependencies.
Add-Type -AssemblyName System.Drawing
$assetDirectory = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../public/assets'))
function Write-FuelScopeIcon([int]$size, [string]$name, [bool]$maskable, [bool]$favicon = $false) {
    $scale = 4
    $bitmap = New-Object Drawing.Bitmap ($size*$scale),($size*$scale)
    $g = [Drawing.Graphics]::FromImage($bitmap)
    $g.SmoothingMode = [Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.ScaleTransform(($size*$scale/64),($size*$scale/64))
    $navy = [Drawing.ColorTranslator]::FromHtml('#0d1b2e')
    $background = New-Object Drawing.SolidBrush $navy
    $white = [Drawing.Brushes]::White
    $shape = New-Object Drawing.Drawing2D.GraphicsPath
    if ($favicon) { $g.Clear([Drawing.Color]::Transparent) } elseif ($maskable) { $g.Clear($navy) } else {
        $g.Clear([Drawing.Color]::Transparent)
        $shape.AddArc(0,0,28,28,180,90); $shape.AddArc(36,0,28,28,270,90)
        $shape.AddArc(36,36,28,28,0,90); $shape.AddArc(0,36,28,28,90,90); $shape.CloseFigure()
        $g.FillPath($background,$shape); $shape.Reset()
    }
    $shape.AddBezier(32,7,20,7,11,16,11,28)
    $shape.AddBezier(11,28,11,41,32,57,32,57)
    $shape.AddBezier(32,57,32,57,53,41,53,28)
    $shape.AddBezier(53,28,53,16,44,7,32,7); $shape.CloseFigure()
    $topColor = if ($favicon) { '#3b9fff' } else { '#379bff' }
    $bottomColor = if ($favicon) { '#2356cb' } else { '#1c56cf' }
    $gradient = New-Object Drawing.Drawing2D.LinearGradientBrush ([Drawing.Point]::new(0,7)),([Drawing.Point]::new(0,57)),([Drawing.ColorTranslator]::FromHtml($topColor)),([Drawing.ColorTranslator]::FromHtml($bottomColor))
    $g.FillPath($gradient,$shape)
    $g.FillRectangle($white,24,17,13,22); $g.FillRectangle($white,22,39,18,3)
    $g.FillRectangle($background,27,20,7,6)
    $shape.Reset(); $shape.AddLine(38,20,43,25); $shape.AddLine(43,25,43,35)
    $shape.AddBezier(43,35,43,40,39,40,39,35); $shape.AddLine(39,35,39,31); $shape.AddLine(39,31,37,31)
    $pen = New-Object Drawing.Pen ([Drawing.Color]::White),2.5
    $pen.StartCap = $pen.EndCap = [Drawing.Drawing2D.LineCap]::Round
    $pen.LineJoin = [Drawing.Drawing2D.LineJoin]::Round; $g.DrawPath($pen,$shape)
    $output = New-Object Drawing.Bitmap $size,$size
    $resize = [Drawing.Graphics]::FromImage($output)
    if ($maskable) { $resize.Clear($navy) } # Keep resampled maskable/Apple edges fully opaque.
    $resize.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $resize.DrawImage($bitmap,0,0,$size,$size)
    $output.Save((Join-Path $assetDirectory $name),[Drawing.Imaging.ImageFormat]::Png)
    $resize.Dispose(); $output.Dispose(); $g.Dispose(); $bitmap.Dispose(); $pen.Dispose(); $shape.Dispose(); $gradient.Dispose(); $background.Dispose()
}
Write-FuelScopeIcon 192 'app-192.png' $false
Write-FuelScopeIcon 512 'app-512.png' $false
Write-FuelScopeIcon 512 'app-maskable-512.png' $true
Write-FuelScopeIcon 180 'apple-touch-icon.png' $true
Write-FuelScopeIcon 32 'favicon-32.png' $false $true
Write-FuelScopeIcon 16 'favicon-16.png' $false $true
