& {
  Set-StrictMode -Off
  if ($env:SHANFLOW_SHELL_INTEGRATION -ne '1' -or $Global:__ShanflowPrompt) { return }
  Remove-Item Env:SHANFLOW_SHELL_INTEGRATION
  $Global:__ShanflowPrompt = $function:Prompt
  $Global:__ShanflowHistoryId = $null

  function Global:Prompt {
    $ok = $global:?
    $code = $global:LASTEXITCODE
    Set-StrictMode -Off
    $esc = [char]0x1b
    $bel = [char]7
    $last = Get-History -Count 1
    $id = if ($last) { $last.Id } else { 0 }
    if ($null -eq $Global:__ShanflowHistoryId -or $id -eq $Global:__ShanflowHistoryId) {
      $out = "$esc]133;D;shanflow$bel"
    } else {
      $n = if ($ok) { 0 } elseif ($code -is [int] -and $code -ne 0) { $code } else { 1 }
      $out = "$esc]133;D;$n;shanflow$bel"
    }
    $Global:__ShanflowHistoryId = $id
    if (-not $Global:__ShanflowReadLine -and (Test-Path Function:\PSConsoleHostReadLine)) {
      $Global:__ShanflowReadLine = $function:PSConsoleHostReadLine
      function Global:PSConsoleHostReadLine {
        $line = & $Global:__ShanflowReadLine
        if ($line -and $line.Trim()) { [Console]::Write("$([char]0x1b)]133;C;shanflow$([char]7)") }
        $line
      }
    }
    $out += "$esc]133;A;shanflow$bel"
    if (-not $ok) { Write-Error 'failed' -ErrorAction Ignore }
    $out += & $Global:__ShanflowPrompt
    "$out$esc]133;B;shanflow$bel"
  }
}
