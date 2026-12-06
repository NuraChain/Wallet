import { ArrowRight, House, Monitor, Smartphone, Trash } from 'lucide-react';

import Text from '../../ui/text';
import Button from '../../ui/button';
import SectionHeader from '../../ui/section';
import { Modal, ModalHeader } from '../../ui/modal';

import { T } from '../../utility/language';

import { Horizontal } from '../../ui/stack';
import type { BrowserView } from '../../type/browser';

const viewMap: { view: BrowserView; label: string; icon: typeof Monitor }[] = [
    { view: 'mobile', label: 'Dashboard.Browser.ViewMobile', icon: Smartphone },
    { view: 'desktop', label: 'Dashboard.Browser.ViewDesktop', icon: Monitor }
];

const readableSize = (bytes: number) => {
    if (bytes < 1024) {
        return `${bytes} B`;
    }

    if (bytes < 1024 * 1024) {
        return `${Math.round(bytes / 1024)} KB`;
    }

    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export default function DashboardBrowserSettings({
    view,
    visits,
    icons,
    blocked,
    iconBytes,
    connections,
    onView,
    onClear,
    onClearCache,
    onDisconnect,
    page,
    onClose
}: {
    view: BrowserView;
    visits: number;
    icons: number;
    blocked: number;
    iconBytes: number;
    connections: number;
    onView: (view: BrowserView) => void;
    onClear: () => void;
    onClearCache: () => void;
    onDisconnect: () => void;
    /** The open page's own steps, which the bar over it has no room for; undefined on the start page. */
    page?: { canForward: boolean; onForward: () => void; onHome: () => void };
    onClose: () => void;
}) {
    return (
        <Modal scroll onClose={onClose}>
            <ModalHeader title={T('Dashboard.Browser.Settings')} onClose={onClose} />

            {page !== undefined && (
                <Horizontal gap={2} even>
                    <Button variant='muted' size='action' disabled={!page.canForward} onClick={page.onForward}>
                        <ArrowRight size={16} className='shrink-0 rtl:rotate-180' />

                        {T('Dashboard.Browser.Forward')}
                    </Button>

                    <Button variant='muted' size='action' onClick={page.onHome}>
                        <House size={16} className='shrink-0' />

                        {T('Dashboard.Browser.Home')}
                    </Button>
                </Horizontal>
            )}

            <SectionHeader title={T('Dashboard.Browser.View')} />

            <Horizontal gap={2} even>
                {viewMap.map((item) => (
                    <Button
                        key={item.view}
                        variant={item.view === view ? 'primary' : 'muted'}
                        size='action'
                        disabled={item.view === view}
                        onClick={() => {
                            onView(item.view);
                        }}
                        current
                    >
                        <item.icon size={16} className='shrink-0' />

                        {T(item.label)}
                    </Button>
                ))}
            </Horizontal>

            <Text text={T('Dashboard.Browser.ViewNote')} />

            <SectionHeader title={T('Dashboard.Browser.Connected')} />

            <Text variant='body' text={T('Dashboard.Browser.ConnectedCount', String(connections))} />

            <Text text={T('Dashboard.Browser.ConnectedNote')} />

            <Horizontal gap={2} even>
                <Button dim variant='danger' size='action' disabled={connections === 0} onClick={onDisconnect}>
                    <Trash size={16} className='shrink-0' />

                    {T('Dashboard.Browser.ConnectedClear')}
                </Button>
            </Horizontal>

            <SectionHeader title={T('Dashboard.Browser.History')} />

            <Text variant='body' text={T('Dashboard.Browser.HistoryCount', String(visits))} />

            <Horizontal gap={2} even>
                <Button dim variant='danger' size='action' disabled={visits === 0} onClick={onClear}>
                    <Trash size={16} className='shrink-0' />

                    {T('Dashboard.Browser.Clear')}
                </Button>
            </Horizontal>

            <SectionHeader title={T('Dashboard.Browser.Cache')} />

            <Text variant='body' text={T('Dashboard.Browser.CacheSize', String(icons), readableSize(iconBytes))} />

            <Text text={T('Dashboard.Browser.CacheNote')} />

            <Horizontal gap={2} even>
                <Button dim variant='danger' size='action' disabled={icons === 0 && blocked === 0} onClick={onClearCache}>
                    <Trash size={16} className='shrink-0' />

                    {T('Dashboard.Browser.CacheClear')}
                </Button>
            </Horizontal>
        </Modal>
    );
}
