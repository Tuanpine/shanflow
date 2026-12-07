// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { createHash, verify } from "crypto";
import { createReadStream } from "fs";

export interface SignedInstaller {
  version: string | undefined;
  signature: unknown;
  file: string;
  publicKey: string;
}

export const updateSignatureMessage = (version: string, sha512: string): string =>
  `shanflow-update-v1:${version}:${sha512}`;

export async function sha512Base64(file: string): Promise<string> {
  const hash = createHash("sha512");
  for await (const chunk of createReadStream(file)) hash.update(chunk as Buffer);
  return hash.digest("base64");
}

export async function verifyUpdateSignature(update: SignedInstaller): Promise<string | null> {
  if (!update.version) return "the update has no version";
  if (typeof update.signature !== "string" || !update.signature) return "the update carries no signature";
  try {
    const message = updateSignatureMessage(update.version, await sha512Base64(update.file));
    const signature = Buffer.from(update.signature, "base64");
    return verify(null, Buffer.from(message), update.publicKey, signature)
      ? null
      : "the update's signature does not match";
  } catch (err) {
    return `the update's signature could not be checked: ${String(err)}`;
  }
}
