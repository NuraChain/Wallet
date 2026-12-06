import { Loader } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';

import Spinner from './spinner';
import ScrollBar from './scrollbar';

import { cn } from '../utility/cn';
import { layer } from './container';

type Phase = 'idle' | 'pulling' | 'refreshing' | 'releasing';

const threshold = 64,
    limit = threshold * 1.6,
    easing = 'cubic-bezier(0.22, 1, 0.36, 1)',
    settleDelay = 140,
    spring = 320,
    wheelScale = 1.5,
    damped = (distance: number) => limit * (1 - Math.exp(-Math.max(distance, 0) / limit)),
    undamped = (offset: number) => -limit * Math.log(1 - Math.min(Math.max(offset, 0) / limit, 0.999)),
    painted = (element: HTMLElement) => {
        const { transform } = getComputedStyle(element);

        if (transform === 'none' || transform === '') {
            return 0;
        }

        return new DOMMatrixReadOnly(transform).m42;
    };

export default function ScrollArea({ fill = false, children, onRefresh }: { fill?: boolean; children: ReactNode; onRefresh?: () => Promise<void> | void }) {
    const glyphRef = useRef<HTMLDivElement>(null),
        viewportRef = useRef<HTMLDivElement>(null),
        indicatorRef = useRef<HTMLDivElement>(null),
        rawRef = useRef(0),
        pullRef = useRef(0),
        phaseRef = useRef<Phase>('idle'),
        frameRef = useRef<number | undefined>(undefined),
        originRef = useRef<{ y: number; seed: number } | undefined>(undefined),
        refreshRef = useRef(onRefresh),
        settleRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined),
        springRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined),
        lastWheelRef = useRef(0),
        [refreshing, setRefreshing] = useState(false);

    useLayoutEffect(() => {
        refreshRef.current = onRefresh;
    });

    useEffect(() => {
        const element = viewportRef.current;

        if (element === null) {
            return;
        }

        const paint = () => {
                frameRef.current = undefined;

                const offset = pullRef.current,
                    badge = indicatorRef.current,
                    glyph = glyphRef.current;

                element.style.transform = offset === 0 ? '' : `translateY(${offset}px)`;

                if (badge !== null) {
                    badge.style.height = offset === 0 ? '' : `${offset}px`;
                    badge.style.opacity = offset === 0 ? '' : `${Math.min(offset / threshold, 1)}`;
                }

                if (glyph !== null) {
                    glyph.style.transform = phaseRef.current === 'refreshing' ? '' : `rotate(${offset * 4}deg)`;
                }
            },
            ease = (on: boolean) => {
                const badge = indicatorRef.current;

                element.style.transitionProperty = on ? 'transform' : '';
                element.style.transitionDuration = on ? `${spring}ms` : '';
                element.style.transitionTimingFunction = on ? easing : '';

                if (badge !== null) {
                    badge.style.transitionProperty = on ? 'height, opacity' : '';
                    badge.style.transitionDuration = on ? `${spring}ms` : '';
                    badge.style.transitionTimingFunction = on ? easing : '';
                }
            },
            track = (offset: number) => {
                pullRef.current = offset;

                frameRef.current ??= requestAnimationFrame(paint);
            },
            glide = (offset: number) => {
                if (frameRef.current !== undefined) {
                    cancelAnimationFrame(frameRef.current);

                    frameRef.current = undefined;
                }

                pullRef.current = offset;

                ease(true);
                paint();
            },
            begin = () => {
                if (springRef.current !== undefined) {
                    clearTimeout(springRef.current);

                    springRef.current = undefined;
                }

                const carried = phaseRef.current === 'releasing' ? painted(element) : 0;

                phaseRef.current = 'pulling';
                pullRef.current = carried;
                rawRef.current = undamped(carried);

                element.style.willChange = 'transform';

                ease(false);

                paint();

                return rawRef.current;
            },
            rest = () => {
                phaseRef.current = 'idle';
                rawRef.current = 0;

                element.style.willChange = '';

                ease(false);
            },
            settle = () => {
                phaseRef.current = 'releasing';

                glide(0);

                springRef.current = setTimeout(() => {
                    springRef.current = undefined;

                    if (phaseRef.current === 'releasing') {
                        rest();
                    }
                }, spring);
            },
            cancel = () => {
                if (settleRef.current !== undefined) {
                    clearTimeout(settleRef.current);

                    settleRef.current = undefined;
                }

                originRef.current = undefined;

                if (pullRef.current > 0) {
                    settle();
                } else {
                    rest();
                }
            },
            release = () => {
                if (phaseRef.current !== 'pulling') {
                    return;
                }

                if (settleRef.current !== undefined) {
                    clearTimeout(settleRef.current);

                    settleRef.current = undefined;
                }

                const handler = refreshRef.current;

                if (pullRef.current < threshold || handler === undefined) {
                    settle();

                    return;
                }

                phaseRef.current = 'refreshing';
                rawRef.current = 0;

                setRefreshing(true);

                glide(threshold);

                void Promise.resolve(handler()).finally(() => {
                    setRefreshing(false);

                    settle();
                });
            },
            onTouchStart = (event: TouchEvent) => {
                const touch = event.touches[0];

                originRef.current = undefined;

                if (touch === undefined || refreshRef.current === undefined || phaseRef.current === 'refreshing' || element.scrollTop > 0) {
                    return;
                }

                originRef.current = { seed: begin(), y: touch.clientY };
            },
            onTouchMove = (event: TouchEvent) => {
                const origin = originRef.current,
                    touch = event.touches[0];

                if (origin === undefined || touch === undefined) {
                    return;
                }

                if (element.scrollTop > 0) {
                    cancel();

                    return;
                }

                const raw = Math.max(origin.seed + (touch.clientY - origin.y), 0);

                rawRef.current = raw;

                if (raw > 0 && event.cancelable) {
                    event.preventDefault();
                }

                track(damped(raw));
            },
            onTouchEnd = () => {
                originRef.current = undefined;

                release();
            },
            onWheel = (event: WheelEvent) => {
                if (refreshRef.current === undefined || phaseRef.current === 'refreshing') {
                    return;
                }

                if (element.scrollTop > 0) {
                    if (phaseRef.current === 'pulling') {
                        cancel();
                    }

                    return;
                }

                const now = Date.now(),
                    idle = now - lastWheelRef.current > settleDelay;

                lastWheelRef.current = now;

                if (phaseRef.current !== 'pulling') {
                    if (!idle || event.deltaY >= 0) {
                        return;
                    }

                    begin();
                }

                rawRef.current = Math.max(rawRef.current - event.deltaY / wheelScale, 0);

                track(damped(rawRef.current));

                if (settleRef.current !== undefined) {
                    clearTimeout(settleRef.current);
                }

                settleRef.current = setTimeout(() => {
                    settleRef.current = undefined;

                    release();
                }, settleDelay);
            };

        element.addEventListener('touchstart', onTouchStart, { passive: true });
        element.addEventListener('touchmove', onTouchMove, { passive: false });
        element.addEventListener('touchend', onTouchEnd, { passive: true });
        element.addEventListener('touchcancel', onTouchEnd, { passive: true });
        element.addEventListener('wheel', onWheel, { passive: true });

        return () => {
            element.removeEventListener('touchstart', onTouchStart);
            element.removeEventListener('touchmove', onTouchMove);
            element.removeEventListener('touchend', onTouchEnd);
            element.removeEventListener('touchcancel', onTouchEnd);
            element.removeEventListener('wheel', onWheel);

            if (settleRef.current !== undefined) {
                clearTimeout(settleRef.current);
            }

            if (springRef.current !== undefined) {
                clearTimeout(springRef.current);
            }

            if (frameRef.current !== undefined) {
                cancelAnimationFrame(frameRef.current);
            }
        };
    }, []);

    return (
        <div className={cn('relative', fill && 'size-full')}>
            <div
                ref={indicatorRef}
                className={cn('pointer-events-none absolute inset-x-0 top-0 flex h-0 items-center justify-center overflow-hidden opacity-0', layer.base)}
            >
                <div ref={glyphRef} className='text-txt-muted'>
                    {refreshing ? <Spinner size={18} /> : <Loader size={18} />}
                </div>
            </div>

            <div ref={viewportRef} className='size-full overflow-y-auto overscroll-contain'>
                {children}
            </div>

            <ScrollBar viewportRef={viewportRef} />
        </div>
    );
}
