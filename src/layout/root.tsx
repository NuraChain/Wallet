import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router';
import { TrayIcon } from '@tauri-apps/api/tray';
import { defaultWindowIcon } from '@tauri-apps/api/app';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { Menu } from '@tauri-apps/api/menu';
import type { MenuOptions } from '@tauri-apps/api/menu';

import TitleBar from '../ui/titlebar';

import { T } from '../utility/language';
import { setPresencePath } from '../core/presence';
import { useIsWindows } from '../hook/platform';
import { useLanguage } from '../hook/language';
import { Horizontal } from '../ui/stack';
import { Splash } from '../ui/screen';

export function RouteFallback() {
    return <Splash />;
}

export default function RootLayout() {
    const isWindows = useIsWindows(),
        language = useLanguage(),
        { pathname } = useLocation();

    useEffect(() => {
        setPresencePath(pathname);
    }, [pathname]);

    useEffect(() => {
        if (!isWindows) {
            return;
        }

        const windowsTray = async () => {
            const appIcon = await defaultWindowIcon();

            if (appIcon) {
                const trayMenuOption: MenuOptions = {
                        items: [
                            {
                                action: () => {
                                    void getCurrentWindow().show();
                                },
                                id: 'open',
                                text: T('App.Tray.Open')
                            },
                            {
                                action: () => {
                                    void getCurrentWindow().close();
                                },
                                id: 'quit',
                                text: T('App.Tray.Quit')
                            }
                        ]
                    },
                    trayMenu = await Menu.new(trayMenuOption);

                await TrayIcon.new({ icon: appIcon, menu: trayMenu, showMenuOnLeftClick: false, tooltip: T('App.Name') });
            }
        };

        windowsTray().catch((error: unknown) => {
            // oxlint-disable-next-line no-console
            console.error('[tray]', error);
        });
    }, [isWindows, language]);

    return (
        <Horizontal relative fill='both'>
            <TitleBar />

            <Outlet />
        </Horizontal>
    );
}
