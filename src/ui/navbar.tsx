import type { ReactNode, Ref } from 'react';
import { motion } from 'motion/react';
import { Glass, TabBar } from 'glisse';

import { transition } from './motion';
import { getDirection } from '../utility/language';

export interface NavItem {
    key: string;
    label: string;
    icon: ReactNode;
}

/**
 * The dashboard's bottom bar: a Liquid Glass tab bar with one round action beside it.
 * It sits in the flow under the pages rather than over them, because a browser tab is a native view that no overlay reaches;
 * so it also owns the bottom inset the pages above it would otherwise pad for. Put it in an `AnimatePresence` with a key and
 * `mode='popLayout'`, and it drops out of sight as it leaves and rises back as it returns; popped out of the flow as it leaves, it
 * hands the pages their full height at once rather than when it has gone.
 */
export function NavBar({
    ref,
    items,
    selected,
    onSelect,
    action
}: {
    ref?: Ref<HTMLDivElement>;
    items: NavItem[];
    selected: string | null;
    onSelect: (key: string) => void;
    action?: ReactNode;
}) {
    // Glisse slides its lens from the left whatever the page's direction, so the bar is laid out left to right and an RTL
    // page gets its tabs in reverse, as its own row would place them.
    const order = getDirection() === 'rtl' ? [...items].reverse() : items;

    return (
        <motion.div
            ref={ref}
            initial={{ opacity: 0, transform: 'translateY(100%)' }}
            animate={{ opacity: 1, transform: 'translateY(0%)', transitionEnd: { transform: 'none' } }}
            exit={{ opacity: 0, transform: ['translateY(0%)', 'translateY(100%)'] }}
            transition={transition.sheet}
            className='flex shrink-0 items-center justify-center gap-3 px-4 pt-2 pb-[calc(0.75rem+var(--inset-bottom))]'
        >
            {/* TabBar is made of the lighter glass of a field; it takes the plain glass of the round action beside it instead. Its
                icons are 20px rather than glisse's 26px, which is an unlayered rule and so outranks a utility unless forced. */}
            <TabBar
                dir='ltr'
                className='[--lg-field-glass:var(--lg-glass)] [--lg-field-shine:var(--lg-rim-shine)] [&_.lg-tab-icon>svg]:size-5!'
                items={order.map((item) => ({ icon: item.icon, label: item.label, value: item.key }))}
                value={selected}
                onValueChange={onSelect}
            />

            {action}
        </motion.div>
    );
}

/** A round pane of glass as tall as the tab bar, holding one glyph. */
export function NavAction({ label, icon, onClick }: { label: string; icon: ReactNode; onClick: () => void }) {
    return (
        <button type='button' title={label} onClick={onClick} className='shrink-0 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-focus-ring'>
            <Glass interactive className='flex size-15 items-center justify-center rounded-full text-txt-normal'>
                {icon}
            </Glass>
        </button>
    );
}
