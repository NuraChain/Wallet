import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';

import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const host = process.env.TAURI_DEV_HOST;

const icon = `data:image/png;base64,${readFileSync('src/assets/image/logo.png').toString('base64')}`;

/**
 * The app's one version, read from Cargo.toml's first `version` line: dependencies declare theirs as
 * `name = { version = ... }`, which does not start a line. The extension's build reads it from here too.
 */
export const appVersion = /^version\s*=\s*"(?<semver>[^"]+)"/mu.exec(readFileSync('src-tauri/Cargo.toml', 'utf8'))?.groups?.semver ?? '0.0.0';

export default defineConfig(() => ({
    root: 'src',
    envDir: '..',
    cacheDir: '../node_modules/.vite',
    clearScreen: false,

    define: {
        __APP_ICON__: JSON.stringify(icon),
        __APP_VERSION__: JSON.stringify(appVersion)
    },

    resolve: {
        alias: {
            '#platform-impl': fileURLToPath(new URL('src/platform/tauri.ts', import.meta.url))
        }
    },

    plugins: [react(), tailwind()],

    build: {
        outDir: '../.dist',
        emptyOutDir: true,
        chunkSizeWarningLimit: 1024
    },

    server: {
        port: 1420,
        strictPort: true,
        host: host || false,
        hmr: host
            ? {
                  protocol: 'ws',
                  host,
                  port: 1421
              }
            : undefined,
        watch: {
            ignored: ['**/.dist/**', '**/src-tauri/**']
        }
    }
}));
