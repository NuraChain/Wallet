import config from '../config';
import { getValue, setValue } from '../utility/storage';
import type { Network } from '../type/network';

export const defaultNetworks: Network[] = config.networks;

export const nuraChainId = defaultNetworks[0].chainId;

let customNetworks: Network[] = [],
    networkCurrentId: string = defaultNetworks[0].id,
    networkRevision = 0;

export const getNetworkRevision = () => networkRevision;

export const getNetworks = () => [...defaultNetworks, ...customNetworks];

export const getNetwork = () => getNetworks().find((item) => item.id === networkCurrentId) ?? defaultNetworks[0];

export const getExplorerApi = (network: Network) => {
    const guessed = network.explorerUrl.length === 0 ? '' : `${network.explorerUrl.replace(/\/+$/u, '')}/api`,
        base = network.explorerApi !== undefined && network.explorerApi.length > 0 ? network.explorerApi : guessed;

    if (base.length === 0 || network.explorerKey === undefined || network.explorerKey.length === 0) {
        return base;
    }

    return `${base}${base.includes('?') ? '&' : '?'}apikey=${encodeURIComponent(network.explorerKey)}`;
};

const persistCustom = async () => {
    await setValue('App.Networks', JSON.stringify(customNetworks));
};

export const setNetwork = async (id: string) => {
    if (!getNetworks().some((item) => item.id === id)) {
        return;
    }

    networkCurrentId = id;

    await setValue('App.Network', id);
};

export const addNetwork = async (input: Omit<Network, 'id' | 'custom'>) => {
    const network: Network = { ...input, custom: true, id: `custom-${input.chainId}` };

    customNetworks = [...customNetworks.filter((item) => item.id !== network.id), network];

    networkRevision += 1;

    await persistCustom();

    await setNetwork(network.id);

    return network;
};

export const removeNetwork = async (id: string) => {
    const target = customNetworks.find((item) => item.id === id);

    if (target === undefined) {
        return;
    }

    customNetworks = customNetworks.filter((item) => item.id !== id);

    networkRevision += 1;

    await persistCustom();

    if (networkCurrentId === id) {
        await setNetwork(defaultNetworks[0].id);
    }
};

export const initNetwork = async () => {
    const unreadable = Symbol('unreadable'),
        storedNetworks = await getValue('App.Networks').catch(() => unreadable);

    // Nothing stored is the built-ins alone, which drops a deleted wallet's networks; a failed read keeps what is held.
    if (storedNetworks === undefined && customNetworks.length > 0) {
        customNetworks = [];

        networkRevision += 1;
    }

    if (typeof storedNetworks === 'string') {
        try {
            // oxlint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
            const parsed = JSON.parse(storedNetworks) as Network[];

            if (Array.isArray(parsed)) {
                customNetworks = parsed
                    .filter((item) => typeof item.id === 'string' && typeof item.chainId === 'number' && typeof item.rpcUrl === 'string')
                    .map((item) =>
                        Object.assign(item, {
                            rpcBackups: Array.isArray(item.rpcBackups)
                                ? item.rpcBackups.filter((url): url is string => typeof url === 'string' && url.length > 0)
                                : []
                        })
                    );
            }
        } catch {
            customNetworks = [];
        }
    }

    const storedCurrent = await getValue('App.Network').catch(() => unreadable);

    if (typeof storedCurrent === 'string' && getNetworks().some((item) => item.id === storedCurrent)) {
        networkCurrentId = storedCurrent;
    } else if (storedCurrent === undefined) {
        networkCurrentId = defaultNetworks[0].id;
    }
};
