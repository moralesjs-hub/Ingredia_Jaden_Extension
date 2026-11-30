$ErrorActionPreference = "Stop"

$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$MobileDir = Join-Path $RootDir "mobile"
$EnvFile = Join-Path $MobileDir ".env"

# Detect local IPv4 address for Expo Go on mobile
$LocalIp = (Get-NetIPAddress -AddressFamily IPv4 |
    Where-Object { $_.IPAddress -notlike "127.*" -and $_.IPAddress -notlike "169.254.*" -and $_.PrefixOrigin -ne "WellKnown" } |
    Select-Object -First 1 -ExpandProperty IPAddress)

if (-not $LocalIp) {
    $LocalIp = "localhost"
}

$ApiLine = "EXPO_PUBLIC_API_URL=http://${LocalIp}:8000"
if (Test-Path $EnvFile) {
    $Lines = Get-Content $EnvFile | Where-Object { $_ -notmatch '^EXPO_PUBLIC_API_(BASE_)?URL=' }
    @($ApiLine) + $Lines | Set-Content -Path $EnvFile -Encoding UTF8
} else {
    $ApiLine | Set-Content -Path $EnvFile -Encoding UTF8
}
Write-Host "Updated mobile\.env -> $ApiLine" -ForegroundColor Green

# Ensure GEMINI_API_KEY is set
if (-not $env:GEMINI_API_KEY) {
    $env:GEMINI_API_KEY = Read-Host "Enter your GEMINI_API_KEY"
}

# Read Supabase values from mobile\.env for the backend
$SupabaseUrl = (Get-Content $EnvFile | Where-Object { $_ -match '^EXPO_PUBLIC_SUPABASE_URL=' } | Select-Object -First 1) -replace '^EXPO_PUBLIC_SUPABASE_URL=', ''
$SupabaseKey = (Get-Content $EnvFile | Where-Object { $_ -match '^EXPO_PUBLIC_SUPABASE_KEY=' } | Select-Object -First 1) -replace '^EXPO_PUBLIC_SUPABASE_KEY=', ''

# Start FastAPI backend in a new PowerShell window
$BackendCmd = "Set-Location '$RootDir'; `$env:GEMINI_API_KEY='$($env:GEMINI_API_KEY)'; `$env:SUPABASE_URL='$SupabaseUrl'; `$env:SUPABASE_PUBLISHABLE_KEY='$SupabaseKey'; uvicorn api.main:app --host 0.0.0.0 --port 8000"
Start-Process powershell -ArgumentList "-NoExit", "-Command", $BackendCmd

# Start Expo in the current window
Set-Location $MobileDir
npx expo start -c
