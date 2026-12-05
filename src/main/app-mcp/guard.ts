// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { createHash, timingSafeEqual } from 'node:crypto'
import type { IncomingMessage } from 'node:http'

export const UNAVAILABLE = 'The message bus is not available right now.'

const digest = (s: string): Buffer => createHash('sha256').update(s).digest()

export const sameToken = (a: string, b: string): boolean => timingSafeEqual(digest(a), digest(b))

export const tokenTag = (token: string): string => `token#${digest(token).toString('hex').slice(0, 4)}`

export interface Rejection {
  status: 401 | 403 | 404
  body: string
  reason: string
}

export interface Admission<L, S> {
  lease: L
  served: S
}

export interface GuardScope<L, S> {
  port: number
  served: ReadonlyMap<string, S>
  find(bearer: string): L | undefined
  unavailable(served: S): string
}

const reject = (status: Rejection['status'], body: string, reason: string): Rejection => ({ status, body, reason })

export function guard<L, S>(req: Pick<IncomingMessage, 'headers' | 'url'>, scope: GuardScope<L, S>): Admission<L, S> | Rejection {
  if (req.headers.origin !== undefined) return reject(403, 'Forbidden.', 'an Origin header')
  if (req.headers.host !== `127.0.0.1:${scope.port}`) return reject(403, 'Forbidden.', `Host ${req.headers.host}`)
  const served = scope.served.get((req.url ?? '/').replace(/\?.*$/s, ''))
  if (served === undefined) return reject(404, 'Not found.', 'an unserved path')
  const bearer = /^Bearer (\S+)$/.exec(req.headers.authorization ?? '')?.[1]
  if (bearer === undefined) return reject(401, scope.unavailable(served), 'no bearer')
  const lease = scope.find(bearer)
  if (lease === undefined) return reject(401, scope.unavailable(served), `an unknown or revoked ${tokenTag(bearer)}`)
  return { lease, served }
}
