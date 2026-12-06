import { Button, Glass, Input } from 'glisse';
import type { ReactNode, Ref } from 'react';

import Text from './text';

import { cn } from '../utility/cn';
import { placement } from './place';
import type { Placement } from './place';

// glisse sizes a button's glyph with an unlayered rule, which outranks a utility unless forced.
const glyphMap = { small: '[&>svg]:size-4!' } as const;

/** A button of Liquid Glass: round when it holds one glyph, a pill when it has text after it. */
export function GlassButton({
    icon,
    text,
    title,
    size = 'lg',
    glyph,
    disabled = false,
    onClick,
    ...place
}: {
    icon: ReactNode;
    text?: string;
    title: string;
    size?: 'sm' | 'md' | 'lg';
    /** A glyph smaller than glisse's 20px. */
    glyph?: keyof typeof glyphMap;
    disabled?: boolean;
    onClick: () => void;
} & Placement) {
    return (
        <Button
            icon={icon}
            title={title}
            size={size}
            disabled={disabled}
            onClick={onClick}
            className={cn('shrink-0', glyph !== undefined && glyphMap[glyph], placement(place))}
        >
            {text}
        </Button>
    );
}

/** A round pane of glass that only shows something, such as a warning that a page is not secure. */
export function GlassLens({ tone, children }: { tone?: 'error'; children: ReactNode }) {
    return (
        <Glass className={cn('flex size-10 shrink-0 items-center justify-center rounded-full', tone === 'error' ? 'text-txt-error' : 'text-txt-normal')}>
            {children}
        </Glass>
    );
}

/** A pill-shaped text field of glass. */
export function GlassField({
    ref,
    value,
    placeholder,
    dir,
    icon,
    trailing,
    onValue,
    onEnter
}: {
    ref?: Ref<HTMLInputElement>;
    value: string;
    placeholder: string;
    dir?: 'ltr';
    icon?: ReactNode;
    trailing?: ReactNode;
    onValue: (value: string) => void;
    onEnter: () => void;
}) {
    return (
        <Input
            ref={ref}
            value={value}
            placeholder={placeholder}
            dir={dir}
            icon={icon}
            trailing={trailing}
            size='lg'
            type='text'
            inputMode='url'
            autoCapitalize='off'
            autoCorrect='off'
            spellCheck={false}
            enterKeyHint='go'
            onValueChange={onValue}
            onKeyDown={(event) => {
                if (event.key === 'Enter') {
                    onEnter();
                }
            }}
            // A button at the end sits as far from the edge as from the top and bottom, nearer than glisse's 16px. Its rule is
            // unlayered, so it outranks a utility unless forced.
            className={cn('min-w-0 flex-1', trailing !== undefined && 'gap-1.5! pe-1.5!')}
        />
    );
}

/** What glass sits on: the view's own colour, or a site's when it lends one. */
export function GlassStage({ tint, children }: { tint?: string; children: ReactNode }) {
    return (
        <div
            style={tint === undefined ? undefined : { backgroundColor: tint }}
            className='relative flex min-h-0 flex-1 flex-col transition-[background-color] duration-(--duration-base)'
        >
            {children}
        </div>
    );
}

/** A row of glass controls across the top of a view. `theme` matches the glass to a stage it was not made for. */
export function GlassBar({ theme, children }: { theme?: 'dark' | 'light'; children: ReactNode }) {
    return (
        <div data-theme={theme} className='flex shrink-0 items-center gap-2 px-3 pt-2 pb-3'>
            {children}
        </div>
    );
}

/** A launcher tile: a site's icon on a square of glass its own size, with its name beneath. */
export function GlassTile({ icon, label, title, onClick }: { icon: ReactNode; label: string; title?: string; onClick: () => void }) {
    return (
        <button
            type='button'
            title={title}
            onClick={onClick}
            className='flex min-w-0 flex-col items-center gap-2 rounded-dialog p-1 outline-none focus-visible:ring-2 focus-visible:ring-focus-ring'
        >
            <Glass interactive className='flex size-10 items-center justify-center rounded-control text-txt-normal'>
                {icon}
            </Glass>

            <Text variant='body' dir='ltr' align='center' width='full' truncate text={label} />
        </button>
    );
}
