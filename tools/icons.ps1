# Draws the app icons: a rider's bike dropping down a sunset slope.
Add-Type -AssemblyName System.Drawing
$out = Join-Path $PSScriptRoot '..\game\icons'
New-Item -ItemType Directory -Force $out | Out-Null
function New-Icon([int]$size, [double]$scale, [string]$name) {
  $bmp = New-Object System.Drawing.Bitmap $size, $size
  $g = [System.Drawing.Graphics]::FromImage($bmp); $g.SmoothingMode = 'AntiAlias'
  $c = { param($h) [System.Drawing.ColorTranslator]::FromHtml($h) }
  $g.Clear((& $c '#ff5a36'))
  $u = $size / 100.0
  $g.ScaleTransform($u, $u)
  $sun = New-Object System.Drawing.SolidBrush (& $c '#ffe14a'); $g.FillEllipse($sun, 52, 8, 40, 40)
  $far = New-Object System.Drawing.SolidBrush (& $c '#b03a4a')
  $g.FillPolygon($far, [System.Drawing.PointF[]]@((New-Object Drawing.PointF -1, 52), (New-Object Drawing.PointF 26, 26), (New-Object Drawing.PointF 48, 50), (New-Object Drawing.PointF 70, 38), (New-Object Drawing.PointF 101, 66), (New-Object Drawing.PointF 101, 101), (New-Object Drawing.PointF -1, 101)))
  $near = New-Object System.Drawing.SolidBrush (& $c '#24182b')
  $g.FillPolygon($near, [System.Drawing.PointF[]]@((New-Object Drawing.PointF -1, 50), (New-Object Drawing.PointF 101, 92), (New-Object Drawing.PointF 101, 101), (New-Object Drawing.PointF -1, 101)))
  # bike, drawn level around the origin then tilted to match the slope
  $g.TranslateTransform(50, 52); $g.ScaleTransform($scale, $scale); $g.RotateTransform(22.4)
  $ink = & $c '#fff6e6'; $dark = & $c '#24182b'
  $tyre = New-Object System.Drawing.Pen $dark, 6; $rim = New-Object System.Drawing.Pen $ink, 2.2
  foreach ($x in -19, 19) { $g.FillEllipse($far, $x - 12, -4, 24, 24); $g.DrawEllipse($tyre, $x - 12, -4, 24, 24); $g.DrawEllipse($rim, $x - 8.5, -0.5, 17, 17) }
  $f = New-Object System.Drawing.Pen $ink, 4.6; $f.StartCap = 'Round'; $f.EndCap = 'Round'; $f.LineJoin = 'Round'
  $P = { param($a, $b) New-Object Drawing.PointF $a, $b }
  $g.DrawLines($f, [System.Drawing.PointF[]]@((& $P -19 8), (& $P -2 9), (& $P 11 -9), (& $P -7 -7), (& $P -19 8)))
  $g.DrawLine($f, (& $P -2 9), (& $P -9 -13)); $g.DrawLine($f, (& $P 19 8), (& $P 9.5 -17))
  $s = New-Object System.Drawing.Pen $dark, 5; $s.StartCap = 'Round'; $s.EndCap = 'Round'
  $g.DrawLine($s, (& $P -15 -14), (& $P -4 -14)); $g.DrawLine($s, (& $P 9 -18), (& $P 16 -20))
  $g.Dispose(); $bmp.Save((Join-Path $out $name), [System.Drawing.Imaging.ImageFormat]::Png); $bmp.Dispose()
}
New-Icon 192 1.22 'icon-192.png'
New-Icon 512 1.22 'icon-512.png'
New-Icon 180 1.15 'apple-180.png'
New-Icon 512 0.98 'maskable-512.png'
