import config from '../../config';
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { Ellipsis, House, RotateCw, Search, TriangleAlert, Wallet } from 'lucide-react';
import { AnimatePresence } from 'motion/react';

import WebFrame, { WebCard } from '../../ui/webview';
import DashboardBrowserStart from './dashboard.browser.start';
import DashboardBrowserSettings from './dashboard.browser.settings';

import { useBack } from '../../hook/back';
import { useTint } from '../../hook/tint';
import { GlassBar, GlassButton, GlassField, GlassLens, GlassStage } from '../../ui/glass';

import { T } from '../../utility/language';
import { imageCache } from '../../core/image';
import { clearSiteIcons } from '../../core/site.icon';
import { getConnections } from '../../core/dapp';
import { disconnectAllDapps } from '../../core/dapp.rpc';
import { dappIdentity, dappScript } from '../../core/dapp.script';
import { setPresenceSite, watchPresencePage } from '../../core/presence';
import {
    atBrowserStart,
    forgetBrowserHistory,
    frameLabel,
    getBrowserFavorites,
    getBrowserView,
    getNativeBrowser,
    getNativeTab,
    nativeHoldsTabs,
    onNativeBrowserState,
    originOf,
    setBrowserFavorites,
    setBrowserView,
    showSiteTheme,
    watchLabel
} from '../../core/browser';
import { getPlatform } from '../../utility/platform';
import { inkOn } from '../../utility/color';
import { useHasStatusBar } from '../../hook/platform';
import type { Network } from '../../type/network';
import type { BrowserFavorite, BrowserState, BrowserTab, BrowserView } from '../../type/browser';
import Text from '../../ui/text';

// Only where a page stays loaded while hidden: desktop's child webviews and Android's bridge that holds several tabs.
const keepsPages = () => nativeHoldsTabs() || (getNativeBrowser() === undefined && ['windows', 'macos', 'linux'].includes(getPlatform())),
    toUrl = (value: string) => {
        const trimmed = value.trim();

        if (trimmed.length === 0) {
            return '';
        }

        if (/^https?:\/\//iu.test(trimmed)) {
            return trimmed;
        }

        if (/^[^\s/]+\.[^\s]{2,}/u.test(trimmed)) {
            return `https://${trimmed}`;
        }

        return `${config.searchUrl}${encodeURIComponent(trimmed)}`;
    };

