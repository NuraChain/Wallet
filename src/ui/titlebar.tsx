import { Minus, Monitor, Smartphone, X } from 'lucide-react';
import { useIsWindows } from '../hook/platform';
import { useLanguage } from '../hook/language';
import { useCallback, useState } from 'react';
import { LogicalSize, getCurrentWindow } from '@tauri-apps/api/window';

import Text from './text';

import { layer } from './container';
import Button from './button';

import { T } from '../utility/language';

import Logo from '../assets/image/logo.png';
import { Horizontal } from './stack';

const mobileSize = { height: 640, width: 360 };

export default function TitleBar() {
    const isWindows = useIsWindows();

    useLanguage();

    const [wide, setWide] = useState(false),
        onMinimize = useCallback(() => {
            void getCurrentWindow().minimize();
        }, []),
        onToggleSize = useCallback(() => {
            const run = async () => {
                const current = getCurrentWindow(),
                    next = !wide;

                await current.setSize(
                    next ? new LogicalSize(window.screen.availWidth, window.screen.availHeight) : new LogicalSize(mobileSize.width, mobileSize.height)
                );

                await current.center();

                setWide(next);
            };

            void run();
        }, [wide, setWide]),
        onClose = useCallback(() => {
            void getCurrentWindow().hide();
        }, []);

    if (!isWindows) {
        return;
    }

    const controlMap = [
        { action: onMinimize, icon: <Minus size={16} />, key: 'minimize' },
        { action: onToggleSize, icon: wide ? <Smartphone size={16} /> : <Monitor size={16} />, key: 'size' },
        { action: onClose, icon: <X size={16} />, key: 'close' }
    ];

    return (
        <div
            dir='ltr'
            data-tauri-drag-region
            onDoubleClick={onToggleSize}
            className={`absolute inset-x-0 ${layer.chrome} flex h-8 cursor-pointer items-center justify-between`}
        >
            <Horizontal align='center' gap={2} px={2}>
                <img src={Logo} alt='' className='size-4' />

                <Text variant='captionStrong' text={T('App.Name')} />
            </Horizontal>

            <Horizontal fill='height'>
                {controlMap.map((item) => (
                    <Button key={item.key} onClick={item.action} variant='window' icon={item.icon} />
                ))}
            </Horizontal>
        </div>
    );
}
