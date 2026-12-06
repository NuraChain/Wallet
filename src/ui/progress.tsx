import { motion } from 'motion/react';

import { transition } from './motion';

/** A short track that fills once, slowly, while something with no measurable progress loads. */
export default function ProgressBar() {
    return (
        <div role='progressbar' className='relative h-0.5 w-32 overflow-hidden rounded-full bg-base-3'>
            <motion.span
                initial={{ transform: 'scaleX(0)' }}
                animate={{ transform: 'scaleX(1)' }}
                transition={transition.wait}
                className='absolute inset-0 origin-left rounded-full bg-txt-accent rtl:origin-right'
            />
        </div>
    );
}
