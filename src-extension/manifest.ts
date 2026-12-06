import type { Target } from '../src/type/extension.ts';

const isChromium = (target: Target) => target === 'chrome' || target === 'edge',
    // Only what the app ships with; user-added RPCs fall under the optional wildcard, keeping the install prompt small.
    knownHosts = [
        'https://rpc.nurachain.net/*',
        'https://explorer.nurachain.net/*',
        'https://ethereum.publicnode.com/*',
        'https://eth.drpc.org/*',
        'https://cloudflare-eth.com/*',
        'https://eth.llamarpc.com/*',
        'https://rpc.ankr.com/*',
        'https://bsc-dataseed.binance.org/*',
        'https://bsc-rpc.publicnode.com/*',
        'https://bsc.publicnode.com/*',
        'https://api.coingecko.com/*',
        'https://api.etherscan.io/*',
        'https://bscscan.com/*',
        'https://eth.blockscout.com/*',
        'https://raw.githubusercontent.com/*',
        'https://ashbringer.org/*'
    ],
    pages = ['http://*/*', 'https://*/*'],
    icons = { 128: 'icon/128.png', 16: 'icon/16.png', 32: 'icon/32.png', 48: 'icon/48.png' },
    // default-src stays exactly 'self'. 'wasm-unsafe-eval' is required: hash-wasm compiles the Argon2id that unlocks the vault.
    policy = [
        "default-src 'self'",
        "script-src 'self' 'wasm-unsafe-eval'",
        "object-src 'self'",
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: blob: https:",
        "font-src 'self' data:",
        "connect-src 'self' https: wss: http://localhost:* http://127.0.0.1:*",
        "frame-ancestors 'none'",
        "base-uri 'none'",
        "form-action 'none'"
    ].join('; '),
    // world: 'MAIN' for Chromium only: an older engine ignores the key, not the entry, and runs the provider isolated.
    contentScripts = (target: Target) => {
        const relay = {
            all_frames: true,
            js: ['content.js'],
            match_about_blank: true,
            matches: pages,
            run_at: 'document_start',
            world: 'ISOLATED'
        };

        if (!isChromium(target)) {
            return [relay];
        }

        return [{ ...relay, js: ['inpage.js'], world: 'MAIN' }, relay];
    },
    // Stores accept only one to four dot-separated integers; the full string goes in version_name.
    storeVersion = (version: string) => version.split(/[-+]/u)[0] ?? '0.0.0';

export const buildManifest = (target: Target, version: string) => ({
    description: 'A self-custodial wallet for Nura Chain, Ethereum and BNB Smart Chain.',
    homepage_url: 'https://nurachain.net',
    manifest_version: 3,
    name: 'Nura Wallet',
    short_name: 'Nura',
    version: storeVersion(version),

    ...(isChromium(target) ? { minimum_chrome_version: '116', version_name: version } : {}),
    ...(target === 'safari' ? { version_name: version } : {}),

    ...(target === 'firefox'
        ? {
              browser_specific_settings: {
                  gecko: {
                      // AMO requires this for new submissions; addresses go to third-party RPC and price endpoints.
                      data_collection_permissions: {
                          optional: ['websiteActivity'],
                          required: ['financialAndPaymentInfo']
                      },

                      id: 'wallet@nurachain.net',

                      // data_collection_permissions needs Firefox 140 on desktop, 142 on Android.
                      strict_min_version: '142.0'
                  }
              }
          }
        : {}),

    // No popup where a dock exists: a popup closes as soon as the page behind it is clicked.
    action: {
        default_icon: icons,
        default_title: 'Nura Wallet',
        ...(target === 'safari' ? { default_popup: 'popup.html' } : {})
    },

    icons,

    ...(isChromium(target) ? { side_panel: { default_path: 'sidepanel.html' } } : {}),

    ...(target === 'firefox'
        ? {
              sidebar_action: {
                  default_icon: icons,
                  default_panel: 'sidepanel.html',
                  default_title: 'Nura Wallet',
                  open_at_install: false
              }
          }
        : {}),

    // Firefox has no extension service workers, only an event page; type: module keeps top-level await on both.
    background: target === 'firefox' ? { scripts: ['background.js'], type: 'module' } : { service_worker: 'background.js', type: 'module' },

    content_scripts: contentScripts(target),

    content_security_policy: { extension_pages: policy },

    host_permissions: knownHosts,

    optional_host_permissions: pages,

    permissions: ['storage', 'alarms', ...(isChromium(target) ? ['sidePanel'] : []), ...(target === 'safari' ? [] : ['contextMenus'])],

    web_accessible_resources: [
        {
            matches: pages,
            resources: ['inpage.js'],
            ...(isChromium(target) ? { use_dynamic_url: true } : {})
        }
    ]
});
