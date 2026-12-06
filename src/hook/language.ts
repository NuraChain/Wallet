import { useSyncExternalStore } from 'react';

import { getLanguageCode, subscribeLanguage } from '../utility/language';
import type { LanguageType } from '../type/app';

export const useLanguage = (): LanguageType => useSyncExternalStore(subscribeLanguage, getLanguageCode);
