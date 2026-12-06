import { useState } from 'react';
import { useNavigate } from 'react-router';

import WalletManager from '../../core/wallet';

import Alert from '../../ui/alert';
import IntroCredentials from './intro.credentials';
import { Sheet, SheetHeader } from '../../ui/sheet';

import { T } from '../../utility/language';
import { passwordHash } from '../../core/password';
import { unlockSession } from '../../core/session';
import { setValue, setValueEncrypted } from '../../utility/storage';

export default function IntroWallet({ onClose }: { onClose: () => void }) {
    const navigate = useNavigate(),
        [error, setError] = useState(''),
        onCreateWallet = async (password: string) => {
            const mnemonic = WalletManager.Generate();

            if (mnemonic === undefined) {
                setError(T('Intro.CreateWallet.ErrorGenerate'));

                return;
            }

            const hash = await passwordHash(password);

            await setValueEncrypted('Wallet.Mnemonic', mnemonic, password);

            await setValue('Wallet.Password', hash);

            unlockSession({ kind: 'mnemonic', secret: mnemonic });

            await navigate('/dashboard', { replace: true });
        };

    return (
        <Sheet onClose={onClose}>
            <SheetHeader title={T('Intro.CreateWallet.Title')} subtitle={T('Intro.CreateWallet.Subtitle')} />

            <Alert size='banner' mx='auto' width='fit' text={error} />

            <IntroCredentials prefix='Intro.CreateWallet' submitKey='Submit' shrink={false} onError={setError} onSubmit={onCreateWallet} />
        </Sheet>
    );
}
