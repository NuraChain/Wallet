import { Children, useEffect, useRef, useState } from 'react';
import type { ReactNode, PointerEvent as ReactPointerEvent } from 'react';

import { cn } from '../utility/cn';

/** How long a slide takes to move into place, in ms. */
const speed = 300,
    /** A flick shorter than this changes the slide however short it was; a slower drag must pass half the width. */
    flickTime = 300,
    flickMin = 10,
    /** Two frames: one to paint a jump made without a transition, one before the move that follows it. */
    afterPaint = (run: () => void) => {
        requestAnimationFrame(() => {
            requestAnimationFrame(run);
        });
    };

/**
 * The intro's slides: swiped or dragged one at a time, looping past either end, with a dot per slide
 * that jumps to it. The loop holds a copy of the last slide before the first and of the first after
 * the last; moving onto a copy, the track then jumps to the slide it copies, without a transition.
 * `autoplay` moves on every so many ms, restarting after each change and pausing under a mouse.
 */
export default function IntroSlides({ dir, autoplay, children }: { dir: 'ltr' | 'rtl'; autoplay?: number; children: ReactNode }) {
    const slides = Children.toArray(children),
        count = slides.length,
        frameRef = useRef<HTMLDivElement>(null),
        dragRef = useRef<{ x: number; y: number; at: number; width: number; axis?: 'x' | 'y' } | undefined>(undefined),
        [place, setPlace] = useState(1),
        [moving, setMoving] = useState(false),
        [offset, setOffset] = useState(0),
        [dragging, setDragging] = useState(false),
        [hovered, setHovered] = useState(false),
        // Read by moves started from a timer or a frame later, which would otherwise see a stale place.
        placeRef = useRef(place);

    useEffect(() => {
        placeRef.current = place;
    }, [place]);

    const rtl = dir === 'rtl',
        current = (((place - 1) % count) + count) % count,
        moveTo = (target: (from: number) => number) => {
            const from = placeRef.current;

            if (from > 0 && from <= count) {
                setMoving(true);
                setPlace(target(from));

                return;
            }

            const real = from === 0 ? count : 1;

            setMoving(false);
            setPlace(real);

            afterPaint(() => {
                setMoving(true);
                setPlace(target(real));
            });
        },
        // The timer runs the latest move without restarting each time the component renders.
        moveRef = useRef(moveTo);

    useEffect(() => {
        moveRef.current = moveTo;
    });

    useEffect(() => {
        if (autoplay === undefined || dragging || hovered || count < 2) {
            return;
        }

        const timer = setTimeout(() => {
            moveRef.current((from) => from + 1);
        }, autoplay);

        return () => {
            clearTimeout(timer);
        };
    }, [autoplay, dragging, hovered, count, place]);

    const onSettled = () => {
            if (place === 0 || place === count + 1) {
                setMoving(false);
                setPlace(place === 0 ? count : 1);
            }
        },
        onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
            if (event.button !== 0 || count < 2) {
                return;
            }

            dragRef.current = { at: event.timeStamp, width: frameRef.current?.clientWidth ?? 0, x: event.clientX, y: event.clientY };
        },
        onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
            const drag = dragRef.current;

            if (drag === undefined || drag.width === 0) {
                return;
            }

            const dx = event.clientX - drag.x,
                dy = event.clientY - drag.y;

            if (drag.axis === undefined) {
                if (Math.abs(dx) < 4 && Math.abs(dy) < 4) {
                    return;
                }

                drag.axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';

                if (drag.axis === 'x') {
                    event.currentTarget.setPointerCapture(event.pointerId);

                    // Off a copy at either end first, so the drag never runs out of slides.
                    const from = placeRef.current;

                    if (from === 0 || from === count + 1) {
                        setPlace(from === 0 ? count : 1);
                    }

                    setMoving(false);
                    setDragging(true);
                }
            }

            if (drag.axis === 'x') {
                setOffset(Math.max(-drag.width, Math.min(drag.width, dx)));
            }
        },
        onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
            const drag = dragRef.current;

            dragRef.current = undefined;

            if (drag?.axis !== 'x') {
                return;
            }

            if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                event.currentTarget.releasePointerCapture(event.pointerId);
            }

            const dx = event.clientX - drag.x,
                flick = event.timeStamp - drag.at < flickTime && Math.abs(dx) > flickMin,
                step = flick || Math.abs(dx) > drag.width / 2 ? Math.sign(dx) * (rtl ? 1 : -1) : 0;

            setDragging(false);
            setOffset(0);
            setMoving(true);
            setPlace((from) => from + step);
        },
        items = count > 1 ? [slides[count - 1], ...slides, slides[0]] : slides,
        shift = (count > 1 ? place : 0) * (rtl ? 100 : -100);

    return (
        <div
            ref={frameRef}
            dir={dir}
            onPointerEnter={(event) => {
                if (event.pointerType === 'mouse') {
                    setHovered(true);
                }
            }}
            onPointerLeave={() => {
                setHovered(false);
            }}
            className='relative mt-4 min-h-0 w-full flex-1 overflow-hidden sm:mt-8'
        >
            <div
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
                onTransitionEnd={(event) => {
                    if (event.target === event.currentTarget) {
                        onSettled();
                    }
                }}
                style={{
                    transform: `translate3d(calc(${shift}% + ${offset}px), 0, 0)`,
                    transition: moving ? `transform ${speed}ms ease` : 'none'
                }}
                className='flex h-full touch-pan-y'
            >
                {items.map((slide, index) => (
                    // A copy and the slide it copies are told apart by their place in the track.
                    // oxlint-disable-next-line react/no-array-index-key
                    <div key={index} className='h-full w-full shrink-0'>
                        {slide}
                    </div>
                ))}
            </div>

            {count > 1 && (
                <div className='absolute inset-x-0 bottom-6 flex justify-center gap-2'>
                    {slides.map((_, index) => (
                        <button
                            // oxlint-disable-next-line react/no-array-index-key
                            key={index}
                            type='button'
                            onClick={() => {
                                moveTo(() => index + 1);
                            }}
                            className={cn(
                                'size-2.5 cursor-pointer rounded-full bg-btn-primary transition-transform duration-(--duration-surface) outline-none focus-visible:ring-2 focus-visible:ring-focus-ring',
                                index === current ? 'scale-125' : 'opacity-20'
                            )}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}
