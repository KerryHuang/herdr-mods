# ASCII only: Windows PowerShell 5.1 reads BOM-less files as ANSI.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$out = [ordered]@{ cpu = $null; mem = $null; disk = $null; battery = $null }

try {
    Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class UsagePanelNative {
    [DllImport("kernel32.dll")] public static extern bool GetSystemTimes(out long idle, out long kernel, out long user);
    [StructLayout(LayoutKind.Sequential)] public struct MemoryStatus {
        public uint Length; public uint Load;
        public ulong TotalPhys, AvailPhys, TotalPage, AvailPage, TotalVirtual, AvailVirtual, AvailExtended;
    }
    [DllImport("kernel32.dll")] public static extern bool GlobalMemoryStatusEx(ref MemoryStatus status);
    public static int MemoryLoad() {
        MemoryStatus s = new MemoryStatus();
        s.Length = (uint)Marshal.SizeOf(typeof(MemoryStatus));
        return GlobalMemoryStatusEx(ref s) ? (int)s.Load : -1;
    }
}
'@
} catch {}

try {
    $i1 = $k1 = $u1 = $i2 = $k2 = $u2 = [long]0
    if (-not [UsagePanelNative]::GetSystemTimes([ref]$i1, [ref]$k1, [ref]$u1)) { throw 'cpu' }
    Start-Sleep -Milliseconds 500
    if (-not [UsagePanelNative]::GetSystemTimes([ref]$i2, [ref]$k2, [ref]$u2)) { throw 'cpu' }
    # kernel time includes idle time
    $total = ($k2 - $k1) + ($u2 - $u1)
    $out.cpu = [int][math]::Round(100 * ($total - ($i2 - $i1)) / $total)
} catch {}

try {
    $load = [UsagePanelNative]::MemoryLoad()
    if ($load -ge 0) { $out.mem = $load }
} catch {}

try {
    $drive = New-Object System.IO.DriveInfo 'C'
    $out.disk = [int][math]::Round(100 * ($drive.TotalSize - $drive.TotalFreeSpace) / $drive.TotalSize)
} catch {}

try {
    $battery = @(Get-CimInstance -ClassName Win32_Battery -OperationTimeoutSec 5)
    if ($battery.Count -eq 0) { $out.battery = $false }
    else { $out.battery = [int]$battery[0].EstimatedChargeRemaining }
} catch {}

$out | ConvertTo-Json -Compress
