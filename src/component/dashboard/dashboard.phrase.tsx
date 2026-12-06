import { useState } from 'react';
import { Eye, EyeOff, FileText, Image } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

import Text from '../../ui/text';
import Alert from '../../ui/alert';
import Button from '../../ui/button';
import { PasswordField } from '../../ui/field';
import { Modal, ModalHeader } from '../../ui/modal';

import { T } from '../../utility/language';
import { getPlatform } from '../../utility/platform';
import { passwordCheck } from '../../core/password';
import { getExporter, phraseToPng } from '../../core/export';
import { getValueEncrypted } from '../../utility/storage';
import { Horizontal, Vertical } from '../../ui/stack';
import type { VaultKind } from '../../type/wallet';
import { Block } from '../../ui/wrap';
import { SecretKey, SecretWord, SecretWords } from '../../ui/secret';

const exportMap: { kind: 'image' | 'text'; icon: LucideIcon; label: string }[] = [
    { icon: Image, kind: 'image', label: 'Dashboard.Phrase.SaveImage' },
    { icon: FileText, kind: 'text', label: 'Dashboard.Phrase.SaveText' }
];

export default function DashboardPhrase({ kind, onClose }: { kind: VaultKind; onClose: () => void }) {
    const [error, setError] = useState(''),
        [secret, setSecret] = useState(''),
        [password, setPassword] = useState(''),
        [revealed, setRevealed] = useState(false),
        [notice, setNotice] = useState({ ok: true, text: '' }),
        [isLoading, setIsLoading] = useState(false),
        isKey = kind === 'privateKey',
        words = secret.length === 0 ? [] : secret.trim().split(/\s+/u),
        exportList = isKey ? exportMap.filter((item) => item.kind === 'text') : exportMap,
        unlockLabel = isKey ? T('Dashboard.Phrase.UnlockKey') : T('Dashboard.Phrase.Unlock'),
        missingError = isKey ? T('Dashboard.Phrase.ErrorMissingKey') : T('Dashboard.Phrase.ErrorMissing'),
        onExport = async (format: 'image' | 'text') => {
            const bridge = getExporter();

            if (secret.length === 0) {
                return;
            }

            // oxlint-disable-next-line react/purity
            const stamp = new Date().toISOString().slice(0, 10),
                name = isKey ? `nura-private-key-${stamp}` : `nura-recovery-phrase-${stamp}`,
                body = isKey ? secret : words.map((word, index) => `${index + 1}. ${word}`).join('\n'),
                failure =
                    format === 'image'
                        ? await bridge.saveImage(
                              phraseToPng(words, T('Dashboard.Phrase.ExportImageTitle'), T('Dashboard.Phrase.ExportImageWarning')),
                              `${name}.png`
                          )
                        : await bridge.saveText(body, `${name}.txt`);

            // Closing iOS's save sheet is the user's own choice, not a failure.
            if (failure === 'cancelled') {
                return;
            }

            if (failure.length === 0) {
                const ios = getPlatform() === 'ios',
                    place = { image: ios ? 'Photos' : 'Image', text: ios ? 'Files' : 'Text' };

                setNotice({ ok: true, text: T(`Dashboard.Phrase.ExportSaved${place[format]}`) });

                return;
            }

            setNotice({ ok: false, text: failure === 'unsupported' ? T('Dashboard.Phrase.ExportUnsupported') : T('Dashboard.Phrase.ExportFailed') });
        },
        onUnlock = async () => {
            // Enter in the field can ask again while the first answer is still being worked out.
            if (isLoading) {
                return;
            }

            setError('');

            if (password.trim().length === 0) {
                setError(T('Dashboard.Phrase.ErrorRequired'));

                return;
            }

            setIsLoading(true);

            try {
                if ((await passwordCheck(password)) !== 'ok') {
                    setError(T('Dashboard.Phrase.ErrorInvalid'));

                    return;
                }

                const stored = await getValueEncrypted('Wallet.Mnemonic', password);

                if (stored === undefined) {
                    setError(missingError);

                    return;
                }

                setSecret(stored.trim());
            } catch {
                setError(missingError);
            } finally {
                setIsLoading(false);
            }
        };

    return (
        <Modal scroll onClose={onClose}>
            <ModalHeader title={isKey ? T('Dashboard.Phrase.TitleKey') : T('Dashboard.Phrase.Title')} onClose={onClose} />

            <Alert variant='warning' text={isKey ? T('Dashboard.Phrase.WarningKey') : T('Dashboard.Phrase.Warning')} />

            <Alert text={error} />

            {secret.length === 0 ? (
                <>
                    <PasswordField
                        size='compact'
                        label={T('Dashboard.Phrase.Password')}
                        value={password}
                        onValue={setPassword}
                        onEnter={() => {
                            void onUnlock();
                        }}
                    />

                    <Button
                        dim
                        variant='primary'
                        size='action'
                        disabled={isLoading}
                        loading={isLoading}
                        onClick={() => {
                            void onUnlock();
                        }}
                        mt={1}
                        text={isLoading ? '' : unlockLabel}
                    />
                </>
            ) : (
                <Block relative>
                    {isKey ? (
                        <SecretKey revealed={revealed}>
                            <Text variant='captionStrong' mono breaks='all' text={secret} />
                        </SecretKey>
                    ) : (
                        /* Two columns before `sm` and no `truncate`: a word clipped to `busines` is written down that way. */
                        <SecretWords revealed={revealed}>
                            {words.map((word, index) => (
                                // oxlint-disable-next-line react/no-array-index-key -- A phrase can repeat a word; its place is what tells the two apart.
                                <SecretWord key={`${index}-${word}`} index={index} word={word} />
                            ))}
                        </SecretWords>
                    )}

                    {!revealed && (
                        <Button
                            onClick={() => {
                                setRevealed(true);
                            }}
                            variant='veil'
                        >
                            <Eye size={20} />

                            <Text variant='captionStrong' text={T('Dashboard.Phrase.Reveal')} />
                        </Button>
                    )}

                    {revealed && (
                        <Vertical mt={3} gap={2}>
                            <Button
                                variant='muted'
                                size='small'
                                onClick={() => {
                                    setRevealed(false);
                                }}
                                leftIcon={<EyeOff size={14} />}
                                self='end'
                                text={T('Dashboard.Phrase.Hide')}
                            />

                            <Alert textAlign='start' text={T('Dashboard.Phrase.ExportDanger')} />

                            <Horizontal gap={2}>
                                {exportList.map((item) => (
                                    <Button
                                        key={item.kind}
                                        variant='muted'
                                        size='action'
                                        onClick={() => {
                                            void onExport(item.kind);
                                        }}
                                        leftIcon={<item.icon size={14} className='shrink-0' />}
                                        squeeze='x'
                                        grow
                                        label={T(item.label)}
                                    />
                                ))}
                            </Horizontal>

                            <Alert variant={notice.ok ? 'success' : 'error'} text={notice.text} />
                        </Vertical>
                    )}
                </Block>
            )}
        </Modal>
    );
}
