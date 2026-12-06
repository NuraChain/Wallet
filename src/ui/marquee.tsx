import { useLayoutEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';

// Slow enough to read as it moves; each end holds still for a moment.
const speed = 30;
const hold = 0.15;

/** One line of text, centred when it fits; too long for its box, it slides to its end and back instead of being cut short. */
export default function Marquee({ text }: { text: string }) {
    const box = useRef<HTMLSpanElement>(null);
    const line = useRef<HTMLSpanElement>(null);

    // How far the line runs past the box, signed for the way it reads: a right-to-left line has its end on the left.
    const [overflow, setOverflow] = useState(0);

    useLayoutEffect(() => {
        const outer = box.current;
        const inner = line.current;

        if (outer === null || inner === null) {
            return undefined;
        }

        const measure = () => {
            const past = Math.max(inner.scrollWidth - outer.clientWidth, 0);

            setOverflow(getComputedStyle(outer).direction === 'rtl' ? past : -past);
        };

        measure();

        const observer = new ResizeObserver(measure);

        observer.observe(outer);
        observer.observe(inner);

        return () => {
            observer.disconnect();
        };
    }, [text]);

    const run = Math.abs(overflow) / speed / (1 - 2 * hold);

    // `dir='auto'` takes the text's own direction, so a long line starts from its first word whatever the page's direction.
    return (
        <span ref={box} dir='auto' className='block w-full overflow-hidden text-center text-small whitespace-nowrap text-txt-normal'>
            <motion.span
                ref={line}
                className='inline-block'
                initial={false}
                animate={overflow === 0 ? { x: 0 } : { x: [0, 0, overflow, overflow] }}
                transition={
                    overflow === 0 ? { duration: 0 } : { duration: run, ease: 'linear', repeat: Infinity, repeatType: 'reverse', times: [0, hold, 1 - hold, 1] }
                }
            >
                {text}
            </motion.span>
        </span>
    );
}
