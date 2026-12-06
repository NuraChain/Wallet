import { createMemoryRouter, redirect } from 'react-router';

import RootLayout, { RouteFallback } from './layout/root';

import IntroPage from './page/intro';
import UnlockPage from './page/unlock';
import DashboardPage from './page/dashboard';

import { getVault } from './core/session';
import { getValue } from './utility/storage';

const launchLoader = async () => {
        if (getVault() !== undefined) {
            return redirect('/dashboard');
        }

        const [mnemonic, password] = await Promise.all([
                getValue('Wallet.Mnemonic').catch(() => undefined),
                getValue('Wallet.Password').catch(() => undefined)
            ]),
            stored = mnemonic !== undefined && mnemonic.length > 0 && password !== undefined && password.length > 0;

        return redirect(stored ? '/unlock' : '/intro');
    },
    dashboardLoader = () => (getVault() === undefined ? redirect('/') : null);

export const router = createMemoryRouter([
    {
        Component: RootLayout,
        HydrateFallback: RouteFallback,
        children: [
            {
                Component: RouteFallback,
                index: true,
                loader: launchLoader
            },
            {
                Component: IntroPage,
                path: 'intro'
            },
            {
                Component: UnlockPage,
                path: 'unlock'
            },
            {
                Component: DashboardPage,
                loader: dashboardLoader,
                path: 'dashboard'
            }
        ],
        path: '/'
    }
]);
