// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
const DESK_CS = String.raw`
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

public class AppInfo { public string id { get; set; } public string name { get; set; } public int pid { get; set; } }

public static class Desk {
  [StructLayout(LayoutKind.Sequential)] struct MOUSEINPUT { public int dx; public int dy; public uint mouseData; public uint dwFlags; public uint time; public IntPtr dwExtraInfo; }
  [StructLayout(LayoutKind.Sequential)] struct KEYBDINPUT { public ushort wVk; public ushort wScan; public uint dwFlags; public uint time; public IntPtr dwExtraInfo; }
  [StructLayout(LayoutKind.Explicit)] struct InputUnion { [FieldOffset(0)] public MOUSEINPUT mi; [FieldOffset(0)] public KEYBDINPUT ki; }
  [StructLayout(LayoutKind.Sequential)] struct INPUT { public uint type; public InputUnion u; }
  [StructLayout(LayoutKind.Sequential)] struct POINT { public int X; public int Y; }
  delegate bool EnumProc(IntPtr h, IntPtr l);

  [DllImport("user32.dll", SetLastError = true)] static extern uint SendInput(uint n, INPUT[] inputs, int size);
  [DllImport("user32.dll")] static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool BringWindowToTop(IntPtr h);
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int cmd);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr h, uint cmd);
  [DllImport("user32.dll")] static extern int GetWindowTextLength(IntPtr h);
  [DllImport("user32.dll")] static extern IntPtr WindowFromPoint(POINT p);
  [DllImport("user32.dll")] static extern IntPtr GetAncestor(IntPtr h, uint flags);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] static extern bool AttachThreadInput(uint from, uint to, bool attach);
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc f, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumChildWindows(IntPtr parent, EnumProc f, IntPtr l);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int max);
  [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr ctx);
  [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
  [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();

  static readonly string[] Shell = { "Progman", "WorkerW", "Shell_TrayWnd", "Shell_SecondaryTrayWnd" };

  public static void Init() {
    try { SetProcessDpiAwarenessContext(new IntPtr(-4)); } catch (EntryPointNotFoundException) { SetProcessDPIAware(); }
  }

  static uint PidOf(IntPtr h) { uint pid; GetWindowThreadProcessId(h, out pid); return pid; }

  static bool IsShell(IntPtr h) {
    var cls = new StringBuilder(256);
    GetClassName(h, cls, 256);
    return Array.IndexOf(Shell, cls.ToString()) >= 0;
  }

  static AppInfo OfPid(uint pid) {
    try {
      var p = Process.GetProcessById((int)pid);
      string name = p.ProcessName;
      try { var d = p.MainModule.FileVersionInfo.FileDescription; if (!String.IsNullOrWhiteSpace(d)) name = d.Trim(); } catch { }
      return new AppInfo { id = p.ProcessName.ToLowerInvariant() + ".exe", name = name, pid = p.Id };
    } catch { return null; }
  }

  // A Store app's window belongs to ApplicationFrameHost; the app is the process behind its child window.
  static uint AppPid(IntPtr h) {
    uint pid = PidOf(h);
    var host = OfPid(pid);
    if (host == null || host.id != "applicationframehost.exe") return pid;
    uint inner = pid;
    EnumChildWindows(h, (c, l) => { uint p = PidOf(c); if (p != pid) { inner = p; return false; } return true; }, IntPtr.Zero);
    return inner;
  }

  static AppInfo OfWindow(IntPtr h) {
    if (h == IntPtr.Zero || IsShell(h)) return null;
    return OfPid(AppPid(h));
  }

  static bool IsAppWindow(IntPtr h) {
    return IsWindowVisible(h) && GetWindow(h, 4) == IntPtr.Zero && GetWindowTextLength(h) > 0 && !IsShell(h);
  }

  public static AppInfo[] Apps() {
    var seen = new Dictionary<uint, AppInfo>();
    EnumWindows((h, l) => {
      if (!IsAppWindow(h)) return true;
      uint pid = AppPid(h);
      if (!seen.ContainsKey(pid)) { var a = OfPid(pid); if (a != null) seen[pid] = a; }
      return true;
    }, IntPtr.Zero);
    return new List<AppInfo>(seen.Values).ToArray();
  }

  public static AppInfo Frontmost() { return OfWindow(GetForegroundWindow()); }

  public static AppInfo AppAt(int x, int y) {
    var p = new POINT(); p.X = x; p.Y = y;
    return OfWindow(GetAncestor(WindowFromPoint(p), 2));
  }

  // Windows lets only the foreground thread hand the foreground on, so borrow its input queue for the switch.
  public static void Front(int pid) {
    IntPtr target = IntPtr.Zero;
    EnumWindows((h, l) => { if (IsAppWindow(h) && AppPid(h) == (uint)pid) { target = h; return false; } return true; }, IntPtr.Zero);
    if (target == IntPtr.Zero) return;
    if (IsIconic(target)) ShowWindow(target, 9);
    uint ignored;
    uint fg = GetWindowThreadProcessId(GetForegroundWindow(), out ignored);
    uint me = GetCurrentThreadId();
    AttachThreadInput(me, fg, true);
    SetForegroundWindow(target);
    BringWindowToTop(target);
    AttachThreadInput(me, fg, false);
  }

  static INPUT Mouse(uint flags, uint data) { var i = new INPUT(); i.type = 0; i.u.mi.dwFlags = flags; i.u.mi.mouseData = data; return i; }

  static INPUT Key(ushort vk, ushort scan, uint flags) { var i = new INPUT(); i.type = 1; i.u.ki.wVk = vk; i.u.ki.wScan = scan; i.u.ki.dwFlags = flags; return i; }

  static void Send(params INPUT[] inputs) {
    if (SendInput((uint)inputs.Length, inputs, Marshal.SizeOf(typeof(INPUT))) != inputs.Length)
      throw new InvalidOperationException("Windows did not take the input (an app running as administrator may be in front)");
  }

  static uint[] Buttons(string button) {
    if (button == "right") return new uint[] { 0x0008, 0x0010 };
    if (button == "middle") return new uint[] { 0x0020, 0x0040 };
    return new uint[] { 0x0002, 0x0004 };
  }

  public static void Move(int x, int y) { SetCursorPos(x, y); Send(Mouse(0x0001, 0)); Thread.Sleep(50); }

  public static void Click(int x, int y, string button, int clicks) {
    Move(x, y);
    var b = Buttons(button);
    for (int i = 0; i < clicks; i++) { Send(Mouse(b[0], 0)); Thread.Sleep(20); Send(Mouse(b[1], 0)); Thread.Sleep(30); }
  }

  public static void Drag(int x1, int y1, int x2, int y2) {
    Move(x1, y1);
    Send(Mouse(0x0002, 0)); Thread.Sleep(50);
    for (int i = 1; i <= 10; i++) { SetCursorPos(x1 + (x2 - x1) * i / 10, y1 + (y2 - y1) * i / 10); Send(Mouse(0x0001, 0)); Thread.Sleep(20); }
    Send(Mouse(0x0004, 0));
  }

  public static void Scroll(int x, int y, int dx, int dy) {
    Move(x, y);
    if (dy != 0) Send(Mouse(0x0800, unchecked((uint)(-dy * 120))));
    if (dx != 0) Send(Mouse(0x1000, unchecked((uint)(dx * 120))));
  }

  static void Press(ushort vk, bool extended) {
    uint e = extended ? 1u : 0u;
    Send(Key(vk, 0, e)); Thread.Sleep(10); Send(Key(vk, 0, e | 2));
  }

  public static void Type(string[] parts) {
    foreach (var p in parts) {
      if (p == "\n") Press(0x0D, false);
      else if (p == "\t") Press(0x09, false);
      else {
        var list = new List<INPUT>();
        foreach (char c in p) { list.Add(Key(0, c, 0x0004)); list.Add(Key(0, c, 0x0004 | 0x0002)); }
        Send(list.ToArray());
      }
      Thread.Sleep(10);
    }
  }

  public static void KeyCombo(int vk, bool extended, int[] mods) {
    foreach (var m in mods) Send(Key((ushort)m, 0, m == 0x5B ? 1u : 0u));
    Press((ushort)vk, extended);
    for (int i = mods.Length - 1; i >= 0; i--) Send(Key((ushort)mods[i], 0, (mods[i] == 0x5B ? 1u : 0u) | 2));
  }
}
`

