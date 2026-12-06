import { getValue, setValue } from '../utility/storage';

export const dappError = {
    chainMissing: 4902,
    disconnected: 4900,
    internal: -32_603,
    invalidInput: -32_000,
    invalidParams: -32_602,
    invalidRequest: -32_600,
    methodMissing: -32_601,
    rejected: 4001,
    unauthorized: 4100,
    unsupported: 4200
};

export class DappError extends Error {
    public readonly code: number;
    public readonly data: unknown;

    public constructor(code: number, message: string, data?: unknown) {
        super(message);

        this.name = 'DappError';
        this.code = code;
        this.data = data;
    }
}

export const failure = (code: number, message: string, data?: unknown) => new DappError(code, message, data);

export const siteOrigin = (url: string) => {
    try {
        const parsed = new URL(url);

        return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.origin : '';
    } catch {
        return '';
    }
};

let granted: string[] = [];

export const loadConnections = async (): Promise<string[]> => {
    let stored: string | undefined;

    try {
        stored = await getValue('Browser.Connections');
    } catch {
        // A failed read says nothing about grants, so what is held stays.
        return granted;
    }

    // Nothing stored is nothing granted, or a deleted wallet's sites would be answered with the next wallet's address.
    if (stored === undefined) {
        granted = [];

        return granted;
    }

    try {
        // oxlint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
        const parsed = JSON.parse(stored) as string[];

        granted = Array.isArray(parsed) ? parsed.filter((item) => typeof item === 'string' && item.length > 0) : [];
    } catch {
        granted = [];
    }

    return granted;
};

export const getConnections = () => granted;

export const isConnected = (origin: string) => origin.length > 0 && granted.includes(origin);

export const grantConnection = async (origin: string) => {
    if (origin.length === 0 || granted.includes(origin)) {
        return;
    }

    granted = [...granted, origin];

    await setValue('Browser.Connections', JSON.stringify(granted));
};

export const revokeConnection = async (origin: string) => {
    if (!granted.includes(origin)) {
        return;
    }

    granted = granted.filter((item) => item !== origin);

    await setValue('Browser.Connections', JSON.stringify(granted));
};

export const clearConnections = async () => {
    granted = [];

    await setValue('Browser.Connections', JSON.stringify(granted));
};
