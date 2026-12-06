import { argon2id } from '../utility/argon';

import { getValue } from '../utility/storage';

const salt = new TextEncoder().encode('ApplicationSaltAt2026'),
    hashLength = 32,
    iterations = 3,
    memorySize = 65_536,
    parallelism = 1;

export const passwordHash = async (password: string) => argon2id({ hashLength, iterations, memorySize, outputType: 'hex', parallelism, password, salt });

export const passwordVerify = async (password: string, expectedHash: string) => {
    const actual = await passwordHash(password);

    if (actual.length !== expectedHash.length) {
        return false;
    }

    let difference = 0;

    for (let index = 0; index < actual.length; index++) {
        difference |= actual.charCodeAt(index) ^ expectedHash.charCodeAt(index);
    }

    return difference === 0;
};

export const passwordCheck = async (password: string): Promise<'ok' | 'invalid' | 'missing'> => {
    const stored = await getValue('Wallet.Password');

    if (stored === undefined) {
        return 'missing';
    }

    return (await passwordVerify(password, stored)) ? 'ok' : 'invalid';
};

const passwordMax = 32,
    passwordMin = 6;

export const passwordIssue = (password: string, confirm: string) => {
    if (password !== confirm) {
        return 'mismatch';
    }

    if (password.length < passwordMin || password.length > passwordMax) {
        return 'length';
    }

    return undefined;
};
