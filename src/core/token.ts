import { Contract, formatUnits, getAddress, isAddress } from 'ethers';

import { httpRequest } from './request';
import { getProvider } from './network.provider';
import { getExplorerApi, nuraChainId } from './network';
import { getValue, setValue } from '../utility/storage';
import type { Network } from '../type/network';
import type { HiddenMap, Token, TokenBalance, TokenMap } from '../type/token';

export const erc20Abi = [
    'function balanceOf(address owner) view returns (uint256)',
    'function decimals() view returns (uint8)',
    'function symbol() view returns (string)',
    'function name() view returns (string)'
];

const knownTokens: Record<number, Token[] | undefined> = {
        1: [
            { address: '0xdAC17F958D2ee523a2206206994597C13D831ec7', coinId: 'tether', decimals: 6, name: 'Tether USD', symbol: 'USDT' },
            { address: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48', coinId: 'usd-coin', decimals: 6, name: 'USD Coin', symbol: 'USDC' },
            { address: '0x6B175474E89094C44Da98b954EedeAC495271d0F', coinId: 'dai', decimals: 18, name: 'Dai Stablecoin', symbol: 'DAI' },
            { address: '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2', coinId: 'weth', decimals: 18, name: 'Wrapped Ether', symbol: 'WETH' }
        ],
        56: [
            { address: '0x55d398326f99059fF775485246999027B3197955', coinId: 'tether', decimals: 18, name: 'Tether USD', symbol: 'USDT' },
            { address: '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d', coinId: 'usd-coin', decimals: 18, name: 'USD Coin', symbol: 'USDC' },
            { address: '0xe9e7CEA3DedcA5984780Bafc599bD69ADd087D56', coinId: 'binance-usd', decimals: 18, name: 'Binance USD', symbol: 'BUSD' },
            { address: '0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c', coinId: 'wbnb', decimals: 18, name: 'Wrapped BNB', symbol: 'WBNB' }
        ]
    },
    nativeMirrors: Record<number, string | undefined> = { [nuraChainId]: '0x0000000000000000000000000000000000000900' },
    isNativeMirror = (chainId: number, address: string) => nativeMirrors[chainId] === address.toLowerCase(),
    getCoinId = (chainId: number, address: string) => knownTokens[chainId]?.find((item) => item.address.toLowerCase() === address.toLowerCase())?.coinId ?? '';

export const loadTokens = async (): Promise<TokenMap> => {
    const stored = await getValue('Wallet.Tokens');

    if (stored === undefined || stored.length === 0) {
        return {};
    }

    const tokens: TokenMap = {};

    try {
        const parsed: unknown = JSON.parse(stored);

        if (typeof parsed !== 'object' || parsed === null) {
            return {};
        }

        for (const [chain, list] of Object.entries<unknown>({ ...parsed })) {
            const chainId = Number(chain);

            if (Number.isInteger(chainId) && Array.isArray(list)) {
                // oxlint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
                const entries = list.filter(
                    (item): item is Token =>
                        typeof item === 'object' &&
                        item !== null &&
                        typeof (item as Token).address === 'string' &&
                        typeof (item as Token).decimals === 'number' &&
                        !isNativeMirror(chainId, (item as Token).address)
                );

                if (entries.length > 0) {
                    tokens[chainId] = entries;
                }
            }
        }
    } catch {
        return {};
    }

    return tokens;
};

export const saveTokens = async (tokens: TokenMap) => {
    await setValue('Wallet.Tokens', JSON.stringify(tokens));
};

export const loadHiddenTokens = async (): Promise<HiddenMap> => {
    const stored = await getValue('Wallet.TokensHidden');

    if (stored === undefined || stored.length === 0) {
        return {};
    }

    const hidden: HiddenMap = {};

    try {
        const parsed: unknown = JSON.parse(stored);

        if (typeof parsed !== 'object' || parsed === null) {
            return {};
        }

        for (const [chain, list] of Object.entries<unknown>({ ...parsed })) {
            const chainId = Number(chain);

            if (Number.isInteger(chainId) && Array.isArray(list)) {
                const entries = list.filter((item): item is string => typeof item === 'string' && isAddress(item)).map((item) => item.toLowerCase());

                if (entries.length > 0) {
                    hidden[chainId] = entries;
                }
            }
        }
    } catch {
        return {};
    }

    return hidden;
};

export const saveHiddenTokens = async (hidden: HiddenMap) => {
    await setValue('Wallet.TokensHidden', JSON.stringify(hidden));
};

export const hideToken = (hidden: HiddenMap, chainId: number, address: string): HiddenMap => {
    const entry = address.toLowerCase(),
        list = hidden[chainId] ?? [];

    return list.includes(entry) ? hidden : { ...hidden, [chainId]: [...list, entry] };
};

export const unhideToken = (hidden: HiddenMap, chainId: number, address: string): HiddenMap => {
    const entry = address.toLowerCase(),
        list = hidden[chainId] ?? [];

    return list.includes(entry) ? { ...hidden, [chainId]: list.filter((item) => item !== entry) } : hidden;
};

export const readToken = async (chainId: number, address: string): Promise<Token> => {
    if (!isAddress(address)) {
        throw new Error('invalid contract address');
    }

    if (isNativeMirror(chainId, address)) {
        throw new Error('contract mirrors the native coin');
    }

    const contract = new Contract(getAddress(address), erc20Abi, getProvider()),
        // oxlint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
        symbol = (await contract.symbol()) as string,
        // oxlint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
        decimals = Number((await contract.decimals()) as bigint | number),
        name = await contract
            .name()
            .then((value: unknown) => (typeof value === 'string' && value.length > 0 ? value : symbol))
            .catch(() => symbol);

    if (typeof symbol !== 'string' || symbol.length === 0 || !Number.isInteger(decimals)) {
        throw new Error('contract is not an ERC20 token');
    }

    return { address: getAddress(address), coinId: getCoinId(chainId, address), decimals, name, symbol };
};

interface ExplorerToken {
    contractAddress?: unknown;
    balance?: unknown;
    name?: unknown;
    symbol?: unknown;
    decimals?: unknown;
    tokenName?: unknown;
    tokenSymbol?: unknown;
    tokenDecimal?: unknown;
    type?: unknown;
}

const readText = (first: unknown, second: unknown) => {
        if (typeof first === 'string' && first.length > 0) {
            return first;
        }

        return typeof second === 'string' ? second : '';
    },
    discoverLimit = 40,
    readExplorerTokens = async (api: string, action: string, address: string): Promise<ExplorerToken[]> => {
        const query = `module=account&action=${action}&address=${encodeURIComponent(address)}&page=1&offset=100&sort=desc`;

        try {
            const response = await httpRequest(`${api}${api.includes('?') ? '&' : '?'}${query}`);

            if (!response.ok) {
                return [];
            }

            // oxlint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
            const parsed = (await response.json()) as { result?: unknown };

            // oxlint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
            return Array.isArray(parsed.result) ? (parsed.result as ExplorerToken[]) : [];
        } catch {
            return [];
        }
    };

export const readTokenBalances = async (address: string, tokens: Token[]): Promise<TokenBalance[]> => {
    const provider = getProvider();

    let failures = 0;

    const reads = tokens.map(async (token): Promise<TokenBalance> => {
            try {
                const contract = new Contract(token.address, erc20Abi, provider),
                    // oxlint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
                    value = (await contract.balanceOf(getAddress(address))) as bigint;

                return { formatted: formatUnits(value, token.decimals), token, value };
            } catch {
                failures += 1;

                return { formatted: '0', token, value: 0n };
            }
        }),
        balances = await Promise.all(reads);

    if (tokens.length > 0 && failures === tokens.length) {
        throw new Error('no token balance could be read');
    }

    return balances;
};

export const discoverTokens = async (address: string, network: Network, known: Token[], hidden: string[] = []): Promise<Token[]> => {
    const api = getExplorerApi(network),
        rows = api.length === 0 ? [] : await readExplorerTokens(api, 'tokenlist', address),
        listed = rows.length > 0 || api.length === 0 ? rows : await readExplorerTokens(api, 'tokentx', address),
        skip = new Set([...known.map((item) => item.address.toLowerCase()), ...hidden.map((item) => item.toLowerCase())]),
        mirror = nativeMirrors[network.chainId];

    if (mirror !== undefined) {
        skip.add(mirror);
    }

    const candidates: Token[] = listed.length > 0 ? [] : (knownTokens[network.chainId] ?? []).filter((item) => !skip.has(item.address.toLowerCase()));

    for (const item of candidates) {
        skip.add(item.address.toLowerCase());
    }

    for (const row of listed) {
        if (typeof row.contractAddress !== 'string' || !isAddress(row.contractAddress)) {
            continue;
        }

        if (typeof row.type === 'string' && row.type.length > 0 && row.type.toUpperCase() !== 'ERC-20') {
            continue;
        }

        const address20 = getAddress(row.contractAddress);

        if (skip.has(address20.toLowerCase())) {
            continue;
        }

        if (typeof row.balance === 'string' && /^\d+$/u.test(row.balance) && BigInt(row.balance) === 0n) {
            continue;
        }

        const symbol = readText(row.symbol, row.tokenSymbol),
            name = readText(row.name, row.tokenName),
            decimals = Number(row.decimals ?? row.tokenDecimal);

        if (symbol.length === 0 || !Number.isInteger(decimals) || decimals < 0 || decimals > 36) {
            continue;
        }

        skip.add(address20.toLowerCase());

        candidates.push({ address: address20, coinId: getCoinId(network.chainId, address20), decimals, name: name.length > 0 ? name : symbol, symbol });

        if (candidates.length >= discoverLimit) {
            break;
        }
    }

    if (candidates.length === 0) {
        return [];
    }

    const balances = await readTokenBalances(address, candidates);

    return balances.filter((item) => item.value > 0n).map((item) => item.token);
};
