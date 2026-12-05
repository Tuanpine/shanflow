// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { execFile } from 'child_process'
import { createHmac, randomUUID } from 'crypto'
import { readFile } from 'fs/promises'
import { join } from 'path'
import { promisify } from 'util'
import type { MachineIdentity } from '../ports'
import { atomicWriteSync, loadJsonFileSync } from './atomic-write'

type Exec = (file: string, args: string[]) => Promise<string>

const run = promisify(execFile)
const execStdout: Exec = async (file, args) => (await run(file, args, { timeout: 5000, windowsHide: true })).stdout

const IOREG = '/usr/sbin/ioreg'
const POWERSHELL = 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe'
const REG = 'C:\\Windows\\System32\\reg.exe'

export function hashMachineId(rawId: string): string {
  return createHmac('sha256', 'shanflow-machine-v1').update(rawId).digest('hex')
}

const firstMatch = (text: string, pattern: RegExp): string | null => pattern.exec(text)?.[1] ?? null

const blankUuid = (uuid: string): boolean => /^[0F-]*$/i.test(uuid)

async function windowsId(exec: Exec): Promise<string | null> {
  const firmware = await exec(POWERSHELL, [
    '-NoProfile',
    '-NonInteractive',
    '-Command',
    '(Get-CimInstance -ClassName Win32_ComputerSystemProduct).UUID'
  ]).then((out) => out.trim(), () => '')
  if (!blankUuid(firmware)) return firmware
  const guid = await exec(REG, ['query', 'HKLM\\SOFTWARE\\Microsoft\\Cryptography', '/v', 'MachineGuid'])
  return firstMatch(guid, /MachineGuid\s+REG_SZ\s+(\S+)/)
}

export async function readRawMachineId(
  platform: NodeJS.Platform = process.platform,
  exec: Exec = execStdout
): Promise<string | null> {
  try {
    if (platform === 'darwin') return firstMatch(await exec(IOREG, ['-rd1', '-c', 'IOPlatformExpertDevice']), /"IOPlatformUUID"\s*=\s*"([^"]+)"/)
    if (platform === 'win32') return await windowsId(exec)
    return (await readFile('/etc/machine-id', 'utf8')).trim() || null
  } catch {
    return null
  }
}

type Fallback = { fallbackMachineId?: string }

export class PlatformMachineIdentity implements MachineIdentity {
  private cached: Promise<string> | null = null

  public constructor(
    private readonly userData: string,
    private readonly readRaw: () => Promise<string | null> = () => readRawMachineId()
  ) {}

  public id(): Promise<string> {
    this.cached ??= this.readRaw().then((raw) => hashMachineId(raw ?? this.fallbackId()))
    return this.cached
  }

  private fallbackId(): string {
    const stored = (name: string): string | undefined => {
      const file = loadJsonFileSync<Fallback>(join(this.userData, name))
      return file.present ? file.value.fallbackMachineId : undefined
    }
    const id = stored('machine-id.json') ?? stored('licensing.json') ?? randomUUID()
    atomicWriteSync(join(this.userData, 'machine-id.json'), JSON.stringify({ fallbackMachineId: id }))
    return id
  }
}
