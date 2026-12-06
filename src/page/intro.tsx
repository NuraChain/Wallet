import { AnimatePresence, useReducedMotion } from 'motion/react';
import { Download, Globe, Moon, CirclePlus, Sun, ChevronDown, ChevronRight, type LucideIcon } from 'lucide-react';
import { useCallback, useState, type ReactNode } from 'react';

import Text from '../ui/text';
import Alert from '../ui/alert';
import Button from '../ui/button';
import PageContainer from '../ui/container';
import IntroSlides from '../ui/intro.slides';
import IntroImport from '../component/intro/intro.import';
import IntroWallet from '../component/intro/intro.wallet';
import IntroLanguage from '../component/intro/intro.language';

import { Vertical } from '../ui/stack';

import { takeErased } from '../core/erase';
import { getTheme, setTheme } from '../utility/theme';
import { getDirection, getLanguage, T } from '../utility/language';
import { IntroArtConnect, IntroArtDecentralized, IntroArtSecure } from '../ui/intro.art';

import { IntroBar, IntroSlide, Screen } from '../ui/screen';

const slideMap = [
    {
        art: IntroArtConnect,
        header: 'Intro.Connect.Header',
        message: 'Intro.Connect.Message'
    },
    {
        art: IntroArtDecentralized,
        header: 'Intro.Decentralized.Header',
        message: 'Intro.Decentralized.Message'
    },
    {
        art: IntroArtSecure,
        header: 'Intro.Secure.Header',
        message: 'Intro.Secure.Message'
    }
];

const entryMap: { key: string; icon: LucideIcon; label: string; variant: 'primary' | 'normal'; page: (close: () => void) => ReactNode }[] = [
    { key: 'create', icon: CirclePlus, label: 'Intro.Create', variant: 'primary', page: (close) => <IntroWallet onClose={close} /> },
    { key: 'import', icon: Download, label: 'Intro.Import', variant: 'normal', page: (close) => <IntroImport onClose={close} /> }
];

export default function IntroPage() {
    const reducedMotion = useReducedMotion();

    const [subPage, setSubPage] = useState<ReactNode>();
    const [theme, setThemeState] = useState(getTheme());

    const [deleted] = useState(takeErased);

    const onCloseSub = useCallback(() => {
        setSubPage(undefined);
    }, []);

    const toggleTheme = useCallback(() => {
        const next = getTheme() === 'light' ? 'dark' : 'light';

        setThemeState(next);

        void setTheme(next);
    }, []);

    return (
        <Screen enter='rise'>
            <AnimatePresence>{subPage}</AnimatePresence>

            <PageContainer variant='intro'>
                <Vertical mx='auto' fill='both' maxWidth='lg'>
                    <IntroBar>
                        <Button
                            variant='normal'
                            onClick={() => {
                                setSubPage(<IntroLanguage onClose={onCloseSub} />);
                            }}
                            size='picker'
                            shrink
                        >
                            <Globe size={16} className='shrink-0' />

                            <Text variant='inherit' truncate size='small' text={T('Intro.Language')} />

                            <ChevronDown size={16} className='shrink-0' />
                        </Button>

                        <Button
                            variant='normal'
                            size='iconLarge'
                            onClick={toggleTheme}
                            shrink={false}
                            icon={theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
                        />
                    </IntroBar>

                    <IntroSlides key={getLanguage().code} dir={getDirection()} autoplay={reducedMotion ? undefined : 8000}>
                        {slideMap.map((slide) => (
                            <IntroSlide key={slide.header}>
                                <slide.art />

                                <Text as='h1' variant='title' align='center' scaleUp text={T(slide.header)} />

                                <Text as='p' variant='caption' maxWidth='sm' align='center' scaleUp text={T(slide.message)} />
                            </IntroSlide>
                        ))}
                    </IntroSlides>

                    <Vertical shrink={false} gap={2}>
                        <Alert variant='success' size='banner' mx='auto' width='fit' text={deleted ? T('Intro.Deleted') : ''} />

                        {entryMap.map((item) => (
                            <Button
                                key={item.key}
                                variant={item.variant}
                                onClick={() => {
                                    setSubPage(item.page(onCloseSub));
                                }}
                                size='entry'
                            >
                                <item.icon size={32} className='shrink-0 p-1.5' />

                                <Text variant='inherit' grow truncate align='start' size='small' scaleUp text={T(item.label)} />

                                <ChevronRight size={16} className='shrink-0 rtl:rotate-180' />
                            </Button>
                        ))}

                        <Text mt={2} align='center' text={T('Intro.Version', __APP_VERSION__)} />
                    </Vertical>
                </Vertical>
            </PageContainer>
        </Screen>
    );
}
