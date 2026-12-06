import { useMemo, useState } from 'react';
import { formatUnits, isAddress, parseUnits } from 'ethers';
import { ArrowLeft, ChevronDown, CircleCheckBig, ExternalLink, ScanQrCode, Share2 } from 'lucide-react';

import Text from '../../ui/text';
import Alert from '../../ui/alert';
import Button from '../../ui/button';
import Spinner from '../../ui/spinner';
import Scanner from '../../ui/scanner';
import type { ScanFailure } from '../../ui/scanner';
import TokenIcon from '../../ui/token.icon';
import CopyButton from '../../ui/copy';
import AddressBlock from '../../ui/address';
import SectionHeader from '../../ui/section';

import Panel from '../../ui/panel';
import Popover from '../../ui/popover';
import { TextField } from '../../ui/field';
import { Modal, ModalActions, ModalHeader } from '../../ui/modal';

import { T } from '../../utility/language';
import { vaultManager } from '../../core/vault';
import { useOnline } from '../../hook/connection';
import { useClipboard } from '../../hook/clipboard';
import { useCanScan } from '../../hook/platform';
import { getProvider } from '../../core/network.provider';
import { readRecipient } from '../../core/recipient';

import { getNativeLogo, getTokenLogo } from '../../core/price';
import { trimAmount } from '../../utility/format';
import { Horizontal, Vertical } from '../../ui/stack';
import type { TokenBalance } from '../../type/token';
import type { Vault } from '../../type/wallet';
import type { Network } from '../../type/network';

type Step = 'form' | 'scan' | 'review' | 'pending' | 'success' | 'error';

const scanFailureMap: Record<ScanFailure, string> = {
        denied: 'Dashboard.Send.ScanDenied',
        missing: 'Dashboard.Send.ScanMissing',
        unavailable: 'Dashboard.Send.ScanUnavailable'
    },
    /** Also the reserve floor while there is no recipient to estimate against. */
    baseTransferGas = 21_000n,
    unknownAmount = '—';

interface Asset {
    key: string;
    symbol: string;
    name: string;
    logo: string;
    decimals: number;
    value: bigint;
    formatted: string;
    token?: { address: string; decimals: number };
}

