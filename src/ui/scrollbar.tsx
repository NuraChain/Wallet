import { useCallback, useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react';

import { cn } from '../utility/cn';
import { layer } from './container';
import { useIsPhone } from '../hook/platform';

const minSize = 32,
    edgeMap = { flush: '-inset-e-0.5', flushTop: '-inset-e-0.5 top-2', inset: 'inset-e-2 top-2' } as const;

interface ScrollBarProps {
    viewportRef: RefObject<HTMLElement | null>;
    edge?: keyof typeof edgeMap;
}

/** Drawn on desktop and in the extension only: a phone scrolls by touch and shows no bar, as its own apps do. */
export default function ScrollBar(props: ScrollBarProps) {
    const isPhone = useIsPhone();

    return isPhone ? undefined : <ScrollThumb {...props} />;
}

function ScrollThumb({ viewportRef, edge }: ScrollBarProps) {
    const barRef = useRef<HTMLDivElement>(null),
        dragRef = useRef<{ origin: number; top: number } | undefined>(undefined),
        [size, setSize] = useState(0),
        [dragging, setDragging] = useState(false),
        measure = useCallback(() => {
            const element = viewportRef.current;

            if (element === null) {
                return;
            }

            const scrollable = element.scrollHeight - element.clientHeight;

            if (scrollable <= 0) {
                setSize(0);

                return;
            }

            const next = Math.max((element.clientHeight / element.scrollHeight) * element.clientHeight, minSize);

            setSize((current) => (current === next ? current : next));

            if (barRef.current !== null) {
                barRef.current.style.transform = `translateY(${(element.scrollTop / scrollable) * (element.clientHeight - next)}px)`;
            }
        }, [viewportRef]);

    useEffect(() => {
        const element = viewportRef.current;

        if (element === null) {
            return;
        }

        const observer = new ResizeObserver(() => {
                measure();
            }),
            watch = () => {
                observer.disconnect();
                observer.observe(element);

                for (const child of element.children) {
                    observer.observe(child);
                }

                measure();
            },
            mutations = new MutationObserver(watch);

        watch();

        mutations.observe(element, { childList: true });

        element.addEventListener('scroll', measure, { passive: true });

        return () => {
            observer.disconnect();
            mutations.disconnect();

            element.removeEventListener('scroll', measure);
        };
    }, [measure, viewportRef]);

    useEffect(() => {
        measure();
    }, [measure, size]);

    const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
            const element = viewportRef.current;

            if (element === null) {
                return;
            }

            dragRef.current = { origin: event.clientY, top: element.scrollTop };

            event.currentTarget.setPointerCapture(event.pointerId);

            setDragging(true);
        },
        onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
            const drag = dragRef.current,
                element = viewportRef.current;

            if (drag === undefined || element === null) {
                return;
            }

            const track = element.clientHeight - size;

            if (track <= 0) {
                return;
            }

            element.scrollTop = drag.top + ((event.clientY - drag.origin) / track) * (element.scrollHeight - element.clientHeight);
        },
        onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
            dragRef.current = undefined;

            if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                event.currentTarget.releasePointerCapture(event.pointerId);
            }

            setDragging(false);
        };

    if (size === 0) {
        return;
    }

    return (
        <div
            ref={barRef}
            onPointerUp={onPointerUp}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerCancel={onPointerUp}
            style={{ height: `${size}px` }}
            className={cn(
                'absolute inset-e-1 top-0 w-1.5 cursor-pointer rounded-full bg-scrollbar opacity-50 transition-opacity duration-(--duration-base) hover:opacity-100',
                layer.base,
                dragging && 'opacity-100',
                edge !== undefined && edgeMap[edge]
            )}
        />
    );
}
