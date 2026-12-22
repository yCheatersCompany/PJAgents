import { safeStorage, app } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const VAULT_FILE = 'secrets.vault.json';

interface VaultStore {
  [key: string]: string; // base64 encrypted buffer
}

function getVaultPath(): string {
  return path.join(app.getPath('userData'), VAULT_FILE);
}

function readVault(): VaultStore {
  const filePath = getVaultPath();
  if (!fs.existsSync(filePath)) return {};
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    return typeof parsed === 'object' && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}

function writeVault(store: VaultStore): void {
  const filePath = getVaultPath();
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

export function sealSecret(key: string, plaintext: string): void {
  const store = readVault();
  if (!plaintext) {
    delete store[key];
    writeVault(store);
    return;
  }
  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error('Windows DPAPI / safeStorage indisponível neste ambiente.');
  }
  const encrypted = safeStorage.encryptString(plaintext);
  store[key] = encrypted.toString('base64');
  writeVault(store);
}

export function unsealSecret(key: string): string | null {
  const store = readVault();
  const b64 = store[key];
  if (!b64) return null;
  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error('Windows DPAPI / safeStorage indisponível neste ambiente.');
  }
  try {
    const buf = Buffer.from(b64, 'base64');
    return safeStorage.decryptString(buf);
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
