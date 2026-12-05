// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export const SECRET_NAME = /auth|token|secret|key|session|csrf|xsrf|pass|pwd|code|sig|credential|jwt/i
const PARAM = /([?&#;])([^=&#;?\s]+)=([^&#;?\s"'<>,]*)/g

export function redactUrl(text: string): string {
  return text.replace(PARAM, (all: string, mark: string, name: string) => (SECRET_NAME.test(name) ? `${mark}${name}=…` : all))
}