export default function DashboardBrowser({
    network,
    inView,
    enabled,
    request,
    ticket,
    searchPress,
    onPage,
    onExit
}: {
    network: Network;
    /** Stays true under a dialog, which turns only `enabled` off. */
    inView: boolean;
    enabled: boolean;
    request: string;
    ticket: number;
    /** A counter, bumped per press of the nav bar's search: the address field takes the focus. */
    searchPress: number;
    /** Whether a page is open, rather than the start page. */
    onPage: (open: boolean) => void;
    onExit: () => void;
}) {
    const [settings, setSettings] = useState(false),
        [view, setView] = useState<BrowserView>('mobile'),
        [favorites, setFavorites] = useState<BrowserFavorite[]>([]),
        [icons, setIcons] = useState({ blocked: 0, bytes: 0, count: 0 }),
        [connections, setConnections] = useState(0),
        // A list of one: the frames and the native bridges are addressed by tab.
        [tabs, setTabs] = useState<BrowserTab[]>([{ draft: '', entries: [], home: false, id: 1, index: -1, reload: 0 }]),
        active = tabs[0].id,
        [seenSearch, setSeenSearch] = useState(searchPress),
        [focusing, setFocusing] = useState(0),
        addressRef = useRef<HTMLInputElement>(null),
        [live, setLive] = useState<Map<number, BrowserState>>(new Map()),
        [notice, setNotice] = useState<Map<number, string>>(new Map()),
        hasStatusBar = useHasStatusBar(),
        tab = tabs.find((item) => item.id === active) ?? tabs[0],
        current = tab.index < 0 ? '' : tab.entries[tab.index],
        start = atBrowserStart(tab),
        state = live.get(tab.id),
        native = getNativeBrowser() !== undefined;

    if (searchPress !== seenSearch) {
        setSeenSearch(searchPress);

        setFocusing((value) => value + 1);
    }

    // After the commit that lifts `inert` off this tab; `preventScroll`, or the clipped track scrolls to the field and shows the wrong tab.
    useEffect(() => {
        if (focusing > 0) {
            addressRef.current?.focus({ preventScroll: true });
            addressRef.current?.select();
        }
    }, [focusing]);

    useEffect(() => {
        onPage(!start);
    }, [onPage, start]);

    // A link followed inside the page is reported by the native view, not entered here.
    const page = start ? '' : (state?.url ?? '') || current;

    useEffect(() => {
        setPresenceSite(page);
    }, [page]);

    // Cleared only on the way out, so a game's page and the table it leads to are seen one after the other.
    useEffect(
        () => () => {
            setPresenceSite('');
        },
        []
    );

    useEffect(() => {
        if (native || start || !inView) {
            return;
        }

        return watchPresencePage(frameLabel(tab.id));
    }, [native, start, inView, tab.id, page]);

    // Phones only: the header and status bar wear the site's colour while this tab shows it.
    useEffect(() => {
        showSiteTheme(hasStatusBar && inView && !start ? frameLabel(tab.id) : '');

        return () => {
            showSiteTheme('');
        };
    }, [hasStatusBar, inView, start, tab.id]);

    const script = useMemo(() => dappScript(dappIdentity(network.chainId, 'native')), [network.chainId]);

    useEffect(() => {
        getNativeBrowser()?.setDappScript?.(script);
    }, [script]);

    const tint = useTint(),
        // Light ink is wanted on a dark tint, which is the glass's dark theme.
        onTint = tint.length > 0 ? inkOn(tint) : undefined,
        barTheme = onTint === undefined ? undefined : { dark: 'light' as const, light: 'dark' as const }[onTint],
        insecure = current.startsWith('http://'),
        canBack = tab.home || (native ? state?.canBack === true : tab.index >= 0),
        canForward = native ? state?.canForward === true : tab.index < tab.entries.length - 1,
        patch = (id: number, change: (item: BrowserTab) => BrowserTab) => {
            setTabs((list) => list.map((item) => (item.id === id ? change(item) : item)));
        };

    useEffect(
        () =>
            onNativeBrowserState((update) => {
                const target = update.id === undefined ? active : tabs.find((item) => frameLabel(item.id) === update.id)?.id;

                if (target === undefined) {
                    return;
                }

                setLive((map) => new Map(map).set(target, update));

                if (update.url.length > 0) {
                    patch(target, (item) => ({ ...item, draft: update.url }));
                }
            }),
        [tabs, active]
    );

    useEffect(() => {
        const load = async () => {
            setView(await getBrowserView());
            setFavorites(await getBrowserFavorites());
        };

        void load();

        void forgetBrowserHistory();
    }, []);

    useEffect(() => {
        if (!settings) {
            return;
        }

        void imageCache.getCacheSize('unknown').then(setIcons);

        // oxlint-disable-next-line react/set-state-in-effect -- The counts are read as the menu opens; nothing announces a change to them.
        setConnections(getConnections().length);
    }, [settings]);

    const onOpen = (value: string) => {
        const url = toUrl(value);

        if (url.length === 0) {
            return;
        }

        patch(active, (item) => {
            const next = [...item.entries.slice(0, item.index + 1), url];

            return { ...item, draft: url, entries: next, home: false, index: next.length - 1 };
        });

        setNotice((map) => new Map(map).set(active, ''));
    };

    const onRequest = useEffectEvent(onOpen);

    useEffect(() => {
        if (ticket > 0 && request.length > 0) {
            // oxlint-disable-next-line react/set-state-in-effect -- Opening the page asked for is what this effect is for.
            onRequest(request);
        }
    }, [ticket, request]);

    const onStep = (offset: number) => {
            if (tab.home && offset < 0) {
                patch(active, (item) => ({ ...item, home: false }));

                return;
            }

            const bridge = getNativeTab(frameLabel(active));

            if (bridge !== undefined) {
                if (offset < 0) {
                    bridge.back();
                } else {
                    bridge.forward();
                }

                return;
            }

            const next = tab.index + offset;

            if (next < 0 || next >= tab.entries.length) {
                return;
            }

            patch(active, (item) => ({ ...item, draft: item.entries[next], home: false, index: next }));
        },
        onHome = () => {
            patch(active, (item) => ({ ...item, home: true }));
        };

    // Back through the page's history, and out of the browser at its first page.
    useBack(() => {
        if (!inView) {
            return false;
        }

        if (canBack) {
            onStep(-1);
        } else {
            onExit();
        }

        return true;
    });

    const onView = (chosen: BrowserView) => {
            setView(chosen);

            void setBrowserView(chosen);
        },
        onClearCache = () => {
            const run = async () => {
                clearSiteIcons();

                await imageCache.clearKind('unknown');

                setIcons(await imageCache.getCacheSize('unknown'));
            };

            void run();
        },
        onDisconnect = () => {
            const run = async () => {
                await disconnectAllDapps();

                setConnections(0);
            };

            void run();
        },
        onFavorites = (next: BrowserFavorite[]) => {
            setFavorites(next);

            void setBrowserFavorites(next);
        },
        onFavoriteSave = (item: BrowserFavorite) => {
            onFavorites(favorites.some((held) => held.id === item.id) ? favorites.map((held) => (held.id === item.id ? item : held)) : [...favorites, item]);
        },
        onFavoriteRemove = (id: string) => {
            onFavorites(favorites.filter((item) => item.id !== id));
        },
        // A favourite allowed to notify stays loaded out of sight, so its notifications arrive without opening it. Not while the
        // tab in front shows it: two copies of one site would share its session, and the gap between notifications drops one.
        frontOrigin = start ? '' : originOf(current),
        watched = keepsPages() ? favorites.filter((item) => item.notifications === true && originOf(item.url) !== frontOrigin) : [];

    return (
        <GlassStage tint={tint.length > 0 ? tint : undefined}>
            <GlassBar theme={barTheme}>
                {/* Home from a page; on the start page, which is home already, the way back to the wallet. */}
                <GlassButton
                    title={start ? T('Dashboard.Browser.Exit') : T('Dashboard.Browser.Home')}
                    onClick={start ? onExit : onHome}
                    icon={start ? <Wallet /> : <House />}
                />

                {!start && insecure && (
                    <GlassLens tone='error'>
                        <TriangleAlert size={18} />

                        <Text as='span' variant='plain' srOnly text={T('Dashboard.Browser.Insecure')} />
                    </GlassLens>
                )}

                <GlassField
                    ref={addressRef}
                    dir={tab.draft.length > 0 ? 'ltr' : undefined}
                    value={tab.draft}
                    placeholder={T('Dashboard.Browser.Placeholder')}
                    icon={start ? <Search /> : undefined}
                    onValue={(value) => {
                        patch(active, (item) => ({ ...item, draft: value }));
                    }}
                    onEnter={() => {
                        onOpen(tab.draft);
                    }}
                    trailing={
                        start ? undefined : (
                            <GlassButton
                                size='sm'
                                title={T('Dashboard.Browser.Reload')}
                                onClick={() => {
                                    patch(active, (item) => ({ ...item, home: false, reload: item.reload + 1 }));
                                }}
                                icon={<RotateCw className={state?.loading === true ? 'animate-spin' : undefined} />}
                            />
                        )
                    }
                />

                <GlassButton
                    title={T('Dashboard.Browser.More')}
                    onClick={() => {
                        setSettings(true);
                    }}
                    icon={<Ellipsis />}
                />
            </GlassBar>

            <WebCard>
                {tabs.map((item) => {
                    const front = item.id === active,
                        shown = front && !atBrowserStart(item);

                    return (
                        <WebFrame
                            key={item.id}
                            url={item.index < 0 ? '' : item.entries[item.index]}
                            label={frameLabel(item.id)}
                            enabled={enabled && shown && !settings}
                            desktop={view === 'desktop'}
                            reload={item.reload}
                            script={script}
                            title={T('Dashboard.Browser.Title')}
                            onFallback={(value) => {
                                setNotice((map) => new Map(map).set(item.id, value));
                            }}
                            front={front}
                        >
                            {front && !shown ? (
                                <DashboardBrowserStart
                                    favorites={favorites}
                                    notice={notice.get(item.id) ?? ''}
                                    onOpen={onOpen}
                                    onFavoriteSave={onFavoriteSave}
                                    onFavoriteRemove={onFavoriteRemove}
                                />
                            ) : undefined}
                        </WebFrame>
                    );
                })}

                {watched.map((item) => (
                    <WebFrame
                        key={item.id}
                        url={item.url}
                        label={watchLabel(item.id)}
                        enabled={false}
                        desktop={view === 'desktop'}
                        script={script}
                        front={false}
                    />
                ))}
            </WebCard>

            <AnimatePresence>
                {settings && (
                    <DashboardBrowserSettings
                        key='browser-settings'
                        view={view}
                        icons={icons.count}
                        blocked={icons.blocked}
                        iconBytes={icons.bytes}
                        connections={connections}
                        onView={onView}
                        onClearCache={onClearCache}
                        onDisconnect={onDisconnect}
                        page={{
                            canBack,
                            canForward: !start && canForward,
                            onBack: () => {
                                setSettings(false);
                                onStep(-1);
                            },
                            onForward: () => {
                                setSettings(false);
                                onStep(1);
                            }
                        }}
                        onClose={() => {
                            setSettings(false);
                        }}
                    />
                )}
            </AnimatePresence>
        </GlassStage>
    );
}
