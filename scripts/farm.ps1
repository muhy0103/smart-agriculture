param([switch]$Stop, [switch]$Status, [switch]$Rebuild, [switch]$Deploy, [switch]$NoBrowser)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
if (!(Test-Path vm.local.psd1)) { throw 'Copy vm.example.psd1 to vm.local.psd1 and configure your VM first.' }
$config = Import-PowerShellDataFile .\vm.local.psd1
New-Item -ItemType Directory -Force .run | Out-Null
$port = [int]$config.LocalPort
$url = "http://127.0.0.1:$port/"
$forward = "127.0.0.1:${port}:127.0.0.1:8080"
$vmrun = "${env:ProgramFiles(x86)}\VMware\VMware Workstation\vmrun.exe"

function Stop-FarmTunnel {
    if (!(Test-Path .run\tunnel.pid)) { return }
    $tunnelId = [int](Get-Content .run\tunnel.pid -Raw)
    $process = Get-CimInstance Win32_Process -Filter "ProcessId=$tunnelId"
    if ($process -and $process.Name -eq 'ssh.exe' -and $process.CommandLine.Contains($forward)) {
        Stop-Process -Id $tunnelId
        Wait-Process -Id $tunnelId -Timeout 5 -ErrorAction SilentlyContinue
    }
    Remove-Item -LiteralPath .run\tunnel.pid
}

function Build-Farm {
    if (!$env:JAVA_HOME -and !(Get-Command javac.exe -ErrorAction SilentlyContinue)) {
        $jdk = Get-ChildItem -Path "$HOME\.jdks\*\bin\javac.exe" -ErrorAction SilentlyContinue |
            Sort-Object LastWriteTime -Descending | Select-Object -First 1
        if ($jdk) { $env:JAVA_HOME = $jdk.Directory.Parent.FullName }
    }
    if ($env:JAVA_HOME) { $env:Path = "$env:JAVA_HOME\bin;$env:Path" }
    if (!(Get-Command javac.exe -ErrorAction SilentlyContinue)) { throw 'Install JDK 17+ and set JAVA_HOME.' }
    & npm.cmd --prefix frontend ci --no-audit --no-fund
    if ($LASTEXITCODE) { throw 'npm ci failed' }
    & npm.cmd --prefix frontend run build
    if ($LASTEXITCODE) { throw 'Frontend build failed' }
    & .\mvnw.cmd -B -ntp clean package
    if ($LASTEXITCODE) { throw 'Java build failed' }
}

if (!$Status) { Stop-FarmTunnel }
if ($config.Vmx) {
    if (!(Test-Path -LiteralPath $vmrun)) { throw 'VMware vmrun.exe not found. Start the VM manually and leave Vmx empty.' }
    $running = & $vmrun list
    if ($LASTEXITCODE) { throw 'Failed to query VMware.' }
    if ($running -notcontains $config.Vmx) {
        if ($Stop -or $Status) { Write-Host 'VM already stopped.'; return }
        Write-Host 'Starting VMware...'
        & $vmrun -T ws start $config.Vmx nogui
        if ($LASTEXITCODE) { throw 'VM startup failed.' }
    }
}
# Follow VMware DHCP changes, but still verify the original SSH host key.
function Get-FarmAddress {
    $leases = "$env:ProgramData\VMware\vmnetdhcp.leases"
    if ($config.Vmx -and (Test-Path -LiteralPath $leases)) {
        $vm = Get-Content -LiteralPath $config.Vmx -Raw
        if ($vm -match 'ethernet0.generatedAddress = "([0-9a-f:]+)"') {
            $mac = $Matches[1]
            $records = Get-Content -LiteralPath $leases -Raw
            $found = [regex]::Matches($records, "(?i)lease ([0-9.]+) \{[^}]*hardware ethernet $mac;")
            if ($found.Count) { return $found[$found.Count - 1].Groups[1].Value }
        }
    }
    return $config.Address
}
Write-Host 'Connecting to VM...'
for ($i=0; $i -lt 20; $i++) {
    $address = Get-FarmAddress
    $target = "$($config.User)@$address"
    $options = @('-i', $config.Identity, '-o', 'IdentitiesOnly=yes', '-o', 'BatchMode=yes',
        '-o', 'StrictHostKeyChecking=yes', '-o', 'ConnectTimeout=4')
    if ($address -ne $config.Address) { $options += @('-o', "HostKeyAlias=$($config.Address)") }
    & ssh.exe @options $target 'true'
    if (!$LASTEXITCODE) { break }
    Start-Sleep -Seconds 2
}
if ($LASTEXITCODE) { throw 'Check VM address, SSH login and host key. See README.md.' }

