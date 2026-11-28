# Gabungkan screenshot probe menjadi satu lembar kontak: .\scripts\contact.ps1 ranch
param([string]$prefix)
Add-Type -AssemblyName System.Drawing
$files = Get-ChildItem "scripts/shots/probe/${prefix}_*.jpg" | Sort-Object Name
$crop = New-Object System.Drawing.Rectangle 156, 36, 1173, 490
$w = 586; $h = 245; $cols = 2
$rows = [Math]::Ceiling($files.Count / $cols)
$sheet = New-Object System.Drawing.Bitmap ($w * $cols), ($h * $rows)
$g = [System.Drawing.Graphics]::FromImage($sheet)
$font = New-Object System.Drawing.Font 'Arial', 11
for ($i = 0; $i -lt $files.Count; $i++) {
  $img = [System.Drawing.Image]::FromFile($files[$i].FullName)
  $dst = New-Object System.Drawing.Rectangle (($i % $cols) * $w), ([Math]::Floor($i / $cols) * $h), $w, $h
  $g.DrawImage($img, $dst, $crop, [System.Drawing.GraphicsUnit]::Pixel)
  $g.DrawString($files[$i].BaseName, $font, [System.Drawing.Brushes]::Yellow, $dst.X + 4, $dst.Y + 4)
  $img.Dispose()
}
$sheet.Save("scripts/shots/probe/sheet_$prefix.jpg", [System.Drawing.Imaging.ImageFormat]::Jpeg)
$g.Dispose(); $sheet.Dispose()
