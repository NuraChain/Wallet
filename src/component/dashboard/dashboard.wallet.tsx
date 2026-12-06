import { useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, ChevronDown, Gift, LayoutGrid, List, Settings, User } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

import TokenIcon from '../../ui/token.icon';
import CopyButton from '../../ui/copy';
import TokenRow, { AssetAmount } from '../../ui/token.row';
import DashboardActivity from './dashboard.activity';
import DashboardBackup from './dashboard.backup';
import DashboardOffline from './dashboard.offline';

import Text from '../../ui/text';
import Button from '../../ui/button';
import { Tab, TabBar } from '../../ui/tabs';
import IconBox from '../../ui/iconbox';
import ListCard from '../../ui/list';
import StatusBlock from '../../ui/state';

import { T } from '../../utility/language';
import { useHasRedeem } from '../../hook/platform';
import { getNativeCoinId, getNativeLogo, getTokenCoinId, getTokenLogo } from '../../core/price';
import { formatUsd, shortAddress, trimAmount } from '../../utility/format';
import { Horizontal, Vertical } from '../../ui/stack';
import type { Network } from '../../type/network';
import type { PriceMap, TokenBalance } from '../../type/token';
import type { Transaction, VaultKind } from '../../type/wallet';

const unknownAmount = '—';

type TabKey = 'token' | 'nft' | 'activity';

interface BalanceView {
    formatted: string;
    loading: boolean;
    error: boolean;
    at: number;
}

