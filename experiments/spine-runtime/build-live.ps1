[CmdletBinding()]
param(
    [Parameter(Mandatory=$true)][string]$GameRoot,
    [Parameter(Mandatory=$true)][string]$DevelopmentRoot,
    [string]$OutputRoot,
    [switch]$WithProbe
)
$ErrorActionPreference='Stop'
$game=(Resolve-Path -LiteralPath $GameRoot).Path
$dev=(Resolve-Path -LiteralPath $DevelopmentRoot).Path
if(!$OutputRoot){$OutputRoot=Join-Path $dev 'tmp\spine600'}
$dest=[IO.Path]::GetFullPath($OutputRoot)
if($dest -eq $game -or $dest.StartsWith($game+'\',[StringComparison]::OrdinalIgnoreCase)){
    throw 'Build outside the game directory'
}
$managed=Join-Path $game 'Hollow Knight Silksong_Data\Managed'
$payload=Join-Path $dest 'payload'
$live=Join-Path $payload 'LapplandMotionLive.dll'
$rig=Join-Path $payload 'LapplandDefault.lsr'
$compiler="$env:windir\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
$refs=@(
    'mscorlib','System','System.Core','UnityEngine','UnityEngine.CoreModule',
    'UnityEngine.AnimationModule','UnityEngine.ImageConversionModule','UnityEngine.Physics2DModule',
    'Unity.InputSystem','UnityEngine.AssetBundleModule','TeamCherry.TK2D',
    'TeamCherry.SharedUtils','Assembly-CSharp','netstandard'
) | ForEach-Object {"/reference:$managed\$_.dll"}
$refs+="/reference:$game\BepInEx\core\BepInEx.dll"
$flags=@('/nologo','/noconfig','/nostdlib','/optimize+','/target:library','/utf8output')
$oldDev=$env:SILKSONG_MOTION_ROOT
$oldOut=$env:LAPPLAND_LIVE_OUTPUT
try{
    $env:SILKSONG_MOTION_ROOT=$dev
    $env:LAPPLAND_LIVE_OUTPUT=$dest
    Push-Location -LiteralPath $dev
    try{
        & node "$PSScriptRoot\export.cjs"
        if($LASTEXITCODE){throw 'Skeleton export failed'}
    }finally{Pop-Location}
}finally{
    $env:SILKSONG_MOTION_ROOT=$oldDev
    $env:LAPPLAND_LIVE_OUTPUT=$oldOut
}
$stats=Get-Content -LiteralPath "$dest\export.json" -Raw -Encoding UTF8|ConvertFrom-Json
if((Get-FileHash -LiteralPath $rig).Hash -ne $stats.sha256){throw 'Pose data mismatch'}
& $compiler $flags $refs "/out:$live" "/resource:$rig,LapplandDefault.lsr" "$PSScriptRoot\SkeletonBank.cs" "$PSScriptRoot\LapplandMotionLive.cs"
if($LASTEXITCODE){throw 'Live build failed'}
Get-FileHash -LiteralPath $live

if($WithProbe){
    # Test code, screenshots and the clip list stay outside the installable payload.
    $checks=Join-Path $dest 'checks'
    $shots=Join-Path $checks 'Shots'
    [void][IO.Directory]::CreateDirectory($shots)
    $list=@($shots)+@($stats.motions|ForEach-Object {$_[0]})
    [IO.File]::WriteAllLines("$checks\Live600.txt",[string[]]$list,[Text.UTF8Encoding]::new($false))
    $air=Join-Path $game 'BepInEx\plugins\LapplandAir\LapplandAir.dll'
    & $compiler $flags $refs "/out:$checks\LapplandLiveProbe.dll" "/reference:$live" "/reference:$air" "$PSScriptRoot\LiveProbe.cs"
    if($LASTEXITCODE){throw 'Test probe build failed'}
    Get-FileHash -LiteralPath "$checks\LapplandLiveProbe.dll"
}