if ($Status) {
    & ssh.exe @options $target 'cd smart-agriculture && bash farm.sh status'
    if ($LASTEXITCODE) { throw 'VM status failed.' }
    return
}
if ($Stop) {
    & ssh.exe @options $target 'cd smart-agriculture && bash farm.sh stop'
    if ($LASTEXITCODE) { throw 'VM stop failed.' }
    return
}
& ssh.exe @options $target 'test -f smart-agriculture/user-service.jar && test -f smart-agriculture/farm.sh'
$first = $LASTEXITCODE -ne 0
if ($first -or $Rebuild -or $Deploy) {
    $jars = @('farm-service','monitor-service','alert-service','device-service','user-service','gateway') | ForEach-Object { "$_\target\$_.jar" }
    if ($Rebuild -or ($jars | Where-Object { !(Test-Path -LiteralPath $_) })) { Build-Farm }
    & ssh.exe @options $target 'mkdir -p smart-agriculture/incoming && (test -x smart-agriculture/runtime/bin/java || command -v java)'
    if ($LASTEXITCODE) { throw 'Install Java 17+ on the VM first. See README.md.' }
    Write-Host 'Uploading services...'
    & scp.exe @options @jars "${target}:smart-agriculture/incoming/"
    if ($LASTEXITCODE) { throw 'JAR upload failed.' }
    & scp.exe @options scripts/farm.sh "${target}:smart-agriculture/"
    if ($LASTEXITCODE) { throw 'Script upload failed.' }
    $action = 'deploy'
} else { $action = 'start' }
& ssh.exe @options $target "cd smart-agriculture && bash farm.sh $action"
if ($LASTEXITCODE) { throw 'Service startup failed. Check ~/smart-agriculture/logs/ on the VM.' }

if (!(Test-Path -LiteralPath 'admin-password.local.txt')) {
    & scp.exe @options "${target}:smart-agriculture/admin-password.txt" admin-password.local.txt
    if ($LASTEXITCODE) { throw 'Could not copy initial admin password.' }
}
$tunnelArgs = @('-n','-N','-L',$forward,'-o','ExitOnForwardFailure=yes','-o','ServerAliveInterval=15',
    '-o','ServerAliveCountMax=3') + ($options | ForEach-Object { '"' + $_ + '"' }) + @($target)
$tunnel = Start-Process -FilePath ssh.exe -ArgumentList $tunnelArgs -WindowStyle Hidden -PassThru -RedirectStandardError '.run\tunnel.log' -RedirectStandardOutput '.run\tunnel.out.log'
Set-Content -LiteralPath .run\tunnel.pid -Value $tunnel.Id -Encoding Ascii
for ($i=0; $i -lt 25; $i++) {
    Start-Sleep -Milliseconds 400
    if ($tunnel.HasExited) { throw 'SSH forwarding failed. Check .run\tunnel.log and LocalPort.' }
    try {
        $response = Invoke-WebRequest -UseBasicParsing -Uri "${url}ready" -TimeoutSec 2
        if ($response.Content -eq 'ready') {
            Write-Host "Pelican Farm  $url  ->  $target"
            if (!$NoBrowser) { Start-Process $url }
            return
        }
    } catch { continue }
}
Stop-FarmTunnel
throw 'Gateway not reachable through the SSH tunnel.'
