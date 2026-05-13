# Hermes Agent Desktop - Electron / Build Verification Script
# Priority: P3

param(
    [ValidateSet("Dev", "Build", "Full")]
    [string]$TestMode = "Full",
    [switch]$SkipTests
)

# Config
$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path -Parent $PSScriptRoot
$BackendPath = Join-Path $ProjectRoot "backend"
$SrcPath = Join-Path $ProjectRoot "src"
$OutPath = Join-Path $ProjectRoot "out"
$DistPath = Join-Path $ProjectRoot "dist"

# Color output helpers
function Write-TestHeader($text) {
    Write-Host ""
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host "  $text" -ForegroundColor Cyan
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host ""
}

function Write-TestResult($name, $passed, $detail = "") {
    if ($passed) {
        Write-Host "[PASS] $name" -ForegroundColor Green
    } else {
        Write-Host "[FAIL] $name" -ForegroundColor Red
    }
    if ($detail) {
        Write-Host "       $detail" -ForegroundColor Gray
    }
}

function Write-TestInfo($text) {
    Write-Host "[INFO] $text" -ForegroundColor Blue
}

# D.1 GPU Black Screen Test
function Test-GPUBlackScreen {
    Write-TestHeader "D.1 GPU Black Screen Test"

    $passed = $true
    $mainFile = Join-Path $SrcPath "main\index.ts"
    if (Test-Path $mainFile) {
        $content = Get-Content $mainFile -Raw
        if ($content -match "disableHardwareAcceleration" -or $content -match "--disable-gpu") {
            Write-TestResult "GPU Disable Flag" $true "Found in code"
        } else {
            Write-TestResult "GPU Disable Flag" $false "Not found"
            $passed = $false
        }
    }

    $packageJson = Get-Content (Join-Path $ProjectRoot "package.json") -Raw | ConvertFrom-Json
    $electronVersion = $packageJson.devDependencies.electron
    Write-TestInfo "Electron version: $electronVersion"

    return $passed
}

# D.2 Port Conflict Test
function Test-PortConflict {
    Write-TestHeader "D.2 Port Conflict Test"

    $passed = $true
    $ports = @(5173, 5174, 9222, 8000)
    $conflicts = @()

    foreach ($port in $ports) {
        $connection = Test-NetConnection -ComputerName localhost -Port $port -WarningAction SilentlyContinue
        if ($connection.TcpTestSucceeded) {
            Write-TestInfo "Port $port is in use"
            $conflicts += $port
        } else {
            Write-TestInfo "Port $port is available"
        }
    }

    if ($conflicts.Count -gt 0) {
        Write-TestResult "Port Availability" $false "In use: $($conflicts -join ', ')"
        $passed = $false
    } else {
        Write-TestResult "Port Availability" $true "All ports available"
    }

    $viteConfig = Join-Path $ProjectRoot "electron.vite.config.ts"
    if (Test-Path $viteConfig) {
        $content = Get-Content $viteConfig -Raw
        if ($content -match "port") {
            Write-TestResult "Port Config" $true "Found"
        } else {
            Write-TestResult "Port Config" $false "Not found"
        }
    }

    return $passed
}

# D.3 Build Windows
function Build-Windows {
    Write-TestHeader "D.3 Windows Build"

    $passed = $true

    # 1. Clean old builds
    Write-TestInfo "Cleaning old builds..."
    if (Test-Path $OutPath) {
        Remove-Item -Path $OutPath -Recurse -Force
        Write-TestInfo "Cleaned: $OutPath"
    }
    if (Test-Path $DistPath) {
        Remove-Item -Path $DistPath -Recurse -Force
        Write-TestInfo "Cleaned: $DistPath"
    }

    # 2. Check icon
    Write-TestInfo "Checking icon files..."
    $iconPath = Join-Path $ProjectRoot "build\icon.ico"
    if (Test-Path $iconPath) {
        $iconSize = (Get-Item $iconPath).Length
        Write-TestInfo "Icon size: $([math]::Round($iconSize / 1KB, 2)) KB"
        if ($iconSize -gt 10000) {
            Write-TestResult "Icon File" $true "Size OK"
        } else {
            Write-TestResult "Icon File" $false "Too small: $iconSize bytes"
            $passed = $false
        }
    } else {
        Write-TestResult "Icon File" $false "Not found: $iconPath"
        $passed = $false
    }

    # 3. Run Vite build
    Write-TestInfo "Running Vite build..."
    Push-Location $ProjectRoot
    try {
        $buildResult = npm run build 2>&1
        if ($LASTEXITCODE -eq 0) {
            Write-TestResult "Vite Build" $true "Success"
        } else {
            Write-TestResult "Vite Build" $false "Failed"
            $passed = $false
            Write-Host $buildResult -ForegroundColor Red
        }
    } catch {
        Write-TestResult "Vite Build" $false "Error: $_"
        $passed = $false
    }
    Pop-Location

    # 4. Run electron-builder
    if ($passed) {
        Write-TestInfo "Running electron-builder..."
        Push-Location $ProjectRoot
        try {
            $builderResult = npx electron-builder --win --config 2>&1
            if ($LASTEXITCODE -eq 0) {
                Write-TestResult "electron-builder" $true "Success"

                $exeFiles = Get-ChildItem -Path $DistPath -Filter "*.exe" -Recurse -ErrorAction SilentlyContinue
                if ($exeFiles) {
                    foreach ($exe in $exeFiles) {
                        Write-TestInfo "Generated: $($exe.FullName)"
                        Write-TestInfo "File size: $([math]::Round($exe.Length / 1MB, 2)) MB"
                    }
                }
            } else {
                Write-TestResult "electron-builder" $false "Failed"
                $passed = $false
                Write-Host $builderResult -ForegroundColor Red
            }
        } catch {
            Write-TestResult "electron-builder" $false "Error: $_"
            $passed = $false
        }
        Pop-Location
    }

    return $passed
}

