import { useEffect, useLayoutEffect, useRef } from 'react';

const stack: (() => void)[] = [],
    onKeyDown = (event: KeyboardEvent) => {
        if (event.key !== 'Escape' || stack.length === 0) {
            return;
        }

        // Cancelled as well as stopped, so Android's back (utility/back.ts) can tell a dialog took it.
        event.preventDefault();
        event.stopPropagation();

        stack.at(-1)?.();
    },
    focusableSelector = 'a[href],button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])';

export const useDismiss = (active: boolean, onClose: () => void) => {
    const closeRef = useRef(onClose);

    useLayoutEffect(() => {
        closeRef.current = onClose;
    });

    useEffect(() => {
        if (!active) {
            return;
        }

        const opener = document.activeElement,
            close = () => {
                closeRef.current();
            };

        stack.push(close);

        if (stack.length === 1) {
            document.addEventListener('keydown', onKeyDown);
        }

        return () => {
            const index = stack.indexOf(close);

            if (index !== -1) {
                stack.splice(index, 1);
            }

            if (stack.length === 0) {
                document.removeEventListener('keydown', onKeyDown);
            }

            queueMicrotask(() => {
                const holder = document.activeElement;

                if (holder !== null && holder !== document.body) {
                    return;
                }

                if (opener instanceof HTMLElement && opener.isConnected) {
                    opener.focus({ preventScroll: true });
                }
            });
        };
    }, [active]);
};

export const useDialog = (onClose: () => void) => {
    const panelRef = useRef<HTMLDivElement>(null);

    useDismiss(true, onClose);

    useEffect(() => {
        const panel = panelRef.current;

        if (panel === null) {
            return;
        }

        const onTab = (event: KeyboardEvent) => {
            if (event.key !== 'Tab') {
                return;
            }

            const items = [...panel.querySelectorAll<HTMLElement>(focusableSelector)].filter((item) => item.offsetParent !== null);

            if (items.length === 0) {
                event.preventDefault();

                return;
            }

            const first = items[0],
                last = items.at(-1),
                active = document.activeElement;

            if (event.shiftKey && (active === first || active === panel)) {
                event.preventDefault();

                last?.focus();
            } else if (!event.shiftKey && active === last) {
                event.preventDefault();

                first.focus();
            }
        };

        panel.addEventListener('keydown', onTab);

        panel.focus({ preventScroll: true });

        return () => {
            panel.removeEventListener('keydown', onTab);
        };
    }, []);

    return { panelRef };
};
