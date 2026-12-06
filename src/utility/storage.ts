import { argon2id } from './argon';

import { platform } from '../platform';

import type { StorageKey } from '../type/storage';

interface EncryptedPayload {
    salt: string;
    iv: string;
    cipher: string;
    kdf?: 'argon2id';
}

const deriveKeyArgon2id = async (passphrase: string, salt: Uint8Array<ArrayBuffer>) => {
    const bytes = await argon2id({ hashLength: 32, iterations: 3, memorySize: 65_536, outputType: 'binary', parallelism: 1, password: passphrase, salt });

    return crypto.subtle.importKey('raw', new Uint8Array(bytes), 'AES-GCM', false, ['encrypt', 'decrypt']);
};

export const getValue = async (key: StorageKey) => platform.storage.get(key);

export const setValue = async (key: StorageKey, value: string) => platform.storage.set(key, value);

export const removeValue = async (key: StorageKey) => platform.storage.remove([key]);

export const removeValues = async (...keys: StorageKey[]) => platform.storage.remove(keys);

export const setValueEncrypted = async (key: StorageKey, value: string, passphrase: string) => {
    const iv = crypto.getRandomValues(new Uint8Array(12)),
        salt = crypto.getRandomValues(new Uint8Array(16)),
        cryptoKey = await deriveKeyArgon2id(passphrase, salt),
        cipher = await crypto.subtle.encrypt({ iv, name: 'AES-GCM' }, cryptoKey, new TextEncoder().encode(value)),
        toBase64 = (bytes: Uint8Array) => {
            let binary = '';

            for (const byte of bytes) {
                binary += String.fromCharCode(byte);
            }

            return btoa(binary);
        },
        payload: EncryptedPayload = { cipher: toBase64(new Uint8Array(cipher)), iv: toBase64(iv), kdf: 'argon2id', salt: toBase64(salt) };

    await setValue(key, JSON.stringify(payload));
};

export const getValueEncrypted = async (key: StorageKey, passphrase: string) => {
    const stored = await getValue(key);

    if (stored === undefined) {
        return;
    }

    // oxlint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
    const parsed = JSON.parse(stored) as EncryptedPayload;

    if (typeof parsed !== 'object' || !('salt' in parsed) || !('iv' in parsed) || !('cipher' in parsed)) {
        return;
    }

    if (typeof parsed.salt !== 'string' || typeof parsed.iv !== 'string' || typeof parsed.cipher !== 'string') {
        return;
    }

    const fromBase64 = (value: string) => Uint8Array.from(atob(value), (char) => char.charCodeAt(0)),
        cryptoKey = await deriveKeyArgon2id(passphrase, fromBase64(parsed.salt)),
        plain = await crypto.subtle.decrypt({ iv: fromBase64(parsed.iv), name: 'AES-GCM' }, cryptoKey, fromBase64(parsed.cipher));

    return new TextDecoder().decode(plain);
};