# D.4 Build Mac
function Build-Mac {
    Write-TestHeader "D.4 Mac Build"

    if ($env:OS -eq "Windows_NT") {
        Write-TestInfo "Current OS: Windows, skipping Mac build"
        return $true
    }

    $passed = $true
    $iconPath = Join-Path $ProjectRoot "build\icon.icns"
    if (Test-Path $iconPath) {
        $iconSize = (Get-Item $iconPath).Length
        Write-TestInfo "Icon size: $([math]::Round($iconSize / 1KB, 2)) KB"
        Write-TestResult "Icon File" ($iconSize -gt 10000) "ICNS OK"
    } else {
        Write-TestResult "Icon File" $false "icon.icns not found"
        return $false
    }

    Push-Location $ProjectRoot
    try {
        npm run build:mac 2>&1
        if ($LASTEXITCODE -eq 0) {
            Write-TestResult "Mac Build" $true "Success"
        } else {
            Write-TestResult "Mac Build" $false "Failed"
            $passed = $false
        }
    } catch {
        Write-TestResult "Mac Build" $false "Error: $_"
        $passed = $false
    }
    Pop-Location

    return $passed
}

# D.5 Cache Cleanup Test
function Test-CacheCleanup {
    Write-TestHeader "D.5 Cache Cleanup Test"

    $passed = $true
    $cacheDirs = @(".vite", "node_modules\.vite", "dist", "out")

    foreach ($dir in $cacheDirs) {
        $fullPath = Join-Path $ProjectRoot $dir
        if (Test-Path $fullPath) {
            Write-TestInfo "Found cache: $dir"
            $fileCount = (Get-ChildItem -Path $fullPath -Recurse -File -ErrorAction SilentlyContinue).Count
            Write-TestInfo "  Contains $fileCount files"
        } else {
            Write-TestInfo "Cache dir not found (no cleanup needed): $dir"
        }
    }

    Write-TestInfo "Testing HMR recovery..."

    $appFile = Join-Path $ProjectRoot "src\renderer\src\App.tsx"
    if (Test-Path $appFile) {
        Write-TestResult "Source File Exists" $true "App.tsx OK"
    } else {
        Write-TestResult "Source File Exists" $false "App.tsx missing"
        $passed = $false
    }

    $viteConfig = Join-Path $ProjectRoot "electron.vite.config.ts"
    if (Test-Path $viteConfig) {
        $config = Get-Content $viteConfig -Raw
        if ($config -match "hmr" -or $config -match "hot") {
            Write-TestResult "HMR Config" $true "Hot reload enabled"
        } else {
            Write-TestResult "HMR Config" $false "Not found"
        }
    }

    return $passed
}

# Flask Health Check
function Test-FlaskHealth {
    Write-TestHeader "Flask Backend Health Check"

    try {
        $response = Invoke-RestMethod -Uri "http://127.0.0.1:8000/api/health" -Method Get -TimeoutSec 5
        if ($response.status -eq "ok") {
            Write-TestResult "Flask Health" $true "Running OK"
            return $true
        } else {
            Write-TestResult "Flask Health" $false "Status: $($response | ConvertTo-Json)"
            return $false
        }
    } catch {
        Write-TestResult "Flask Health" $false "Connection failed: $_"
        Write-TestInfo "Tip: Start Flask first: python backend\skills_api.py"
        return $false
    }
}

# Main
function Main {
    Write-Host ""
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host "  Hermes Agent Desktop - Build Tests  " -ForegroundColor White
    Write-Host "  Mode: $TestMode" -ForegroundColor Gray
    Write-Host "  Time: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')" -ForegroundColor Gray
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host ""

    $results = @{}

    if ($TestMode -in @("Dev", "Full") -and -not $SkipTests) {
        $results["D.1 GPU Black Screen"] = Test-GPUBlackScreen
        $results["D.2 Port Conflict"] = Test-PortConflict
        $results["Flask Backend"] = Test-FlaskHealth
        $results["D.5 Cache Cleanup"] = Test-CacheCleanup
    }

    if ($TestMode -in @("Build", "Full")) {
        $results["D.3 Windows Build"] = Build-Windows
        if ($env:OS -ne "Windows_NT") {
            $results["D.4 Mac Build"] = Build-Mac
        }
    }

    # Summary
    Write-TestHeader "Test Results Summary"

    $passedCount = 0
    $totalCount = $results.Count

    foreach ($name in $results.Keys) {
        $passed = $results[$name]
        $passedCount += if ($passed) { 1 } else { 0 }
        Write-TestResult $name $passed
    }

    Write-Host ""
    if ($passedCount -eq $totalCount) {
        Write-Host "All $passedCount/$totalCount tests PASSED!" -ForegroundColor Green
    } else {
        Write-Host "WARNING: $($totalCount - $passedCount) test(s) FAILED" -ForegroundColor Yellow
    }
    Write-Host ""

    return ($passedCount -eq $totalCount)
}

$success = Main
exit $(if ($success) { 0 } else { 1 })