export default function DashboardWallet({
    kind,
    address,
    name,
    emoji,
    network,
    native,
    tokens,
    total,
    totalLoading,
    totalAt,
    prices,
    history,
    onSend,
    onReceive,
    onRedeem,
    onNetwork,
    onAccounts,
    onTokens,
    onSettings,
    onBackup,
    onTransaction,
    onOverview
}: {
    kind: VaultKind;
    address: string;
    name: string;
    emoji: string;
    network: Network;
    native: BalanceView;
    tokens: TokenBalance[];
    total: number;
    totalLoading: boolean;
    totalAt: number;
    prices: PriceMap;
    history: { items: Transaction[]; loading: boolean; notice: string };
    onSend: () => void;
    onReceive: () => void;
    onRedeem: () => void;
    onNetwork: () => void;
    onAccounts: () => void;
    onTokens: () => void;
    onSettings: () => void;
    onBackup: () => void;
    onTransaction: (hash: string) => void;
    onOverview: () => void;
}) {
    const [tab, setTab] = useState<TabKey>('token'),
        hasRedeem = useHasRedeem(),
        totalKnown = native.at > 0 && totalAt > 0,
        headline = () => {
            if (totalLoading || native.loading) {
                return '…';
            }

            if (totalKnown) {
                return formatUsd(total);
            }

            return native.at > 0 ? `${trimAmount(native.formatted)} ${network.symbol}` : unknownAmount;
        },
        nativeAmount = () => {
            if (native.loading) {
                return '…';
            }

            return native.at > 0 ? trimAmount(native.formatted) : unknownAmount;
        },
        tabMap = [
            { key: 'token', label: T('Dashboard.Tokens.Title') },
            { key: 'nft', label: T('Dashboard.Wallet.Nft') },
            { key: 'activity', label: T('Dashboard.Wallet.Activity') }
        ] as const,
        trailingMap: Record<TabKey, { icon: LucideIcon; onClick: () => void } | undefined> = {
            activity: { icon: List, onClick: onOverview },
            nft: undefined,
            token: { icon: LayoutGrid, onClick: onTokens }
        },
        trailing = trailingMap[tab],
        actionMap: { key: string; icon: LucideIcon; primary: boolean; onClick: () => void }[] = [
            { icon: ArrowUpRight, key: 'Dashboard.Send.Title', onClick: onSend, primary: true },
            { icon: ArrowDownLeft, key: 'Dashboard.Receive.Title', onClick: onReceive, primary: false },
            { icon: Gift, key: 'Dashboard.Redeem.Title', onClick: onRedeem, primary: false }
        ].filter((item) => item.key !== 'Dashboard.Redeem.Title' || hasRedeem),
        rowPrice = (coinId: string) => {
            const price = prices[coinId];

            return price === undefined ? undefined : formatUsd(price);
        },
        rowValue = (coinId: string, formatted: string) => {
            const price = prices[coinId];

            if (price === undefined) {
                return;
            }

            return formatUsd(Number(formatted) * price);
        };

    return (
        <Vertical mt={2} squeeze='y' grow gap={4}>
            <Horizontal align='center' gap={2}>
                <Button variant='chip' size='selectorLarge' squeeze='x' grow onClick={onAccounts}>
                    <IconBox tone='badge' size={8} glyph={emoji.length > 0 ? 'medium' : undefined}>
                        {emoji.length > 0 ? emoji : <User size={16} />}
                    </IconBox>

                    <Text variant='body' squeeze='x' grow truncate align='start' weight='medium' text={name} />

                    <ChevronDown size={14} className='shrink-0 opacity-40' />
                </Button>

                <Button variant='chip' size='selectorLarge' squeeze='x' grow onClick={onNetwork}>
                    <TokenIcon primary kind='network' src={getNativeLogo(network.chainId)} symbol={network.symbol} size={8} glyph='tiny' />

                    <Text variant='body' squeeze='x' grow truncate align='start' weight='medium' text={network.name} />

                    <ChevronDown size={14} className='shrink-0 opacity-40' />
                </Button>

                <Button variant='chip' size='iconChipLarge' onClick={onSettings} shrink={false} icon={<Settings size={20} />} />
            </Horizontal>

            <DashboardOffline error={native.error} at={native.at} />

            <DashboardBackup kind={kind} onOpen={onBackup} />

            <Vertical align='center' gap={2} py={2}>
                <Text dir='ltr' variant='display' align='center' breaks='all' text={headline()} />

                <CopyButton trailing value={address} subtle>
                    <Text as='span' variant='plain' dir='ltr' mono>
                        {shortAddress(address)}
                    </Text>
                </CopyButton>
            </Vertical>

            <Horizontal justify='center' gap={2}>
                {actionMap.map((item) => (
                    <Button key={item.key} variant={item.primary ? 'primary' : 'chip'} onClick={item.onClick} size='tile' shrink={false}>
                        <item.icon size={18} className='shrink-0' />

                        <Text variant='inherit' truncate weight='medium' text={T(item.key)} />
                    </Button>
                ))}
            </Horizontal>

            <Vertical squeeze='y' grow gap={3}>
                <TabBar>
                    {tabMap.map((item) => (
                        <Tab
                            key={item.key}
                            label={item.label}
                            selected={item.key === tab}
                            onSelect={() => {
                                setTab(item.key);
                            }}
                        />
                    ))}

                    {trailing !== undefined && (
                        <Button variant='muted' size='icon' onClick={trailing.onClick} ms='auto' shrink={false} icon={<trailing.icon size={16} />} />
                    )}
                </TabBar>

                <Vertical squeeze='y' grow role='tabpanel'>
                    {tab === 'token' && (
                        <ListCard>
                            <TokenRow
                                grouped
                                primary
                                kind='network'
                                src={getNativeLogo(network.chainId)}
                                symbol={network.symbol}
                                subtitle={network.coin ?? network.name}
                                price={rowPrice(getNativeCoinId(network.chainId))}
                            >
                                <AssetAmount
                                    amount={nativeAmount()}
                                    value={native.loading || native.at === 0 ? undefined : rowValue(getNativeCoinId(network.chainId), native.formatted)}
                                />
                            </TokenRow>

                            {tokens.map((item) => (
                                <TokenRow
                                    grouped
                                    key={item.token.address}
                                    kind='token'
                                    src={getTokenLogo(network.chainId, item.token.address, item.token.symbol)}
                                    symbol={item.token.symbol}
                                    subtitle={item.token.name}
                                    price={rowPrice(getTokenCoinId(network.chainId, item.token.address, item.token.coinId))}
                                >
                                    <AssetAmount
                                        amount={trimAmount(item.formatted)}
                                        value={rowValue(getTokenCoinId(network.chainId, item.token.address, item.token.coinId), item.formatted)}
                                    />
                                </TokenRow>
                            ))}
                        </ListCard>
                    )}

                    {tab === 'nft' && <StatusBlock panel fill text={T('Dashboard.Wallet.NftEmpty')} />}

                    {tab === 'activity' && (
                        <DashboardActivity
                            items={history.items}
                            loading={history.loading}
                            notice={history.notice}
                            canOpen={network.explorerUrl.length > 0}
                            onOpen={onTransaction}
                        />
                    )}
                </Vertical>
            </Vertical>
        </Vertical>
    );
}
