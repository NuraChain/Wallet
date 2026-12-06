import { useState } from 'react';

import Button from '../../ui/button';
import Checkbox from '../../ui/checkbox';

import { PasswordField } from '../../ui/field';
import { Vertical } from '../../ui/stack';

import { T } from '../../utility/language';
import { passwordIssue } from '../../core/password';

const issueMap = {
    length: 'ErrorLength',
    mismatch: 'ErrorMismatch'
} as const;

export default function IntroCredentials({
    prefix,
    submitKey,
    inset = false,
    shrink,
    submitGap = false,
    onError,
    onSubmit
}: {
    prefix: string;
    submitKey: string;
    inset?: boolean;
    shrink?: boolean;
    submitGap?: boolean;
    onError: (message: string) => void;
    onSubmit: (password: string) => Promise<void>;
}) {
    const [agree, setAgree] = useState(false),
        [loading, setLoading] = useState(false),
        [confirm, setConfirm] = useState(''),
        [password, setPassword] = useState(''),
        onSend = async () => {
            if (loading) {
                return;
            }

            const issue = passwordIssue(password, confirm);

            if (issue !== undefined) {
                onError(T(`${prefix}.${issueMap[issue]}`));

                return;
            }

            onError('');

            setLoading(true);

            try {
                await onSubmit(password);
            } catch {
                onError(T(`${prefix}.ErrorGenerate`));
            } finally {
                setLoading(false);
            }
        };

    return (
        <Vertical gap={2} px={inset ? 1 : undefined} shrink={shrink}>
            <PasswordField
                label={T(`${prefix}.Password`)}
                value={password}
                onValue={setPassword}
                onEnter={() => {
                    void onSend();
                }}
            />

            <PasswordField
                label={T(`${prefix}.Confirm`)}
                value={confirm}
                onValue={setConfirm}
                onEnter={() => {
                    void onSend();
                }}
            />

            <Checkbox
                checked={agree}
                onToggle={() => {
                    setAgree(!agree);
                }}
                text={T(`${prefix}.Agreement`)}
            />

            <Button
                dim
                variant='primary'
                size='cta'
                loading={loading}
                disabled={!agree}
                onClick={() => {
                    void onSend();
                }}
                text={T(`${prefix}.${submitKey}`)}
                mb={submitGap ? 2 : undefined}
            />
        </Vertical>
    );
}
