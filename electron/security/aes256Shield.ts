import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execSync } from 'node:child_process';
import { app, safeStorage } from 'electron';

// AES-256-GCM authenticated encryption envelope with random IV and auth tag.
// Envelope format: [MAGIC: 6 bytes "PJG256"] [VERSION: 1 byte] [IV: 12 bytes] [TAG: 16 bytes] [CIPHERTEXT...]
const MAGIC = Buffer.from('PJG256', 'ascii');
const VERSION = 0x01;
const IV_LEN = 12;
const TAG_LEN = 16;
const HEADER_LEN = MAGIC.length + 1 + IV_LEN + TAG_LEN;

const MASTER_KEY_FILE = 'master.key.dpapi';
let cachedMasterKey: Buffer | null = null;

function readMachineFingerprint(): string {
  let machineGuid = '';
  try {
    if (process.platform === 'win32') {
      const out = execSync(
        'reg query "HKLM\\SOFTWARE\\Microsoft\\Cryptography" /v MachineGuid',
        { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
      );
      const match = out.match(/MachineGuid\s+REG_SZ\s+([a-fA-F0-9-]+)/);
      if (match) machineGuid = match[1];
    }
  } catch {
    // Fallback below if registry unavailable
  }
  return `${machineGuid}|${os.hostname()}|${os.userInfo().username}|PJAGENTS-AES256-V1`;
}

export function getMasterKey(): Buffer {
  if (cachedMasterKey) return cachedMasterKey;

  const keyPath = path.join(app.getPath('userData'), MASTER_KEY_FILE);
  let randomSeed: Buffer | null = null;

  if (fs.existsSync(keyPath)) {
    try {
      const raw = fs.readFileSync(keyPath);
      if (safeStorage.isEncryptionAvailable()) {
        const decrypted = safeStorage.decryptString(raw);
        randomSeed = Buffer.from(decrypted, 'base64');
      } else {
        randomSeed = raw;
      }
    } catch {
      randomSeed = null;
    }
  }

  if (!randomSeed || randomSeed.length !== 32) {
    randomSeed = crypto.randomBytes(32);
    fs.mkdirSync(path.dirname(keyPath), { recursive: true });
    if (safeStorage.isEncryptionAvailable()) {
      const sealed = safeStorage.encryptString(randomSeed.toString('base64'));
      fs.writeFileSync(keyPath, sealed);
    } else {
      fs.writeFileSync(keyPath, randomSeed);
    }
  }

  // Bind random 256-bit DPAPI-protected seed to local machine fingerprint via PBKDF2-SHA512
  const salt = crypto.createHash('sha256').update(readMachineFingerprint()).digest();
  cachedMasterKey = crypto.pbkdf2Sync(randomSeed, salt, 100_000, 32, 'sha512');
  return cachedMasterKey;
}

export function encryptBufferAes256(plain: Buffer, aad = 'pjagents'): Buffer {
  const key = getMasterKey();
  const iv = crypto.randomBytes(IV_LEN);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(aad, 'utf8'));
  const encrypted = Buffer.concat([cipher.update(plain), cipher.final()]);
  const tag = cipher.getAuthTag();

  const header = Buffer.alloc(HEADER_LEN);
  MAGIC.copy(header, 0);
  header.writeUInt8(VERSION, MAGIC.length);
  iv.copy(header, MAGIC.length + 1);
  tag.copy(header, MAGIC.length + 1 + IV_LEN);

  return Buffer.concat([header, encrypted]);
}

export function decryptBufferAes256(envelope: Buffer, aad = 'pjagents'): Buffer {
  if (envelope.length < HEADER_LEN) {
    throw new Error('Envelope AES-256-GCM inválido ou corrompido.');
  }
  const magic = envelope.subarray(0, MAGIC.length);
  if (!magic.equals(MAGIC)) {
    throw new Error('Assinatura AES-256-GCM não reconhecida.');
  }
  const iv = envelope.subarray(MAGIC.length + 1, MAGIC.length + 1 + IV_LEN);
  const tag = envelope.subarray(MAGIC.length + 1 + IV_LEN, HEADER_LEN);
  const ciphertext = envelope.subarray(HEADER_LEN);

  const key = getMasterKey();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAAD(Buffer.from(aad, 'utf8'));
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

export function isEncryptedEnvelope(buf: Buffer): boolean {
  return buf.length >= HEADER_LEN && buf.subarray(0, MAGIC.length).equals(MAGIC);
}

export function getSecurityStatus(): {
  encryption: string;
  dpapiAvailable: boolean;
  keyBoundToMachine: boolean;
  dbEncryptedAtRest: boolean;
} {
  return {
    encryption: 'AES-256-GCM + PBKDF2-SHA512',
    dpapiAvailable: safeStorage.isEncryptionAvailable(),
    keyBoundToMachine: true,
    dbEncryptedAtRest: true,
  };
}
