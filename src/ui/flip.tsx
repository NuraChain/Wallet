import { useLayoutEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { animate, motion } from 'motion/react';

import { duration, ease } from './motion';

const cross = { duration: duration.surface, ease: ease.out };

/**
 * Two boxes, one above the other, that trade places each time `turn` changes. Their contents have already traded by
 * the time this runs, so each box starts where the other one stood and slides home, and the pair seem to pass each other.
 */
export function FlipPair({ turn, first, second }: { turn: number; first: ReactNode; second: ReactNode }) {
    const top = useRef<HTMLDivElement>(null),
        bottom = useRef<HTMLDivElement>(null),
        seen = useRef(turn);

    useLayoutEffect(() => {
        if (turn === seen.current || top.current === null || bottom.current === null) {
            return;
        }

        seen.current = turn;

        const gap = bottom.current.offsetTop - top.current.offsetTop;

        animate(top.current, { transform: [`translateY(${gap}px)`, 'translateY(0px)'] }, cross);
        animate(bottom.current, { transform: [`translateY(${-gap}px)`, 'translateY(0px)'] }, cross);
    }, [turn]);

    return (
        <div className='flex flex-col gap-3'>
            <div ref={top}>{first}</div>

            <div ref={bottom}>{second}</div>
        </div>
    );
}

/** A glyph that turns half a circle each time `turn` changes, as the boxes it flips trade places. */
export function FlipGlyph({ turn, children }: { turn: number; children: ReactNode }) {
    return (
        <motion.span className='flex' initial={false} animate={{ rotate: turn * 180 }} transition={cross}>
            {children}
        </motion.span>
    );
}
