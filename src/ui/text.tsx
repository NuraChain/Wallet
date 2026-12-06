import type { ElementType, HTMLAttributes, ReactNode } from 'react';

import { cn } from '../utility/cn';
import { placement, splitPlacement } from './place';
import type { Placement } from './place';

const variantMap = {
        body: 'text-small text-txt-normal',
        bodyMuted: 'text-small text-txt-muted',
        caption: 'text-tiny text-txt-muted',
        captionStrong: 'text-tiny text-txt-normal',
        display: 'text-display font-bold text-txt-normal',
        heading: 'text-large font-semibold text-txt-normal',
        inherit: 'text-tiny',
        plain: '',
        title: 'text-medium font-semibold text-txt-normal'
    } as const,
    variantSize = {
        body: 'small',
        bodyMuted: 'small',
        caption: 'tiny',
        captionStrong: 'tiny',
        display: 'display',
        heading: 'large',
        inherit: 'tiny',
        plain: 'plain',
        title: 'medium'
    } as const,
    sizeMap = { large: 'text-large', small: 'text-small' } as const,
    scaleUpMap: Partial<Record<string, string>> = { medium: 'sm:text-large', small: 'sm:text-medium', tiny: 'sm:text-small' },
    toneMap = {
        accent: 'text-txt-accent',
        error: 'text-txt-error',
        normal: 'text-txt-normal',
        onPrimary: 'text-txt-on-primary',
        success: 'text-txt-success'
    } as const,
    alignMap = { center: 'text-center', end: 'text-end', start: 'text-start' } as const,
    breaksMap = { all: 'break-all', words: 'wrap-break-word' } as const,
    leadingMap = { relaxed: 'leading-relaxed', snug: 'leading-snug' } as const;

export interface TextProps extends Placement {
    variant?: keyof typeof variantMap;
    as?: ElementType;
    text?: string;
    size?: keyof typeof sizeMap;
    scaleUp?: boolean;
    tone?: keyof typeof toneMap;
    align?: keyof typeof alignMap;
    truncate?: boolean;
    mono?: boolean;
    weight?: 'medium';
    tabular?: boolean;
    breaks?: keyof typeof breaksMap;
    pre?: boolean;
    selectable?: boolean;
    leading?: keyof typeof leadingMap;
    srOnly?: boolean;
    /** Left-to-right text, such as an address, that still sits on the page's start side: `dir='ltr'` on the block would move it to the left in RTL. */
    ltr?: boolean;
    maxWidth?: 'sm';
    inset?: boolean;
    pt?: 1;
    py?: 2;
    children?: ReactNode;
}

/* oxlint-disable-next-line @typescript-eslint/naming-convention */
export default function Text(props: TextProps & Omit<HTMLAttributes<HTMLElement>, 'className' | 'children'>) {
    const [
        place,
        {
            variant = 'caption',
            as: Tag = 'div',
            text,
            size,
            scaleUp = false,
            tone,
            align,
            truncate = false,
            mono = false,
            weight,
            tabular = false,
            breaks,
            pre = false,
            selectable = false,
            leading,
            srOnly = false,
            ltr = false,
            maxWidth,
            inset = false,
            pt,
            py,
            children,
            ...rest
        }
    ] = splitPlacement(props);

    return (
        <Tag
            className={cn(
                variantMap[variant],
                srOnly && 'sr-only',
                inset && 'rounded-surface bg-base-3 p-2',
                pt === 1 && 'pt-1',
                py === 2 && 'py-2',
                maxWidth === 'sm' && 'max-w-sm',
                truncate && 'truncate',
                mono && 'font-mono',
                weight === 'medium' && 'font-medium',
                tabular && 'tabular-nums',
                breaks !== undefined && breaksMap[breaks],
                pre && 'whitespace-pre-wrap',
                selectable && 'select-text!',
                leading !== undefined && leadingMap[leading],
                align !== undefined && alignMap[align],
                size !== undefined && sizeMap[size],
                scaleUp && scaleUpMap[size ?? variantSize[variant]],
                tone !== undefined && toneMap[tone],
                placement(place, true)
            )}
            {...rest}
        >
            {ltr ? <bdi dir='ltr'>{text ?? children}</bdi> : (text ?? children)}
        </Tag>
    );
}
