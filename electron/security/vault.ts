import { safeStorage, app } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  decryptBufferAes256,
  encryptBufferAes256,
  isEncryptedEnvelope,
} from './aes256Shield';

const VAULT_FILE = 'secrets.vault.aes256';

interface VaultStore {
  [key: string]: string; // base64 encrypted buffer
}

function getVaultPath(): string {
  return path.join(app.getPath('userData'), VAULT_FILE);
}

function getLegacyVaultPath(): string {
  return path.join(app.getPath('userData'), 'secrets.vault.json');
}

function readVault(): VaultStore {
  const filePath = getVaultPath();
  if (fs.existsSync(filePath)) {
    try {
      const raw = fs.readFileSync(filePath);
      const plain = isEncryptedEnvelope(raw)
        ? decryptBufferAes256(raw, 'pjagents-vault-v1').toString('utf8')
        : raw.toString('utf8');
      const parsed = JSON.parse(plain);
      return typeof parsed === 'object' && parsed !== null ? parsed : {};
    } catch {
      return {};
    }
  }

  // Migrate legacy JSON vault if present
  const legacy = getLegacyVaultPath();
  if (fs.existsSync(legacy)) {
    try {
      const raw = fs.readFileSync(legacy, 'utf8');
      const parsed = JSON.parse(raw);
      if (typeof parsed === 'object' && parsed !== null) {
        writeVault(parsed);
        fs.rmSync(legacy, { force: true });
        return parsed;
      }
    } catch {
      return {};
    }
  }
  return {};
}

function writeVault(store: VaultStore): void {
  const filePath = getVaultPath();
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const plain = Buffer.from(JSON.stringify(store), 'utf8');
  const encrypted = encryptBufferAes256(plain, 'pjagents-vault-v1');
  const tmpPath = `${filePath}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(tmpPath, encrypted);
  fs.renameSync(tmpPath, filePath);
}

export function sealSecret(key: string, plaintext: string): void {
  const store = readVault();
  if (!plaintext) {
    delete store[key];
    writeVault(store);
    return;
  }
  if (safeStorage.isEncryptionAvailable()) {
    const dpapiBuf = safeStorage.encryptString(plaintext);
    const aesBuf = encryptBufferAes256(dpapiBuf, `secret:${key}`);
    store[key] = aesBuf.toString('base64');
  } else {
    const aesBuf = encryptBufferAes256(Buffer.from(plaintext, 'utf8'), `secret:${key}`);
    store[key] = aesBuf.toString('base64');
  }
  writeVault(store);
}

export function unsealSecret(key: string): string | null {
  const store = readVault();
  const b64 = store[key];
  if (!b64) return null;
  try {
    const buf = Buffer.from(b64, 'base64');
    if (isEncryptedEnvelope(buf)) {
      const inner = decryptBufferAes256(buf, `secret:${key}`);
      if (safeStorage.isEncryptionAvailable()) {
        try {
          return safeStorage.decryptString(inner);
        } catch {
          return inner.toString('utf8');
        }
      }
      return inner.toString('utf8');
    }
    if (safeStorage.isEncryptionAvailable()) {
      return safeStorage.decryptString(buf);
    }
    return buf.toString('utf8');
  } catch {
    return null;
  }
}

export function deleteSecret(key: string): void {
  const store = readVault();
  if (key in store) {
    delete store[key];
    writeVault(store);
  }
}

export function maskSecret(secret: string): string {
  if (!secret || secret.length < 8) return '••••••••';
  return `${secret.slice(0, 4)}••••${secret.slice(-4)}`;
}
