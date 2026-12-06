import type { BrowserFavorite } from './type/browser';
import type { Network } from './type/network';
import type { SwapAsset } from './type/swap';

/** The app's fixed addresses in one place. They are built in, not read at run time, so a change needs a rebuild. */

const favorites: BrowserFavorite[] = [
        { id: 'baziche', name: 'BaziChe', url: 'https://baziche.com' },
        { id: 'google', name: 'Google', url: 'https://www.google.com' },
        { id: 'swap', name: 'Swap', url: 'https://swap.nurachain.net' },
        { id: 'discord', name: 'Discord', url: 'https://discord.gg/vxyzMY8yFy' }
    ],
    /** Nura Chain stays first: its chain id is read from here. */
    networks: Network[] = [
        {
            chainId: 1020,
            coin: 'Nura Coin',
            custom: false,
            decimals: 18,
            explorerApi: 'https://explorer.nurachain.net/api',
            explorerUrl: 'https://explorer.nurachain.net',
            id: 'nura',
            name: 'Nura Chain',
            rpcUrl: 'https://rpc.nurachain.net',
            symbol: 'Nura'
        },
        {
            chainId: 1,
            custom: false,
            decimals: 18,
            explorerApi: 'https://eth.blockscout.com/api',
            explorerUrl: 'https://etherscan.io',
            id: 'ethereum',
            name: 'Ethereum',
            rpcBackups: ['https://eth.drpc.org', 'https://cloudflare-eth.com', 'https://eth.llamarpc.com', 'https://rpc.ankr.com/eth'],
            rpcUrl: 'https://ethereum.publicnode.com',
            symbol: 'ETH'
        },
        {
            chainId: 56,
            custom: false,
            decimals: 18,
            explorerApi: 'https://api.etherscan.io/v2/api?chainid=56',
            explorerUrl: 'https://bscscan.com',
            id: 'bnb',
            name: 'BNB Smart Chain',
            rpcBackups: ['https://bsc-rpc.publicnode.com', 'https://bsc.publicnode.com'],
            rpcUrl: 'https://bsc-dataseed.binance.org',
            symbol: 'BNB'
        }
    ],
    /* swap.nurachain.net's Uniswap V3 deployment, from its /api/market/deployment. Pinned rather than fetched: the router is what a token's
   spending is approved to, so an endpoint that changed it would be handing out the user's tokens. */
    swapTokens: SwapAsset[] = [
        { address: '0x14Bd67b20d4CA05677B311830F85A2DFAE579eD2', decimals: 18, name: 'Wrapped NURA', symbol: 'WNURA' },
        { address: '0xeAF3361a86C22e9691283A30338b57cA95567207', decimals: 18, name: 'Bridge USDT', symbol: 'USDT' },
        { address: '0x5891B71b6e18fB8A7d770f65A9060F76C7d2a166', decimals: 18, name: 'Bridge BTC', symbol: 'BTC' },
        { address: '0x4BEf1c404e6BdE102d9FCeca678BD7471f3Fd0ba', decimals: 18, name: 'Bridge ETH', symbol: 'ETH' },
        { address: '0x578fACf1f6d7de0E78D59f405C2A53f387d94E93', decimals: 18, name: 'Bridge BNB', symbol: 'BNB' }
    ];

const config = {
    assets: {
        nura: 'https://raw.githubusercontent.com/NuraChain/Asset/refs/heads/main',
        trustWallet: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains'
    },
    /* Rich Presence through the Discord app on the desktop and on Android. The id is the application's on the Discord Developer Portal, where the
       image is uploaded under `largeImage` as a Rich Presence art asset; left empty, Discord is never contacted. Discord on a phone draws no
       image for an uploaded asset's key, so Android is handed the wallet's own mark by its address under `largeImageAddress` instead. */
    discord: {
        appId: '1566529215103373532',
        buttons: [
            { label: 'Baziche', url: 'https://baziche.com' },
            { label: 'Discord', url: 'https://discord.gg/WKJxPpz9nV' }
        ],
        largeImage: 'nura_wallet',
        largeImageAddress: 'https://raw.githubusercontent.com/NuraChain/Wallet/master/src-tauri/icons/icon.png',
        largeText: 'Nura Wallet'
    },
    favorites,
    networks,
    price: {
        coingecko: 'https://api.coingecko.com/api/v3/simple/price',
        market: 'https://swap.nurachain.net/api/market/tokens'
    },
    redeemShop: 'https://ashbringer.org',
    searchUrl: 'https://duckduckgo.com/?q=',
    swap: {
        chainId: networks[0].chainId,
        factory: '0x38f606fd69dEF1F3F6C3E70290f48BF885a7776a',
        fees: [100, 500, 3000, 10_000],
        quoter: '0x692420a1bba97c2953bE5255436c59a555C6c2CE',
        router: '0x60126ad5df6eFcb8f744063b10f5B881886629d0',
        tokens: swapTokens,
        wnura: '0x14Bd67b20d4CA05677B311830F85A2DFAE579eD2'
    }
};

export default config;
