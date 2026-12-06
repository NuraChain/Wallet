import { Navigate, useNavigate } from 'react-router';
import { platform } from '../platform';
import { AnimatePresence } from 'motion/react';
import { ArrowLeftRight, Globe, Search, Wallet } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import ScrollArea from '../ui/scroll';
import PageContainer, { ScrollFrame } from '../ui/container';
import DashboardWallet from '../component/dashboard/dashboard.wallet';
import DashboardSend from '../component/dashboard/dashboard.send';
import IntroLanguage from '../component/intro/intro.language';
import DashboardTokens from '../component/dashboard/dashboard.tokens';
import DashboardDelete from '../component/dashboard/dashboard.delete';
import DashboardPhrase from '../component/dashboard/dashboard.phrase';
import DashboardRedeem from '../component/dashboard/dashboard.redeem';
import DashboardAccount from '../component/dashboard/dashboard.account';
import DashboardBrowser from '../component/dashboard/dashboard.browser';
import DashboardHistory from '../component/dashboard/dashboard.history';
import DashboardNetwork from '../component/dashboard/dashboard.network';
import DashboardReceive from '../component/dashboard/dashboard.receive';
import DashboardRequest from '../component/dashboard/dashboard.request';
import DashboardSettings from '../component/dashboard/dashboard.settings';
import DashboardSwap from '../component/dashboard/dashboard.swap';
import DashboardBiometric from '../component/dashboard/dashboard.biometric';

import { getNetwork, setNetwork } from '../core/network';
import { loadConnections } from '../core/dapp';
import { forgetDappPages, startDappBridge } from '../core/dapp.bridge';
import { flushDeepLinks } from '../core/deeplink';
import { lockSession } from '../core/session';
import { biometricEnabled, biometricKind, disableBiometric } from '../core/biometric';
import { useVault } from '../hook/vault';
import {
    allowDevices,
    answerDapp,
    forgetMicrophones,
    rejectDappPrompts,
    setDappAccount,
    setDappWatchAsset,
    subscribeDappChange,
    syncDappState
} from '../core/dapp.rpc';
import { useDappPrompt } from '../hook/dapp';
import { vaultAddress, vaultDerivable } from '../core/vault';
import { usePrices } from '../hook/price';
import { useOnline } from '../hook/connection';
import { useHistory } from '../hook/history';
import { useBalance, useTokens } from '../hook/balance';
import { useHasBrowser, useHasSwap } from '../hook/platform';
import { useBack } from '../hook/back';
import { forgetSiteThemes, getSiteDevices, setSiteTheme } from '../core/browser';
import { setPresenceScreen } from '../core/presence';
import { siteNotices } from '../core/notice';

import { T, getDirection } from '../utility/language';
import { discoverTokens, hideToken, loadHiddenTokens, loadTokens, readToken, saveHiddenTokens, saveTokens, unhideToken } from '../core/token';
import { discoveryDue, discoveryKey, markDiscovered } from '../core/token.cache';
import { accountFirst, defaultAccountName, loadAccounts, saveAccounts, saveActiveAccount } from '../utility/account';
import type { DashboardModal } from '../type/app';
import type { Account, Vault } from '../type/wallet';
import type { BiometricKind } from '../type/platform';
import type { HiddenMap, TokenMap } from '../type/token';
import { Screen, Track } from '../ui/screen';
import { NavAction, NavBar } from '../ui/navbar';
import { Horizontal, Vertical } from '../ui/stack';
import { Block } from '../ui/wrap';

// Settings is reached from the wallet page, not from the bar, so it sits beside the wallet: the track slides one page
// to it rather than across the browser and swap, which painted every frame of the way and made it lag.
const navMap: { key: string }[] = [{ key: 'Settings' }, { key: 'Wallet' }, { key: 'Browser' }, { key: 'Swap' }],
    // The same in tabMap, since the browser and swap it may leave out come after the wallet.
    walletIndex = navMap.findIndex((item) => item.key === 'Wallet'),
    navIcons: Record<string, LucideIcon | undefined> = { Browser: Globe, Swap: ArrowLeftRight, Wallet },
    refreshLimit = 15_000;