const LOOP_PS = String.raw`
function Find-App($q) {
  $q = $q.ToLowerInvariant()
  foreach ($a in [Desk]::Apps()) { if ($a.id -eq $q -or $a.id -eq "$q.exe" -or $a.name.ToLowerInvariant() -eq $q) { return $a } }
  return $null
}

function Find-Shortcut($q) {
  $dirs = @("$env:APPDATA\Microsoft\Windows\Start Menu\Programs", "$env:ProgramData\Microsoft\Windows\Start Menu\Programs")
  Get-ChildItem -Path $dirs -Filter '*.lnk' -Recurse -ErrorAction SilentlyContinue | Where-Object { $_.BaseName -eq $q } | Select-Object -First 1
}

function Open-App($q) {
  $hit = Find-App $q
  if (-not $hit) {
    $names = @($q)
    $lnk = Find-Shortcut $q
    if ($lnk) {
      $target = $lnk.FullName
      $exe = (New-Object -ComObject WScript.Shell).CreateShortcut($lnk.FullName).TargetPath
      if ($exe) { $names += [IO.Path]::GetFileName($exe) }
    } else {
      # Only a program on PATH, never a script or a file in the working folder.
      $cmd = Get-Command -Name $q -CommandType Application -ErrorAction SilentlyContinue | Where-Object { $_.Extension -eq '.exe' } | Select-Object -First 1
      if (-not $cmd) { return $null }
      $target = $cmd.Source
      $names += $cmd.Name
    }
    try { Start-Process -FilePath $target -ErrorAction Stop | Out-Null } catch { return $null }
    for ($i = 0; $i -lt 40 -and -not $hit; $i++) {
      Start-Sleep -Milliseconds 250
      foreach ($n in $names) { if (-not $hit) { $hit = Find-App $n } }
    }
    if (-not $hit) { return $null }
  }
  [Desk]::Front($hit.pid)
  return $hit
}

function Invoke-Op($op, $a) {
  switch ($op) {
    'apps' { return [Desk]::Apps() }
    'frontmost' { return [Desk]::Frontmost() }
    'appAt' { return [Desk]::AppAt($a.x, $a.y) }
    'click' { [Desk]::Click($a.x, $a.y, $a.button, $a.clicks) }
    'move' { [Desk]::Move($a.x, $a.y) }
    'drag' { [Desk]::Drag($a.from.x, $a.from.y, $a.to.x, $a.to.y) }
    'scroll' { [Desk]::Scroll($a.x, $a.y, $a.dx, $a.dy) }
    'type' { [Desk]::Type([string[]]@($a.parts)) }
    'key' { [Desk]::KeyCombo($a.vk, $a.extended, [int[]]@($a.modifiers)) }
    'openApp' { return Open-App $a.query }
    default { throw "Unknown op $op" }
  }
}

while ($true) {
  $line = [Console]::In.ReadLine()
  if ($null -eq $line) { break }
  if (-not $line) { continue }
  $req = ConvertFrom-Json $line
  try {
    $result = Invoke-Op $req.op $req.args
    if ($req.op -eq 'apps') { $result = @($result) }
    $reply = @{ id = $req.id; ok = $true; result = $result }
  } catch {
    $e = $_.Exception
    if ($e.InnerException) { $e = $e.InnerException }
    $reply = @{ id = $req.id; ok = $false; error = $e.Message }
  }
  [Console]::Out.WriteLine((ConvertTo-Json -InputObject $reply -Compress -Depth 5))
  [Console]::Out.Flush()
}
`

export const WIN_HELPER_SCRIPT = [
  "$ErrorActionPreference = 'Stop'",
  '[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false',
  "Add-Type -TypeDefinition @'",
  DESK_CS.trim(),
  "'@",
  '[Desk]::Init()',
  LOOP_PS
].join('\n')

export const WIN_BOOTSTRAP = '$s=[Console]::In.ReadLine();iex ([Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($s)))'
