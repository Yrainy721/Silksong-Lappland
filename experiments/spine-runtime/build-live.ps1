[CmdletBinding()]
param(
    [Parameter(Mandatory=$true)][string]$GameRoot,
    [Parameter(Mandatory=$true)][string]$DevelopmentRoot,
    [string]$OutputRoot,
    [string]$Python,
    [switch]$WithProbe,
    [switch]$ReuseRig
)
$ErrorActionPreference='Stop'
$game=(Resolve-Path -LiteralPath $GameRoot).Path
$dev=(Resolve-Path -LiteralPath $DevelopmentRoot).Path
if(!$OutputRoot){$OutputRoot=Join-Path $dev 'tmp\spine611'}
$dest=[IO.Path]::GetFullPath($OutputRoot)
if($dest -eq $game -or $dest.StartsWith($game+'\',[StringComparison]::OrdinalIgnoreCase)){
    throw 'Build outside the game directory'
}
if(!$Python){$Python=Join-Path $dev '.venv\Scripts\python.exe'}
$managed=Join-Path $game 'Hollow Knight Silksong_Data\Managed'
$payload=Join-Path $dest 'payload'
$live=Join-Path $payload 'LapplandMotionLive.dll'
$rig=Join-Path $payload 'LapplandDefault.lsr'
$compiler="$env:windir\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
$refs=@(
    'mscorlib','System','System.Core','UnityEngine','UnityEngine.CoreModule',
    'UnityEngine.AnimationModule','UnityEngine.UI','UnityEngine.UIModule','UnityEngine.TextRenderingModule','UnityEngine.ImageConversionModule','UnityEngine.Physics2DModule',
    'Unity.InputSystem','UnityEngine.AssetBundleModule','TeamCherry.TK2D',
    'TeamCherry.SharedUtils','Assembly-CSharp','netstandard'
) | ForEach-Object {"/reference:$managed\$_.dll"}
$refs+="/reference:$game\BepInEx\core\BepInEx.dll"
$refs+="/reference:$game\BepInEx\core\0Harmony.dll"
$flags=@('/nologo','/noconfig','/nostdlib','/optimize+','/target:library','/utf8output')
$oldDev=$env:SILKSONG_MOTION_ROOT
$oldOut=$env:LAPPLAND_LIVE_OUTPUT
try{
    $env:SILKSONG_MOTION_ROOT=$dev
    $env:LAPPLAND_LIVE_OUTPUT=$dest
    Push-Location -LiteralPath $dev
    try{
        if(!$ReuseRig){
        & $Python -B "$PSScriptRoot\measure.py" $game $dest
        if($LASTEXITCODE){throw 'Attack measurement failed'}
        & node "$PSScriptRoot\export.cjs"
        if($LASTEXITCODE){throw 'Skeleton export failed'}
        }
    }finally{Pop-Location}
}finally{
    $env:SILKSONG_MOTION_ROOT=$oldDev
    $env:LAPPLAND_LIVE_OUTPUT=$oldOut
}
$stats=Get-Content -LiteralPath "$dest\export.json" -Raw -Encoding UTF8|ConvertFrom-Json
if((Get-FileHash -LiteralPath $rig).Hash -ne $stats.sha256){throw 'Pose data mismatch'}
& $compiler $flags $refs "/out:$live" "$PSScriptRoot\SkeletonBank.cs" "$PSScriptRoot\SpinCore.cs" "$PSScriptRoot\ReaperSword.cs" "$PSScriptRoot\AttackSelector.cs" "$PSScriptRoot\MotionDynamics.cs" "$PSScriptRoot\GuardGeometry.cs" "$PSScriptRoot\ArmFlow.cs" "$PSScriptRoot\AttackDynamics.cs" "$PSScriptRoot\CrestDynamics.cs" "$PSScriptRoot\GroundTransfer.cs" "$PSScriptRoot\EntryStride.cs" "$PSScriptRoot\LandingTail.cs" "$PSScriptRoot\ArmedRest.cs" "$PSScriptRoot\ScenePages.cs" "$PSScriptRoot\RoomTransition.cs" "$PSScriptRoot\MotionBadge.cs" "$PSScriptRoot\LapplandMotionLive.cs"
if($LASTEXITCODE){throw 'Live build failed'}
Get-FileHash -LiteralPath $live

if($WithProbe){
    # Test code, screenshots and the clip list stay outside the installable payload.
    $checks=Join-Path $dest 'checks'
    $shots=Join-Path $checks 'Shots'
    [void][IO.Directory]::CreateDirectory($shots)
    $list=@($shots)+@($stats.motions|ForEach-Object {$_[0]})
    [IO.File]::WriteAllLines("$checks\Live600.txt",[string[]]$list,[Text.UTF8Encoding]::new($false))
    $single=Get-Content -LiteralPath "$dest\single.json" -Raw -Encoding UTF8|ConvertFrom-Json
    $extraClips=@($single.extended | ForEach-Object { $_ -join [char]9 })
    [IO.File]::WriteAllLines("$checks\extended.tsv",[string[]]$extraClips,[Text.UTF8Encoding]::new($false))
    & node "$PSScriptRoot\fixture.cjs" $dest
    if($LASTEXITCODE){throw 'Test vectors failed'}
    & $compiler $flags $refs "/out:$checks\LapplandLiveProbe.dll" "/reference:$live" "$PSScriptRoot\LiveProbe.cs" "$PSScriptRoot\AttackProbe.cs" "$PSScriptRoot\ImpactProbe.cs" "$PSScriptRoot\CrestImpactProbe.cs" "$PSScriptRoot\FlowProbe.cs" "$PSScriptRoot\HarpoonProbe.cs" "$PSScriptRoot\CrestProbe.cs" "$PSScriptRoot\WeaponProbe.cs" "$PSScriptRoot\ReaperProbe.cs" "$PSScriptRoot\PackProbe.cs" "$PSScriptRoot\PackAir.cs" "$PSScriptRoot\DynamicsProbe.cs" "$PSScriptRoot\PageProbe.cs" "$PSScriptRoot\GroundProbe.cs" "$PSScriptRoot\StrideProbe.cs" "$PSScriptRoot\LandingProbe.cs" "$PSScriptRoot\GateProbe.cs" "$PSScriptRoot\BadgeProbe.cs"
    if($LASTEXITCODE){throw 'Test probe build failed'}
    Get-FileHash -LiteralPath "$checks\LapplandLiveProbe.dll"
}
