import config from '../../config';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, Ellipsis, Lock, RotateCw, Search, TriangleAlert } from 'lucide-react';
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
    addBrowserVisit,
    atBrowserStart,
    clearBrowserHistory,
    frameLabel,
    getBrowserFavorites,
    getBrowserHistory,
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
import type { BrowserFavorite, BrowserState, BrowserTab, BrowserView, BrowserVisit } from '../../type/browser';
import Text from '../../ui/text';
import { LoadStrip } from '../../ui/progress';

// Only where a page stays loaded while hidden: desktop's child webviews and Android's bridge that holds several tabs.
const keepsPages = () => nativeHoldsTabs() || (getNativeBrowser() === undefined && ['windows', 'macos', 'linux'].includes(getPlatform()));

const toUrl = (value: string) => {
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
    fullToggle,
    searchPress,
    onFull,
    onExit
}: {
    network: Network;
    /** Stays true under a dialog, which turns only `enabled` off. */
    inView: boolean;
    enabled: boolean;
    request: string;
    ticket: number;
    /** A counter, bumped per press of the mouse menu's full screen. */
    fullToggle: number;
    /** A counter, bumped per press of the nav bar's search: the address field takes the focus. */
    searchPress: number;
    /** Whether the page is in full screen, or undefined on the start page, where there is none. */
    onFull: (full: boolean | undefined) => void;
    onExit: () => void;
}) {
    const [settings, setSettings] = useState(false);
    const [view, setView] = useState<BrowserView>('mobile');
    const [visits, setVisits] = useState<BrowserVisit[]>([]);
    const [favorites, setFavorites] = useState<BrowserFavorite[]>([]);
    const [icons, setIcons] = useState({ bytes: 0, count: 0, blocked: 0 });
    const [connections, setConnections] = useState(0);
    // A list of one: the frames and the native bridges are addressed by tab.
    const [tabs, setTabs] = useState<BrowserTab[]>([{ id: 1, entries: [], index: -1, draft: '', reload: 0, home: false }]);

    const active = tabs[0].id;

    const [fullMode, setFullMode] = useState(false);
    const [seenToggle, setSeenToggle] = useState(fullToggle);
    const [seenSearch, setSeenSearch] = useState(searchPress);
    const [focusing, setFocusing] = useState(0);

    const addressRef = useRef<HTMLInputElement>(null);

    const [live, setLive] = useState<Map<number, BrowserState>>(new Map());
    const [notice, setNotice] = useState<Map<number, string>>(new Map());

    const hasStatusBar = useHasStatusBar();

    const tab = tabs.find((item) => item.id === active) ?? tabs[0];

    const current = tab.index < 0 ? '' : tab.entries[tab.index];

    const start = atBrowserStart(tab);

    const state = live.get(tab.id);

    const native = getNativeBrowser() !== undefined;

    // Derived, so coming home never leaves a page with no chrome and no way back.
    const full = fullMode && !start;

    if (fullToggle !== seenToggle) {
        setSeenToggle(fullToggle);

        if (!start) {
            setFullMode(!full);
        }
    }

    if (searchPress !== seenSearch) {
        setSeenSearch(searchPress);

        setFullMode(false);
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
        onFull(start ? undefined : full);
    }, [onFull, start, full]);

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
            return undefined;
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

    useEffect(() => {
        if (!full) {
            return undefined;
        }

        const onKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setFullMode(false);
            }
        };

        window.addEventListener('keydown', onKey);

        return () => {
            window.removeEventListener('keydown', onKey);
        };
    }, [full]);

    const script = useMemo(() => dappScript(dappIdentity(network.chainId, 'native')), [network.chainId]);

    useEffect(() => {
        getNativeBrowser()?.setDappScript?.(script);
    }, [script]);

    const tint = useTint();

    // Light ink is wanted on a dark tint, which is the glass's dark theme.
    const onTint = tint.length > 0 ? inkOn(tint) : undefined;

    const barTheme = onTint === undefined ? undefined : { light: 'dark' as const, dark: 'light' as const }[onTint];

    const insecure = current.startsWith('http://');

    const canBack = tab.home || (native ? state?.canBack === true : tab.index >= 0);
    const canForward = native ? state?.canForward === true : tab.index < tab.entries.length - 1;

    const patch = (id: number, change: (item: BrowserTab) => BrowserTab) => {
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
            setVisits(await getBrowserHistory());
            setFavorites(await getBrowserFavorites());
        };

        void load();
    }, []);

    useEffect(() => {
        if (!settings) {
            return;
        }

        void imageCache.getCacheSize('unknown').then(setIcons);

        setConnections(getConnections().length);
    }, [settings]);

    const onOpen = (value: string) => {
        const url = toUrl(value);

        if (url.length === 0) {
            return;
        }

        patch(active, (item) => {
            const next = [...item.entries.slice(0, item.index + 1), url];

            return { ...item, entries: next, index: next.length - 1, draft: url, home: false };
        });

        setNotice((map) => new Map(map).set(active, ''));

        void addBrowserVisit(url).then(setVisits);
    };

    useEffect(() => {
        if (ticket > 0 && request.length > 0) {
            onOpen(request);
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

        patch(active, (item) => ({ ...item, index: next, draft: item.entries[next], home: false }));
    };

    const onHome = () => {
        patch(active, (item) => ({ ...item, home: true }));
    };

    // Out of full screen first, then back through the page's history, and out of the browser at its first page.
    useBack(() => {
        if (!inView) {
            return false;
        }

        if (full) {
            setFullMode(false);
        } else if (canBack) {
            onStep(-1);
        } else {
            onExit();
        }

        return true;
    });

    const onView = (chosen: BrowserView) => {
        setView(chosen);

        void setBrowserView(chosen);
    };

    const onClearCache = () => {
        const run = async () => {
            clearSiteIcons();

            await imageCache.clearKind('unknown');

            setIcons(await imageCache.getCacheSize('unknown'));
        };

        void run();
    };

    const onClear = () => {
        const run = async () => {
            setVisits([]);

            await clearBrowserHistory();

            setIcons(await imageCache.getCacheSize('unknown'));
        };

        void run();
    };

    const onDisconnect = () => {
        const run = async () => {
            await disconnectAllDapps();

            setConnections(0);
        };

        void run();
    };

    const onFavorites = (next: BrowserFavorite[]) => {
        setFavorites(next);

        void setBrowserFavorites(next);
    };

    const onFavoriteSave = (item: BrowserFavorite) => {
        onFavorites(favorites.some((held) => held.id === item.id) ? favorites.map((held) => (held.id === item.id ? item : held)) : [...favorites, item]);
    };

    const onFavoriteRemove = (id: string) => {
        onFavorites(favorites.filter((item) => item.id !== id));
    };

    // A favourite allowed to notify stays loaded out of sight, so its notifications arrive without opening it. Not while the
    // tab in front shows it: two copies of one site would share its session, and the gap between notifications drops one.
    const frontOrigin = start ? '' : originOf(current);

    const watched = keepsPages() ? favorites.filter((item) => item.notifications === true && originOf(item.url) !== frontOrigin) : [];

    return (
        <GlassStage tint={tint.length > 0 ? tint : undefined}>
            {!full && (
                <GlassBar theme={barTheme}>
                    <GlassButton
                        title={canBack ? T('Dashboard.Browser.Back') : T('Dashboard.Browser.Exit')}
                        onClick={() => {
                            if (canBack) {
                                onStep(-1);
                            } else {
                                onExit();
                            }
                        }}
                        icon={<ChevronLeft className='rtl:rotate-180' />}
                    />

                    {!start && current.length > 0 && (
                        <GlassLens tone={insecure ? 'error' : undefined}>
                            {insecure ? <TriangleAlert size={18} /> : <Lock size={18} />}

                            {insecure && <Text as='span' variant='plain' srOnly text={T('Dashboard.Browser.Insecure')} />}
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
                                        patch(active, (item) => ({ ...item, reload: item.reload + 1, home: false }));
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
            )}

            {/* One per tab, since it remembers how far the load it is showing has got. */}
            <LoadStrip key={tab.id} hidden={full} loading={state !== undefined && state.loading} progress={state?.progress ?? 0} />

            <WebCard full={full}>
                {tabs.map((item) => {
                    const front = item.id === active;

                    const shown = front && !atBrowserStart(item);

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
                                    visits={visits}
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
                        visits={visits.length}
                        icons={icons.count}
                        blocked={icons.blocked}
                        iconBytes={icons.bytes}
                        connections={connections}
                        onView={onView}
                        onClear={onClear}
                        onClearCache={onClearCache}
                        onDisconnect={onDisconnect}
                        page={
                            start
                                ? undefined
                                : {
                                      canForward,
                                      onForward: () => {
                                          setSettings(false);
                                          onStep(1);
                                      },
                                      onHome: () => {
                                          setSettings(false);
                                          onHome();
                                      }
                                  }
                        }
                        onClose={() => {
                            setSettings(false);
                        }}
                    />
                )}
            </AnimatePresence>
        </GlassStage>
    );
}
