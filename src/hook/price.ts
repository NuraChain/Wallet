import { useEffect, useMemo, useState } from 'react';

import { useOnline } from './connection';
import { getNativeCoinId, getTokenCoinId, readPrices } from '../core/price';

import type { PriceMap, TokenBalance } from '../type/token';
import type { Network } from '../type/network';

export const usePrices = (network: Network, nativeFormatted: string, tokens: TokenBalance[]) => {
    const [held, setHeld] = useState<{ prices: PriceMap; at: number }>({ at: 0, prices: {} }),
        [loading, setLoading] = useState(true),
        online = useOnline(),
        nativeId = getNativeCoinId(network.chainId),
        ids = useMemo(
            () => [nativeId, ...tokens.map((item) => getTokenCoinId(network.chainId, item.token.address, item.token.coinId))].filter((id) => id.length > 0),
            [nativeId, network.chainId, tokens]
        ),
        key = ids.join(',');

    useEffect(() => {
        let active = true;

        const run = async () => {
            setLoading(true);

            const result = await readPrices(key.split(',').filter((id) => id.length > 0)).catch(() => null);

            if (active) {
                if (result) {
                    setHeld(result);
                }

                setLoading(false);
            }
        };

        void run();

        return () => {
            active = false;
        };
    }, [key, online]);

    const total = useMemo(() => {
        const nativePrice = held.prices[nativeId] ?? 0;

        let sum = Number(nativeFormatted) * nativePrice;

        for (const item of tokens) {
            sum += Number(item.formatted) * (held.prices[getTokenCoinId(network.chainId, item.token.address, item.token.coinId)] ?? 0);
        }

        return Number.isFinite(sum) ? sum : 0;
    }, [held, nativeId, network.chainId, nativeFormatted, tokens]);

    return { at: held.at, loading, prices: held.prices, total };
};
