param([Parameter(Mandatory=$true)][string]$GameRoot)
$ErrorActionPreference='Stop'
$game=(Resolve-Path -LiteralPath $GameRoot).Path
$managed=Join-Path $game 'Hollow Knight Silksong_Data\Managed'
$root=Split-Path -Parent $PSScriptRoot
$out=Join-Path $root 'output\Lappland-Title-0.5.5\LapplandTitle'
[void][IO.Directory]::CreateDirectory($out)
$refs=@('mscorlib','System','System.Core','Assembly-CSharp','UnityEngine','UnityEngine.CoreModule','UnityEngine.ImageConversionModule','UnityEngine.UI','UnityEngine.UIModule','TeamCherry.TK2D','TeamCherry.SharedUtils','netstandard','UnityEngine.Physics2DModule')|ForEach-Object {"/reference:$managed\$_.dll"}
$refs+="/reference:$game\BepInEx\core\BepInEx.dll"
& "$env:windir\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /noconfig /nostdlib /target:library /optimize+ "/out:$out\LapplandTitle.dll" $refs "$root\runtime\LapplandTitle055.cs"
if($LASTEXITCODE){throw 'Title build failed'}
Get-FileHash -LiteralPath "$out\LapplandTitle.dll"
