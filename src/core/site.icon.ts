import { imageCache } from './image';
import { httpRequest } from './request';
import { clearUnder, prune, readRaw, writeRaw } from './cache.store';

const prefix = 'site-icon/v1/',
    day = 24 * 60 * 60 * 1000,
    lifetime = 7 * day,
    emptyLifetime = day,
    maxHosts = 200,
    maxHtmlBytes = 512 * 1024,
    /** Smaller icons look soft in a 32px slot, so they are only a fallback. */
    usableSize = 32;

interface Found {
    icon: string;
    at: number;
}

const pending = new Map<string, Promise<string>>(),
    originOf = (url: string) => {
        try {
            return new URL(url).origin;
        } catch {
            return '';
        }
    },
    absolute = (href: string, base: string) => {
        try {
            return new URL(href, base).href;
        } catch {
            return '';
        }
    },
    parse = (raw: string): Found | undefined => {
        try {
            // oxlint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
            const parsed = JSON.parse(raw) as Found;

            if (typeof parsed?.icon !== 'string' || typeof parsed.at !== 'number') {
                return undefined;
            }

            return parsed;
        } catch {
            return undefined;
        }
    },
    read = (origin: string) => {
        const raw = readRaw('local', `${prefix}${origin}`);

        return raw === undefined ? undefined : parse(raw);
    },
    write = (origin: string, icon: string) => {
        writeRaw('local', `${prefix}${origin}`, JSON.stringify({ at: Date.now(), icon }));

        prune('local', prefix, maxHosts, (raw) => parse(raw)?.at ?? 0);
    },
    fresh = (held: Found) => Date.now() - held.at < (held.icon.length > 0 ? lifetime : emptyLifetime),
    sizeOf = (sizes: string) => Math.max(0, ...[...sizes.matchAll(/(?<edge>\d+)x\d+/giu)].map((match) => Number(match.groups?.edge ?? 0))),
    /** Smallest size that still reads well first, then anything larger, then the sizes nobody declared. */
    preference = (size: number) => (size >= usableSize ? size : usableSize * 1000 - size),
    declared = async (origin: string) => {
        try {
            const response = await httpRequest(origin, { redirect: 'follow' });

            if (!response.ok || !(response.headers.get('content-type') ?? '').toLowerCase().includes('html')) {
                return [];
            }

            const html = (await response.text()).slice(0, maxHtmlBytes),
                // DOMParser builds an inert document, so a hostile page's markup never runs here.
                parsed = new DOMParser().parseFromString(html, 'text/html'),
                base = response.url.length > 0 ? response.url : origin,
                links = [...parsed.querySelectorAll('link[rel][href]')]
                    .filter((link) => /(?:^|\s)(?:shortcut\s+)?(?:icon|apple-touch-icon)(?:\s|$)/iu.test(link.getAttribute('rel') ?? ''))
                    .map((link) => ({
                        href: absolute(link.getAttribute('href') ?? '', base),
                        rank: preference(sizeOf(link.getAttribute('sizes') ?? ''))
                    }))
                    .filter((item) => item.href.length > 0)
                    .sort((left, right) => left.rank - right.rank);

            return [...new Set(links.map((item) => item.href))];
        } catch {
            return [];
        }
    },
    firstUsable = async (candidates: string[]) => {
        for (const candidate of candidates) {
            // oxlint-disable-next-line no-await-in-loop
            const object = await imageCache.get(candidate, 'unknown');

            if (object.length > 0) {
                return candidate;
            }
        }

        return '';
    },
    discover = async (origin: string) => {
        // /favicon.ico first; the page is read for a declared icon only when that is missing.
        const direct = await firstUsable([`${origin}/favicon.ico`]);

        if (direct.length > 0) {
            return direct;
        }

        return firstUsable(await declared(origin));
    };

/** Resolved once per origin and remembered: the lookup can cost a page fetch, and every favourite and tab asks. */
export const resolveSiteIcon = async (url: string): Promise<string> => {
    const origin = originOf(url);

    if (origin.length === 0) {
        return '';
    }

    const held = read(origin);

    if (held !== undefined && fresh(held)) {
        return held.icon;
    }

    const running = pending.get(origin);

    if (running !== undefined) {
        return running;
    }

    const task = discover(origin)
        .catch(() => '')
        .then((icon) => {
            write(origin, icon);

            return icon;
        })
        .finally(() => {
            pending.delete(origin);
        });

    pending.set(origin, task);

    return task;
};

export const clearSiteIcons = () => {
    pending.clear();

    clearUnder('local', prefix);
};
