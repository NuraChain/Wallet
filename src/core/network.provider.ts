import { FallbackProvider, JsonRpcProvider } from 'ethers';
import type { AbstractProvider } from 'ethers';

import { getNetwork, getNetworkRevision } from './network';

let providerCache: { id: string; revision: number; provider: AbstractProvider } | undefined;

export const getProvider = () => {
    const network = getNetwork(),
        revision = getNetworkRevision();

    if (providerCache?.id === network.id && providerCache.revision === revision) {
        return providerCache.provider;
    }

    const endpoints = [network.rpcUrl, ...(network.rpcBackups ?? [])].map((url) => url.trim()).filter((url) => url.length > 0),
        single = (url: string) => new JsonRpcProvider(url, network.chainId, { staticNetwork: true }),
        provider: AbstractProvider =
            endpoints.length > 1
                ? new FallbackProvider(
                      endpoints.map((url, index) => ({ priority: index + 1, provider: single(url), stallTimeout: 1500, weight: 1 })),
                      network.chainId,
                      { quorum: 1 }
                  )
                : single(endpoints[0] ?? network.rpcUrl);

    providerCache = { id: network.id, provider, revision };

    return provider;
};