function DashboardView({ vault }: { vault: Vault }) {
    const navigate = useNavigate(),
        [active, setActive] = useState(walletIndex),
        [account, setAccount] = useState(0),
        [modal, setModal] = useState<DashboardModal>('none'),
        [pageOpen, setPageOpen] = useState(false),
        [searchPress, setSearchPress] = useState(0),
        [biometric, setBiometric] = useState<{ kind: BiometricKind; on: boolean } | undefined>(undefined),
        [link, setLink] = useState({ ticket: 0, url: '' }),
        [network, setNetworkState] = useState(getNetwork()),
        [tokenMap, setTokenMap] = useState<TokenMap>({}),
        [loaded, setLoaded] = useState(false),
        [scan, setScan] = useState(0),
        lastScan = useRef(0),
        [hidden, setHidden] = useState<HiddenMap>({}),
        tokenRef = useRef(tokenMap),
        hiddenRef = useRef(hidden),
        [accounts, setAccounts] = useState<Account[]>([{ index: 0, name: defaultAccountName(0) }]),
        address = useMemo(() => vaultAddress(vault, account), [vault, account]),
        derivable = vaultDerivable(vault),
        hasBrowser = useHasBrowser(),
        hasSwap = useHasSwap(),
        // No in-app browser in the extension popup and no swap on iOS; index into this, not navMap.
        tabMap = useMemo(() => navMap.filter((item) => (item.key !== 'Browser' || hasBrowser) && (item.key !== 'Swap' || hasSwap)), [hasBrowser, hasSwap]),
        [instant, setInstant] = useState(false),
        goKey = useCallback(
            (key: string) => {
                const index = tabMap.findIndex((item) => item.key === key);

                if (index === -1) {
                    return;
                }

                const browser = tabMap.findIndex((item) => item.key === 'Browser');

                // An open page is a native view that can only trail the slide a step behind, so switching to or from it is instant.
                setInstant(pageOpen && (index === browser || active === browser));
                setActive(index);
            },
            [tabMap, pageOpen, active, setInstant, setActive]
        ),
        closeModal = useCallback(() => {
            setModal('none');
        }, []),
        readBiometric = useCallback(async () => {
            const kind = await biometricKind();

            return kind === undefined ? undefined : { kind, on: await biometricEnabled() };
        }, []),
        showBiometric = useCallback(async () => {
            setBiometric(await readBiometric());
        }, [readBiometric]);

    useEffect(() => {
        let live = true;

        void readBiometric().then((read) => {
            if (live) {
                setBiometric(read);
            }
        });

        return () => {
            live = false;
        };
    }, [readBiometric]);

    // Off needs nothing; on asks for the password, from which the device's copy is made.
    const onBiometric = () => {
            if (biometric?.on === true) {
                void disableBiometric().then(showBiometric);
            } else {
                setModal('biometric');
            }
        },
        current = accounts.find((item) => item.index === account),
        name = current?.name ?? defaultAccountName(account),
        emoji = current?.emoji ?? '',
        tracked = useMemo(() => tokenMap[network.chainId] ?? [], [tokenMap, network.chainId]),
        online = useOnline(),
        prompt = useDappPrompt(),
        // The browser keeps the whole height and its own way back out; so does settings.
        barOn = tabMap[active].key !== 'Browser' && tabMap[active].key !== 'Settings';

    // The browser answers for itself; every other tab steps back to the wallet, and the wallet lets the app close.
    useBack(() => {
        const { key } = tabMap[active];

        if (key === 'Wallet' || key === 'Browser') {
            return false;
        }

        goKey('Wallet');

        return true;
    });

    const tab = tabMap[active].key;

    useEffect(() => {
        setPresenceScreen({ modal, tab });

        return () => {
            setPresenceScreen(undefined);
        };
    }, [tab, modal]);

    const barTabs = tabMap.flatMap((item) => {
            const icon = navIcons[item.key];

            return icon === undefined ? [] : [{ icon, key: item.key }];
        }),
        onSearch = () => {
            goKey('Browser');
            setSearchPress((value) => value + 1);
        },
        native = useBalance(address, network),
        tokens = useTokens(address, network, tracked),
        prices = usePrices(network, native.formatted, tokens.tokens),
        history = useHistory(address, network, tracked),
        reads = useMemo(
            () => ({
                at: native.at,
                error: native.error || tokens.error,
                formatted: native.formatted,
                loading: native.loading
            }),
            [native.formatted, native.loading, native.error, native.at, tokens.error]
        );

    useEffect(() => {
        const run = async () => {
            const [stored, storedTokens, dismissed] = await Promise.all([loadAccounts(), loadTokens(), loadHiddenTokens()]),
                single = stored.accounts.find((item) => item.index === 0) ?? { index: 0, name: defaultAccountName(0) };

            setAccounts(derivable ? stored.accounts : [single]);
            setAccount(derivable ? stored.active : 0);

            setTokenMap(storedTokens);
            setHidden(dismissed);
            setLoaded(true);
        };

        void run();
        // oxlint-disable-next-line react-hooks/exhaustive-deps -- Runs once as the wallet opens; derivable cannot change while it is unlocked.
    }, []);

    useEffect(() => {
        tokenRef.current = tokenMap;
    }, [tokenMap]);

    useEffect(() => {
        hiddenRef.current = hidden;
    }, [hidden]);

    useEffect(() => {
        if (!loaded) {
            return;
        }

        let live = true;

        const sweepKey = discoveryKey(address, network.chainId),
            forced = scan !== lastScan.current;

        lastScan.current = scan;

        if (!online || (!forced && !discoveryDue(sweepKey))) {
            return;
        }

        const run = async () => {
            const found = await discoverTokens(address, network, tokenRef.current[network.chainId] ?? [], hiddenRef.current[network.chainId] ?? []).catch(
                () => undefined
            );

            if (found === undefined) {
                return;
            }

            markDiscovered(sweepKey);

            if (!live || found.length === 0) {
                return;
            }

            const held = tokenRef.current,
                list = held[network.chainId] ?? [],
                fresh = found.filter((item) => !list.some((entry) => entry.address.toLowerCase() === item.address.toLowerCase()));

            if (fresh.length === 0) {
                return;
            }

            const next = { ...held, [network.chainId]: [...list, ...fresh] };

            setTokenMap(next);

            await saveTokens(next);
        };

        void run();

        return () => {
            live = false;
        };
        // oxlint-disable-next-line react-hooks/exhaustive-deps -- network.chainId stands for it; the object can be replaced without the chain changing.
    }, [loaded, address, network.chainId, scan, online]);

    const onAddToken = async (contract: string) => {
            if (tracked.some((item) => item.address.toLowerCase() === contract.toLowerCase())) {
                return T('Dashboard.Tokens.Exists');
            }

            try {
                const token = await readToken(network.chainId, contract);

                if (tracked.some((item) => item.address === token.address)) {
                    return T('Dashboard.Tokens.Exists');
                }

                const next = { ...tokenMap, [network.chainId]: [...tracked, token] };

                setTokenMap(next);

                await saveTokens(next);

                const cleared = unhideToken(hidden, network.chainId, token.address);

                if (cleared !== hidden) {
                    setHidden(cleared);

                    await saveHiddenTokens(cleared);
                }

                return '';
            } catch {
                return T('Dashboard.Tokens.NotFound');
            }
        },
        onRemoveToken = (contract: string) => {
            const next = { ...tokenMap, [network.chainId]: tracked.filter((item) => item.address !== contract) };

            setTokenMap(next);

            void saveTokens(next);

            const marked = hideToken(hidden, network.chainId, contract);

            if (marked !== hidden) {
                setHidden(marked);

                void saveHiddenTokens(marked);
            }
        };

    useEffect(() => {
        void loadConnections();

        const stop = startDappBridge(
            answerDapp,
            undefined,
            async (origin, wanted) => allowDevices(origin, wanted, await getSiteDevices(origin)),
            setSiteTheme,
            siteNotices
        );

        flushDeepLinks();

        return () => {
            stop();

            rejectDappPrompts();

            setDappAccount('', 0);

            forgetDappPages();

            forgetMicrophones();

            // A phone's status bar outlives the dashboard and would keep a site's colour on the lock screen.
            forgetSiteThemes();
        };
    }, []);

    useEffect(() => {
        setDappAccount(address, account);

        syncDappState();
    }, [address, account, network.chainId]);

    useEffect(
        () =>
            subscribeDappChange(() => {
                setNetworkState(getNetwork());
            }),
        []
    );

    useEffect(() => {
        setDappWatchAsset(async (contract: string) => {
            if (tracked.some((item) => item.address.toLowerCase() === contract.toLowerCase())) {
                return true;
            }

            return (await onAddToken(contract)).length === 0;
        });
        // oxlint-disable-next-line react-hooks/exhaustive-deps -- onAddToken is new each render; the handler is set again whenever what it reads changes.
    }, [tracked, tokenMap, hidden, network.chainId]);

    // Capped by refreshLimit, since ethers only times out after five minutes; the token sweep is not awaited.
    const onRefresh = async () => {
            setScan((value) => value + 1);

            await Promise.race([
                Promise.all([native.refresh(), tokens.refresh(), history.refresh()]),
                new Promise((resolve) => {
                    setTimeout(resolve, refreshLimit);
                })
            ]);
        },
        onSelectAccount = (index: number) => {
            if (!accounts.some((item) => item.index === index)) {
                const next = [...accounts, { index, name: defaultAccountName(index) }].sort((left, right) => left.index - right.index);

                setAccounts(next);

                void saveAccounts(next);
            }

            setAccount(index);

            void saveActiveAccount(index);
        },
        onUpdateAccount = (index: number, patch: Partial<Account>) => {
            const next = accounts.some((item) => item.index === index)
                ? accounts.map((item) => (item.index === index ? { ...item, ...patch } : item))
                : [...accounts, { index, name: defaultAccountName(index), ...patch }].sort((left, right) => left.index - right.index);

            setAccounts(next);

            void saveAccounts(next);
        },
        onRemoveAccount = (index: number) => {
            const next = accounts.filter((item) => item.index !== index);

            if (index < accountFirst || next.length === 0) {
                return;
            }

            setAccounts(next);

            void saveAccounts(next);

            if (account === index) {
                setAccount(next[0].index);

                void saveActiveAccount(next[0].index);
            }
        },
        onBrowse = (url: string) => {
            if (!hasBrowser) {
                void platform.openUrl(url).catch(() => undefined);

                return;
            }

            setLink((value) => ({ ticket: value.ticket + 1, url }));

            setModal('none');

            goKey('Browser');
        },
        onTransaction = (hash: string) => {
            if (network.explorerUrl.length === 0) {
                return;
            }

            onBrowse(`${network.explorerUrl.replace(/\/+$/u, '')}/tx/${hash}`);
        },
        onNetworkChange = () => {
            setNetworkState(getNetwork());
        },
        onSent = () => {
            void native.refresh();
            void tokens.refresh();
        };

    return (
        <Screen enter='fade' backdrop>
            <AnimatePresence>
                {modal === 'send' && (
                    <DashboardSend
                        key='send'
                        vault={vault}
                        index={account}
                        network={network}
                        nativeValue={native.value}
                        nativeFormatted={native.formatted}
                        tokens={tokens.tokens}
                        onSent={onSent}
                        onExplorer={onTransaction}
                        onClose={closeModal}
                    />
                )}

                {modal === 'receive' && <DashboardReceive key='receive' address={address} network={network} onClose={closeModal} />}

                {modal === 'accounts' && (
                    <DashboardAccount
                        key='accounts'
                        vault={vault}
                        accounts={accounts}
                        active={account}
                        onSelect={onSelectAccount}
                        onUpdate={onUpdateAccount}
                        onRemove={onRemoveAccount}
                        onClose={closeModal}
                    />
                )}

                {modal === 'tokens' && (
                    <DashboardTokens
                        key='tokens'
                        network={network}
                        tokens={tokens.tokens}
                        prices={prices.prices}
                        onAdd={onAddToken}
                        onRemove={onRemoveToken}
                        onClose={closeModal}
                    />
                )}

                {modal === 'history' && (
                    <DashboardHistory
                        key='history'
                        items={history.items}
                        loading={history.loading}
                        notice={history.notice}
                        canOpen={network.explorerUrl.length > 0}
                        onOpen={onTransaction}
                        onClose={closeModal}
                    />
                )}

                {modal === 'network' && <DashboardNetwork key='network' network={network} onChange={onNetworkChange} onClose={closeModal} />}

                {modal === 'language' && <IntroLanguage key='language' onClose={closeModal} />}

                {modal === 'redeem' && <DashboardRedeem key='redeem' address={address} onBrowse={onBrowse} onClose={closeModal} />}

                {modal === 'phrase' && <DashboardPhrase key='phrase' kind={vault.kind} onClose={closeModal} />}

                {modal === 'biometric' && (
                    <DashboardBiometric
                        key='biometric'
                        onEnabled={() => {
                            closeModal();
                            void showBiometric();
                        }}
                        onClose={closeModal}
                    />
                )}

                {modal === 'delete' && <DashboardDelete key='delete' kind={vault.kind} onClose={closeModal} />}

                {prompt !== undefined && (
                    <DashboardRequest key={prompt.id} prompt={prompt} name={name} emoji={emoji} address={address} network={network.name} tokens={tracked} />
                )}
            </AnimatePresence>

            <Vertical fill='both'>
                <Horizontal dir={getDirection()} squeeze='y' grow clip>
                    <Block squeeze='x' grow clip>
                        <Track index={active} instant={instant}>
                            {tabMap.map((item, index) => (
                                <Block key={item.key} fill shrink={false}>
                                    {item.key === 'Browser' ? (
                                        <PageContainer variant='browser' inert={index === active ? undefined : true}>
                                            <DashboardBrowser
                                                network={network}
                                                request={link.url}
                                                ticket={link.ticket}
                                                searchPress={searchPress}
                                                onPage={setPageOpen}
                                                inView={index === active}
                                                enabled={index === active && modal === 'none' && prompt === undefined}
                                                onExit={() => {
                                                    goKey('Wallet');
                                                }}
                                            />
                                        </PageContainer>
                                    ) : (
                                        <ScrollFrame>
                                            <ScrollArea fill onRefresh={item.key === 'Wallet' ? onRefresh : undefined}>
                                                <PageContainer variant='tab' bar={item.key !== 'Settings'} inert={index === active ? undefined : true}>
                                                    {item.key === 'Settings' && (
                                                        <DashboardSettings
                                                            kind={vault.kind}
                                                            onBack={() => {
                                                                goKey('Wallet');
                                                            }}
                                                            onLanguage={() => {
                                                                setModal('language');
                                                            }}
                                                            onLock={() => {
                                                                lockSession();
                                                                void navigate('/unlock', { replace: true });
                                                            }}
                                                            biometric={biometric}
                                                            onBiometric={onBiometric}
                                                            onPhrase={() => {
                                                                setModal('phrase');
                                                            }}
                                                            onDelete={() => {
                                                                setModal('delete');
                                                            }}
                                                        />
                                                    )}

                                                    {item.key === 'Swap' && (
                                                        <DashboardSwap
                                                            vault={vault}
                                                            index={account}
                                                            address={address}
                                                            network={network}
                                                            onSwitch={() => {
                                                                void setNetwork('nura').then(onNetworkChange);
                                                            }}
                                                            onSent={onSent}
                                                            onTrack={(contract) => {
                                                                void onAddToken(contract);
                                                            }}
                                                            onExplorer={onTransaction}
                                                        />
                                                    )}

                                                    {item.key === 'Wallet' && (
                                                        <DashboardWallet
                                                            kind={vault.kind}
                                                            address={address}
                                                            name={name}
                                                            emoji={emoji}
                                                            network={network}
                                                            native={reads}
                                                            tokens={tokens.tokens}
                                                            total={prices.total}
                                                            totalLoading={prices.loading}
                                                            totalAt={prices.at}
                                                            prices={prices.prices}
                                                            history={history}
                                                            onSend={() => {
                                                                setModal('send');
                                                            }}
                                                            onReceive={() => {
                                                                setModal('receive');
                                                            }}
                                                            onRedeem={() => {
                                                                setModal('redeem');
                                                            }}
                                                            onNetwork={() => {
                                                                setModal('network');
                                                            }}
                                                            onAccounts={() => {
                                                                setModal('accounts');
                                                            }}
                                                            onTokens={() => {
                                                                setModal('tokens');
                                                            }}
                                                            onSettings={() => {
                                                                goKey('Settings');
                                                            }}
                                                            onBackup={() => {
                                                                setModal('phrase');
                                                            }}
                                                            onTransaction={onTransaction}
                                                            onOverview={() => {
                                                                setModal('history');
                                                            }}
                                                        />
                                                    )}
                                                </PageContainer>
                                            </ScrollArea>
                                        </ScrollFrame>
                                    )}
                                </Block>
                            ))}
                        </Track>
                    </Block>
                </Horizontal>

                <AnimatePresence initial={false} mode='popLayout'>
                    {barOn && (
                        <NavBar
                            key='nav'
                            items={barTabs.map((item) => ({ icon: <item.icon />, key: item.key, label: T(`Dashboard.Nav.${item.key}`) }))}
                            selected={barTabs.some((item) => item.key === tabMap[active].key) ? tabMap[active].key : null}
                            onSelect={goKey}
                            action={hasBrowser ? <NavAction label={T('Dashboard.Nav.Search')} icon={<Search size={22} />} onClick={onSearch} /> : undefined}
                        />
                    )}
                </AnimatePresence>
            </Vertical>
        </Screen>
    );
}

export default function DashboardPage() {
    const vault = useVault();

    // The loader only guards the way in; a lock while open (idle deadline, another window) lands here.
    if (vault === undefined) {
        return <Navigate to='/' replace />;
    }

    return <DashboardView vault={vault} />;
}