export default function DashboardSend({
    vault,
    index,
    network,
    nativeValue,
    nativeFormatted,
    tokens,
    onSent,
    onExplorer,
    onClose
}: {
    vault: Vault;
    index: number;
    network: Network;
    nativeValue: bigint;
    nativeFormatted: string;
    tokens: TokenBalance[];
    onSent: () => void;
    onExplorer: (hash: string) => void;
    onClose: () => void;
}) {
    const assets = useMemo<Asset[]>(
            () => [
                {
                    decimals: network.decimals,
                    formatted: nativeFormatted,
                    key: 'native',
                    logo: getNativeLogo(network.chainId),
                    name: network.coin ?? network.name,
                    symbol: network.symbol,
                    value: nativeValue
                },
                ...tokens.map((item) => ({
                    decimals: item.token.decimals,
                    formatted: item.formatted,
                    key: item.token.address,
                    logo: getTokenLogo(network.chainId, item.token.address, item.token.symbol),
                    name: item.token.name,
                    symbol: item.token.symbol,
                    token: { address: item.token.address, decimals: item.token.decimals },
                    value: item.value
                }))
            ],
            [network, nativeValue, nativeFormatted, tokens]
        ),
        [step, setStep] = useState<Step>('form'),
        [error, setError] = useState(''),
        [failure, setFailure] = useState(''),
        [hash, setHash] = useState(''),
        [to, setTo] = useState(''),
        [amount, setAmount] = useState(''),
        [chosen, setChosen] = useState('native'),
        [picking, setPicking] = useState(false),
        [fee, setFee] = useState<bigint | undefined>(undefined),
        [reserved, setReserved] = useState(false),
        [busy, setBusy] = useState(false),
        [feeBusy, setFeeBusy] = useState(false),
        [scanError, setScanError] = useState(''),
        online = useOnline(),
        clipboard = useClipboard(),
        scannable = useCanScan(),
        explorerLink = network.explorerUrl.length > 0 ? `${network.explorerUrl.replace(/\/+$/u, '')}/tx/${hash}` : '',
        onShare = () => {
            const target = explorerLink.length > 0 ? explorerLink : hash;

            if (typeof navigator.share !== 'function') {
                void clipboard.copy(target);

                return;
            }

            void navigator.share({ text: hash, title: T('Dashboard.Send.Title'), url: explorerLink }).catch(() => undefined);
        },
        asset = assets.find((item) => item.key === chosen) ?? assets[0],
        native = asset.token === undefined,
        params = (value: string) => ({ amount: value, decimals: network.decimals, to, token: asset.token }),
        // A code naming another network is refused: the same address may be nobody's on this chain.
        onScan = (text: string) => {
            const scanned = readRecipient(text);

            if (scanned === undefined) {
                setScanError(T('Dashboard.Send.ScanInvalid'));

                return;
            }

            if (scanned.chainId !== undefined && scanned.chainId !== network.chainId) {
                setScanError(T('Dashboard.Send.ScanNetwork'));

                return;
            }

            setTo(scanned.address);
            setError('');
            setStep('form');
        },
        onAsset = (key: string) => {
            setChosen(key);
            setPicking(false);
            setAmount('');
            setError('');
            setReserved(false);
        },
        feeText = () => {
            if (feeBusy) {
                return '…';
            }

            if (fee === undefined) {
                return unknownAmount;
            }

            return `${trimAmount(formatUnits(fee, network.decimals))} ${network.symbol}`;
        },
        totalText = () => {
            if (!native || fee === undefined) {
                return '';
            }

            try {
                return `${trimAmount(formatUnits(parseUnits(amount || '0', asset.decimals) + fee, network.decimals))} ${network.symbol}`;
            } catch {
                return '';
            }
        },
        reviewMap = [
            { label: T('Dashboard.Send.Amount'), value: `${trimAmount(amount)} ${asset.symbol}` },
            { label: T('Dashboard.Request.Fee'), value: feeText() },
            ...(totalText().length > 0 ? [{ label: T('Dashboard.Send.Total'), value: totalText() }] : []),
            { label: T('Dashboard.Network.Title'), value: network.name }
        ],
        // Native `Max` holds back gas: the whole balance cannot pay its own fee and would revert.
        onMax = async () => {
            if (!native) {
                setAmount(asset.formatted);

                return;
            }

            setBusy(true);

            try {
                const provider = getProvider(),
                    priced = async () => {
                        const fees = await provider.getFeeData();

                        return (fees.maxFeePerGas ?? fees.gasPrice ?? 0n) * baseTransferGas;
                    },
                    cost = isAddress(to) ? await vaultManager(vault, index).estimate(provider, params('0')) : await priced(),
                    spare = asset.value - cost;

                setAmount(spare > 0n ? formatUnits(spare, asset.decimals) : '0');
                setReserved(cost > 0n);
            } catch {
                setAmount(asset.formatted);
                setReserved(false);
            } finally {
                setBusy(false);
            }
        },
        onReview = async () => {
            if (!isAddress(to)) {
                setError(T('Dashboard.Send.InvalidAddress'));

                return;
            }

            try {
                const parsed = parseUnits(amount || '0', asset.decimals);

                if (parsed <= 0n) {
                    setError(T('Dashboard.Send.InvalidAmount'));

                    return;
                }

                if (parsed > asset.value) {
                    setError(T('Dashboard.Send.Insufficient'));

                    return;
                }
            } catch {
                setError(T('Dashboard.Send.InvalidAmount'));

                return;
            }

            setError('');
            setStep('review');
            setFee(undefined);
            setFeeBusy(true);

            // An unestimable fee does not block the send: the transaction may still land.
            try {
                setFee(await vaultManager(vault, index).estimate(getProvider(), params(amount)));
            } catch {
                setFee(undefined);
            } finally {
                setFeeBusy(false);
            }
        },
        onConfirm = async () => {
            if (!online) {
                setFailure(T('Dashboard.Send.Offline'));
                setStep('error');

                return;
            }

            setStep('pending');

            try {
                const result = await vaultManager(vault, index).send(getProvider(), params(amount));

                setHash(result);
                setStep('success');
                onSent();
            } catch (error_) {
                setFailure(error_ instanceof Error ? error_.message : String(error_));
                setStep('error');
            }
        },
        pending = step === 'pending',
        // No dismissing mid-broadcast, or an in-flight transaction's hash is lost.
        dismiss = () => {
            if (!pending) {
                onClose();
            }
        };

    return (
        <Modal onClose={dismiss}>
            <ModalHeader title={T('Dashboard.Send.Title')} close={pending ? 'none' : 'icon'} truncate onClose={onClose} />

            {step === 'form' && (
                <Vertical gap={3}>
                    <Alert text={error} />

                    <Alert variant='warning' text={online ? '' : T('Dashboard.Send.Offline')} />

                    <Vertical relative gap={1}>
                        <Text text={T('Dashboard.Send.Asset')} />

                        <Button
                            onClick={() => {
                                setPicking(!picking);
                            }}
                            variant='fieldSelect'
                        >
                            <TokenIcon primary={native} kind={native ? 'network' : 'token'} src={asset.logo} symbol={asset.symbol} />

                            <Vertical squeeze='x' grow textAlign='start'>
                                <Text variant='body' truncate text={asset.symbol} />

                                <Text truncate text={asset.name} />
                            </Vertical>

                            <Text dir='ltr' variant='captionStrong' shrink={false} mono text={trimAmount(asset.formatted)} />

                            <ChevronDown
                                size={12}
                                className={`shrink-0 opacity-40 transition-transform duration-(--duration-base) ${picking ? 'rotate-180' : ''}`}
                            />
                        </Button>

                        <Popover
                            role='listbox'
                            open={picking}
                            onClose={() => {
                                setPicking(false);
                            }}
                            look='list'
                        >
                            {assets.map((item) => (
                                <Button
                                    key={item.key}
                                    role='option'
                                    onClick={() => {
                                        onAsset(item.key);
                                    }}
                                    variant={item.key === asset.key ? 'optionOn' : 'option'}
                                >
                                    <TokenIcon
                                        primary={item.token === undefined}
                                        kind={item.token === undefined ? 'network' : 'token'}
                                        src={item.logo}
                                        symbol={item.symbol}
                                        size={8}
                                    />

                                    <Vertical squeeze='x' grow textAlign='start'>
                                        <Text variant='body' truncate text={item.symbol} />

                                        <Text truncate text={item.name} />
                                    </Vertical>

                                    <Text dir='ltr' variant='captionStrong' shrink={false} mono text={trimAmount(item.formatted)} />
                                </Button>
                            ))}
                        </Popover>
                    </Vertical>

                    <TextField
                        label={T('Dashboard.Send.Recipient')}
                        value={to}
                        dir='ltr'
                        placeholder='0x…'
                        onValue={setTo}
                        mono
                        room={scannable ? 'trailing' : undefined}
                        trailing={
                            scannable ? (
                                // The field is LTR in every language, so its button keeps to the field's end.
                                <Button
                                    dir='ltr'
                                    variant='fieldAction'
                                    title={T('Dashboard.Send.Scan')}
                                    onClick={() => {
                                        setScanError('');
                                        setStep('scan');
                                    }}
                                    icon={<ScanQrCode size={18} />}
                                />
                            ) : undefined
                        }
                    />

                    <Vertical gap={1}>
                        <SectionHeader title={T('Dashboard.Send.Amount')}>
                            <Button
                                dim
                                variant='muted'
                                size='small'
                                loading={busy}
                                disabled={busy}
                                onClick={() => {
                                    void onMax();
                                }}
                                text={T('Dashboard.Send.Max', trimAmount(asset.formatted))}
                            />
                        </SectionHeader>

                        <TextField
                            value={amount}
                            dir='ltr'
                            inputMode='decimal'
                            placeholder='0.0'
                            onValue={(value) => {
                                setAmount(value);
                                setReserved(false);
                            }}
                            mono
                        />

                        {reserved && <Text text={T('Dashboard.Send.Reserved')} />}
                    </Vertical>

                    <Button
                        variant='primary'
                        size='action'
                        onClick={() => {
                            void onReview();
                        }}
                        text={T('Dashboard.Send.Review')}
                    />
                </Vertical>
            )}

            {step === 'scan' && (
                <Vertical gap={3}>
                    <Alert text={scanError} />

                    <Scanner
                        onScan={onScan}
                        onFailure={(reason) => {
                            setScanError(T(scanFailureMap[reason]));
                        }}
                    />

                    <Text align='center' text={T('Dashboard.Send.ScanHint')} />

                    <Button
                        variant='muted'
                        size='action'
                        onClick={() => {
                            setStep('form');
                        }}
                        leftIcon={<ArrowLeft size={16} className='rtl:rotate-180' />}
                        text={T('Dashboard.Send.Back')}
                    />
                </Vertical>
            )}

            {step === 'review' && (
                <Vertical gap={3}>
                    <Panel flow='column' gap={2}>
                        {reviewMap.map((item) => (
                            <Horizontal key={item.label} align='center' justify='between' gap={2}>
                                <Text shrink={false} text={item.label} />

                                <Text dir='ltr' variant='captionStrong' squeeze='x' truncate mono text={item.value} />
                            </Horizontal>
                        ))}
                    </Panel>

                    <Panel>
                        <AddressBlock label={T('Dashboard.Send.To')} address={to} />
                    </Panel>

                    <ModalActions flush>
                        <Button
                            variant='muted'
                            size='action'
                            onClick={() => {
                                setStep('form');
                            }}
                            leftIcon={<ArrowLeft size={16} className='rtl:rotate-180' />}
                            text={T('Dashboard.Send.Back')}
                        />

                        <Button
                            variant='primary'
                            size='action'
                            onClick={() => {
                                void onConfirm();
                            }}
                            text={T('Dashboard.Send.Confirm')}
                        />
                    </ModalActions>
                </Vertical>
            )}

            {pending && (
                <Vertical align='center' gap={3} py={6}>
                    <Spinner size={32} muted />

                    <Text variant='bodyMuted' text={T('Dashboard.Send.Pending')} />
                </Vertical>
            )}

            {step === 'success' && (
                <Vertical align='center' gap={3} py={4}>
                    <CircleCheckBig size={40} className='text-txt-normal' />

                    <Text variant='body' text={T('Dashboard.Send.Success')} />

                    <AddressBlock address={hash} boxed />

                    <Horizontal width='full' gap={2} even>
                        <CopyButton
                            variant='muted'
                            size='action'
                            value={hash}
                            doneText={T('Dashboard.Send.Copied')}
                            failedText={T('Dashboard.Send.CopyFailed')}
                        >
                            {T('Dashboard.Send.Copy')}
                        </CopyButton>

                        <Button variant='muted' size='action' onClick={onShare} leftIcon={<Share2 size={16} />} text={T('Dashboard.Send.Share')} />
                    </Horizontal>

                    {explorerLink.length > 0 && (
                        <Button
                            variant='normal'
                            size='action'
                            fullWidth
                            onClick={() => {
                                onExplorer(hash);
                            }}
                            leftIcon={<ExternalLink size={16} />}
                            text={T('Dashboard.Send.Explorer')}
                        />
                    )}

                    <Button variant='primary' size='action' fullWidth onClick={onClose} text={T('Dashboard.Send.Done')} />
                </Vertical>
            )}

            {step === 'error' && (
                <Vertical gap={3} py={2}>
                    <Alert size='comfortable' textAlign='start' text={T('Dashboard.Send.Error')} />

                    {failure.length > 0 && (
                        <Panel>
                            <Text dir='ltr' mono breaks='words' selectable text={failure} />
                        </Panel>
                    )}

                    <ModalActions flush>
                        <Button
                            variant='muted'
                            size='action'
                            onClick={() => {
                                setStep('form');
                            }}
                            text={T('Dashboard.Send.Back')}
                        />

                        <Button
                            variant='primary'
                            size='action'
                            onClick={() => {
                                void onConfirm();
                            }}
                            text={T('Dashboard.Send.Retry')}
                        />
                    </ModalActions>
                </Vertical>
            )}
        </Modal>
    );
}
