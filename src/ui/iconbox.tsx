import type { ReactNode } from 'react';

import { cn } from '../utility/cn';

const toneMap = {
        badge: 'border border-badge-line bg-badge text-badge-text',
        error: 'bg-txt-error/10 text-txt-error',
        muted: 'bg-btn-muted text-txt-normal',
        primary: 'bg-btn-primary text-txt-on-primary',
        secondary: 'bg-btn-secondary text-txt-reverse',
        success: 'bg-txt-success/10 text-txt-success'
    } as const,
    sizeMap = { 10: 'size-10', 12: 'size-12', 5: 'size-5', 7: 'size-7', 8: 'size-8', 9: 'size-9' } as const,
    glyphMap = { large: 'text-large', medium: 'text-medium', small: 'text-small', tiny: 'text-tiny' } as const;

export default function IconBox({
    tone = 'muted',
    size = 8,
    glyph,
    children
}: {
    tone?: keyof typeof toneMap;
    size?: keyof typeof sizeMap;
    glyph?: keyof typeof glyphMap;
    children: ReactNode;
}) {
    return (
        <div className={cn('flex shrink-0 items-center justify-center rounded-control', toneMap[tone], sizeMap[size], glyph !== undefined && glyphMap[glyph])}>
            {children}
        </div>
    );
}
