import { useEffect, useState } from 'react';

import { imageCache } from '../core/image';
import { resolveSiteIcon } from '../core/site.icon';
import type { ImageKind } from '../type/token';

// Each answer is kept with the request it answers, so a new url shows nothing until its own answer arrives.
export const useCachedImage = (url: string, kind: ImageKind = 'unknown') => {
    const key = `${kind} ${url}`,
        [found, setFound] = useState({ key: '', source: '' });

    useEffect(() => {
        let live = true;

        if (url.length === 0) {
            return;
        }

        void imageCache.get(url, kind).then((value) => {
            if (live) {
                setFound({ key: `${kind} ${url}`, source: value.length > 0 ? value : url });
            }
        });

        return () => {
            live = false;
        };
    }, [url, kind]);

    return found.key === key ? found.source : '';
};

/** Empty while the lookup runs and for a host that offers nothing, which leaves the lettered box on screen. */
export const useSiteIcon = (url: string) => {
    const [found, setFound] = useState({ icon: '', url: '' });

    useEffect(() => {
        let live = true;

        if (url.length === 0) {
            return;
        }

        void resolveSiteIcon(url).then((value) => {
            if (live) {
                setFound({ icon: value, url });
            }
        });

        return () => {
            live = false;
        };
    }, [url]);

    return found.url === url ? found.icon : '';
};
