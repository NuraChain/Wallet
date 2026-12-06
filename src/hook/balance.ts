import { formatEther } from 'ethers';
import { useEffect, useRef, useState } from 'react';

import { useOnline } from './connection';
import { useRefresh } from './refresh';
import { isOnline } from '../core/connection';

import { getProvider } from '../core/network.provider';
import { balanceKey, readBalances, readLastBalances, readLastNative, readNative, writeBalances, writeNative } from '../core/token.cache';
import { readTokenBalances } from '../core/token';
import type { Network } from '../type/network';
import type { Token, TokenBalance } from '../type/token';

export const useBalance = (address: string, network: Network) => {
    const [held, setHeld] = useState({ at: 0, key: '', value: 0n }),
        [loading, setLoading] = useState(true),
        [error, setError] = useState(false),
        { nonce, refresh, claim } = useRefresh(),
        online = useOnline(),
        key = `${address}@${network.id}`,
        fresh = held.key === key,
        lastNonce = useRef(nonce);

    useEffect(() => {
        let active = true;

        const done = claim(),
            hit = readNative(key),
            forced = nonce !== lastNonce.current;

        lastNonce.current = nonce;

        if (hit !== undefined) {
            // oxlint-disable-next-line react/set-state-in-effect -- A cached balance shows at once, before the network answers.
            setHeld({ at: hit.written, key, value: hit.value });
            setLoading(false);
            setError(false);

            if (hit.fresh && !forced) {
                done();

                return () => {
                    active = false;
                };
            }
        }

        const unreachable = () => {
                setError(true);
                setLoading(false);

                if (hit !== undefined) {
                    return;
                }

                const last = readLastNative(key);

                if (last === undefined) {
                    setHeld({ at: 0, key, value: 0n });
                } else {
                    setHeld({ at: last.written, key, value: last.value });
                }
            },
            run = async () => {
                setLoading(hit === undefined);
                setError(false);

                if (!isOnline()) {
                    unreachable();

                    return;
                }

                try {
                    const balance = await getProvider().getBalance(address);

                    if (active) {
                        writeNative(key, balance);

                        setHeld({ at: Date.now(), key, value: balance });
                        setLoading(false);
                    }
                } catch {
                    if (active) {
                        unreachable();
                    }
                }
            };

        void run().finally(done);

        return () => {
            active = false;

            done();
        };
    }, [address, key, nonce, online, claim]);

    const value = fresh ? held.value : 0n;

    return { at: fresh ? held.at : 0, error, formatted: formatEther(value), loading: loading || !fresh, refresh, value };
};

export const useTokens = (address: string, network: Network, list: Token[]) => {
    const [held, setHeld] = useState<{ key: string; tokens: TokenBalance[]; at: number }>({ at: 0, key: '', tokens: [] }),
        [loading, setLoading] = useState(true),
        [error, setError] = useState(false),
        { nonce, refresh, claim } = useRefresh(),
        online = useOnline(),
        key = `${address}@${network.id}`,
        listKey = list.map((item) => item.address).join(','),
        fresh = held.key === key,
        cacheKey = balanceKey(address, network.id, list),
        lastNonce = useRef(nonce);

    useEffect(() => {
        let active = true;

        const done = claim(),
            hit = readBalances(cacheKey, list),
            forced = nonce !== lastNonce.current;

        lastNonce.current = nonce;

        if (hit !== undefined) {
            // oxlint-disable-next-line react/set-state-in-effect -- Cached balances show at once, before the network answers.
            setHeld({ at: hit.written, key, tokens: hit.tokens });
            setLoading(false);
            setError(false);

            if (hit.fresh && !forced) {
                done();

                return () => {
                    active = false;
                };
            }
        }

        const unreachable = () => {
                setError(true);
                setLoading(false);

                if (hit !== undefined) {
                    return;
                }

                const last = readLastBalances(cacheKey, list);

                setHeld({ at: last?.written ?? 0, key, tokens: last?.tokens ?? [] });
            },
            run = async () => {
                setLoading(hit === undefined);
                setError(false);

                if (!isOnline()) {
                    unreachable();

                    return;
                }

                try {
                    const result = await readTokenBalances(address, list);

                    if (active) {
                        writeBalances(cacheKey, result);

                        setHeld({ at: Date.now(), key, tokens: result });
                        setLoading(false);
                    }
                } catch {
                    if (active) {
                        unreachable();
                    }
                }
            };

        void run().finally(done);

        return () => {
            active = false;

            done();
        };
        // oxlint-disable-next-line react-hooks/exhaustive-deps -- cacheKey stands for both: it changes with the address and the list's addresses, and the list itself is a new array each render.
    }, [key, listKey, nonce, cacheKey, online, claim]);

    return { at: fresh ? held.at : 0, error, loading: loading || !fresh, refresh, tokens: fresh ? held.tokens : [] };
};
