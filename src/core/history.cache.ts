import { cacheLog, clearUnder, prune, readRaw, writeRaw } from './cache.store';
import type { Transaction } from '../type/wallet';

const cacheConfig = {
        entries: 24,

        history: 2 * 60 * 1000,

        stale: 24 * 60 * 60 * 1000
    },
    prefix = 'tx-cache/v1/';

interface HistoryEntry {
    items: Transaction[];
    notice: string;
    written: number;
    used: number;
}

interface HistoryHit {
    entry: HistoryEntry;
    fresh: boolean;
}

export const historyKey = (address: string, chainId: number, api: string, tokens: string[]) =>
    `${chainId}|${address.toLowerCase()}|${api}|${[...tokens]
        .map((item) => item.toLowerCase())
        .sort()
        .join(',')}`;

const identity = (item: Transaction) => `${item.hash}|${item.symbol}|${item.from.toLowerCase()}|${item.to.toLowerCase()}|${item.value}`,
    mergeTransactions = (held: Transaction[], found: Transaction[]) => {
        const byIdentity = new Map<string, Transaction>();

        for (const item of held) {
            byIdentity.set(identity(item), item);
        }

        for (const item of found) {
            byIdentity.set(identity(item), item);
        }

        return [...byIdentity.values()].sort((left, right) => right.timestamp - left.timestamp);
    },
    parse = (raw: string | undefined) => {
        if (raw === undefined) {
            return;
        }

        try {
            // oxlint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
            const entry = JSON.parse(raw) as HistoryEntry;

            if (!Array.isArray(entry.items) || typeof entry.written !== 'number') {
                return;
            }

            return entry;
        } catch {
            return undefined;
        }
    };

export const readHistory = (key: string): HistoryHit | undefined => {
    const entry = parse(readRaw('local', prefix + key));

    if (entry === undefined) {
        cacheLog('miss', key);

        return undefined;
    }

    const age = Date.now() - entry.written;

    cacheLog(age > cacheConfig.stale ? 'expired' : 'hit', key, `${entry.items.length} rows`);

    return { entry, fresh: age <= cacheConfig.history };
};

export const writeHistory = (key: string, items: Transaction[], notice: string) => {
    const held = parse(readRaw('local', prefix + key)),
        merged = held === undefined ? [...items].sort((left, right) => right.timestamp - left.timestamp) : mergeTransactions(held.items, items),
        entry: HistoryEntry = { items: merged, notice, used: Date.now(), written: Date.now() };

    writeRaw('local', prefix + key, JSON.stringify(entry));

    prune('local', prefix, cacheConfig.entries, (raw) => parse(raw)?.used ?? 0);

    cacheLog('write', key, `${merged.length} rows`);

    return merged;
};

export const touchHistory = (key: string) => {
    const entry = parse(readRaw('local', prefix + key));

    if (entry !== undefined) {
        writeRaw('local', prefix + key, JSON.stringify({ ...entry, used: Date.now() }));
    }
};

export const invalidateHistory = (match?: (key: string) => boolean) => {
    clearUnder('local', prefix, match);
};
