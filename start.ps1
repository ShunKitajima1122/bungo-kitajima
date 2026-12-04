#Requires -Version 7.0

$node = Get-Command node -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $node) {
    Write-Error 'Node.js 22 以上をインストールし、PATH に追加してください。'
    exit 1
}

$serverPath = Join-Path $PSScriptRoot 'server.js'
$envPath = Join-Path $PSScriptRoot '.env'
$nodeArguments = @()
if (Test-Path -LiteralPath $envPath -PathType Leaf) {
    $nodeArguments += "--env-file=$envPath"
}
$nodeArguments += $serverPath

& $node.Source @nodeArguments
exit $LASTEXITCODE
