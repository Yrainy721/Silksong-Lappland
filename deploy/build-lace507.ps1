param([Parameter(Mandatory=$true)][string]$GameRoot)
$ErrorActionPreference='Stop'
$game=(Resolve-Path -LiteralPath $GameRoot).Path
$managed=Join-Path $game 'Hollow Knight Silksong_Data\Managed'
$root=Split-Path -Parent $PSScriptRoot
$out=Join-Path $root 'output\Lappland-0.5.7'
[void][IO.Directory]::CreateDirectory($out)
$refs=@('mscorlib','System','System.Core','Assembly-CSharp','UnityEngine','UnityEngine.CoreModule','UnityEngine.ImageConversionModule','TeamCherry.TK2D','TeamCherry.SharedUtils','netstandard','UnityEngine.Physics2DModule')|ForEach-Object {"/reference:$managed\$_.dll"}
$refs+="/reference:$game\BepInEx\core\BepInEx.dll"
& "$env:windir\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /noconfig /nostdlib /target:library /optimize+ "/out:$out\LapplandLace.dll" $refs "$root\runtime\LapplandLace057.cs"
if($LASTEXITCODE){throw 'Lace build failed'}
Get-FileHash -LiteralPath "$out\LapplandLace.dll"
