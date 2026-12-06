import type { ReactNode } from 'react';
import { Glass } from 'glisse';

import { cn } from '../utility/cn';
import { layer } from './container';
import { surfacePanel } from './panel';
import { useDismiss } from './dialog';

const anchorMap = { below: 'inset-x-0 top-full mt-1', corner: 'inset-e-0 top-full mt-2' } as const;

const lookMap = {
    list: 'flex max-h-56 flex-col gap-1 overflow-y-auto',
    note: 'w-56 p-3 text-start text-tiny text-txt-normal',
    /** A short list of choices under a heading, wider than the chip that opens it. */
    menu: 'flex w-48 flex-col gap-1'
} as const;

export default function Popover({
    open,
    onClose,
    anchor = 'below',
    look,
    glass = false,
    role,
    children
}: {
    open: boolean;
    onClose: () => void;
    anchor?: keyof typeof anchorMap;
    look?: keyof typeof lookMap;
    /** Liquid Glass, frosting what it opens over, in place of the panel's own fill. */
    glass?: boolean;
    role?: string;
    children: ReactNode;
}) {
    useDismiss(open, onClose);

    if (!open) {
        return undefined;
    }

    return (
        <>
            <div className={`fixed inset-0 ${layer.chrome}`} onClick={onClose} />

            {glass ? (
                // Glass sets its own position, so a wrapper places it.
                <div className={cn('absolute', anchorMap[anchor], layer.popover)}>
                    <Glass role={role} className={cn('rounded-surface p-1', look !== undefined && lookMap[look])}>
                        {children}
                    </Glass>
                </div>
            ) : (
                <div
                    role={role}
                    className={cn(surfacePanel, 'absolute rounded-surface p-1', anchorMap[anchor], layer.popover, look !== undefined && lookMap[look])}
                >
                    {children}
                </div>
            )}
        </>
    );
}

export function PopoverAnchor({ children }: { children: ReactNode }) {
    return <div className={`relative ${layer.popover}`}>{children}</div>;
}
