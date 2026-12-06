import { useRef, useState } from 'react';
import { Check, PenLine, Plus, Trash } from 'lucide-react';

import Text from '../../ui/text';
import Alert from '../../ui/alert';
import Button from '../../ui/button';
import { GlassTile } from '../../ui/glass';
import SiteIcon from '../site.icon';
import SiteForm from '../site.form';
import ScrollBar from '../../ui/scrollbar';
import ConfirmDialog from '../../ui/confirm';

import { T } from '../../utility/language';
import { getSiteHost, managesSiteDevices } from '../../core/browser';
import { Horizontal, Vertical } from '../../ui/stack';
import type { BrowserFavorite, BrowserVisit } from '../../type/browser';
import { Grid } from '../../ui/wrap';

function BrowserShortcut({ url, name, symbol, title, onPick }: { url: string; name: string; symbol?: string; title?: string; onPick: (url: string) => void }) {
    return (
        <Button
            title={title}
            variant='muted'
            onClick={() => {
                onPick(url);
            }}
            size='siteRow'
        >
            <SiteIcon url={url} symbol={symbol ?? name} />

            <Text variant='body' dir='ltr' squeeze='x' grow truncate text={name} />
        </Button>
    );
}

/** LTR in every language: a favicon and its domain are an LTR pair. */
function FavoriteCard({ item, grow = false, onPick }: { item: BrowserFavorite; grow?: boolean; onPick: (item: BrowserFavorite) => void }) {
    return (
        <Button
            dir='ltr'
            variant='chip'
            title={item.url}
            onClick={() => {
                onPick(item);
            }}
            size='siteCard'
            squeeze='x'
            grow={grow}
        >
            <SiteIcon primary url={item.url} symbol={item.name} size={9} />

            <Vertical squeeze='x' grow>
                <Text variant='body' truncate text={item.name} />

                <Text dir='ltr' truncate text={getSiteHost(item.url)} />
            </Vertical>
        </Button>
    );
}

export default function DashboardBrowserStart({
    favorites,
    visits,
    notice,
    onOpen,
    onFavoriteSave,
    onFavoriteRemove
}: {
    favorites: BrowserFavorite[];
    visits: BrowserVisit[];
    notice: string;
    onOpen: (url: string) => void;
    onFavoriteSave: (item: BrowserFavorite) => void;
    onFavoriteRemove: (id: string) => void;
}) {
    const viewportRef = useRef<HTMLDivElement>(null);

    const [editing, setEditing] = useState(false);

    const [editor, setEditor] = useState<BrowserFavorite | boolean>(false);
    const [removing, setRemoving] = useState<BrowserFavorite | undefined>(undefined);

    return (
        <Vertical relative fill='both'>
            <Vertical ref={viewportRef} fill='both' gap={5} scroll='y' p={4} pb='bar'>
                <Horizontal align='center' justify='between' gap={2}>
                    <Text as='h2' variant='heading' squeeze='x' truncate text={T('Dashboard.Browser.Start')} />

                    {(editing || favorites.length > 0) && (
                        <Button
                            variant='muted'
                            size='small'
                            onClick={() => {
                                setEditing(!editing);
                            }}
                            leftIcon={editing ? <Check size={14} /> : <PenLine size={14} />}
                            text={editing ? T('Dashboard.Browser.FavoriteDone') : T('Dashboard.Browser.FavoriteManage')}
                            shrink={false}
                        />
                    )}
                </Horizontal>

                {editing ? (
                    <Vertical gap={2}>
                        {favorites.map((item) => (
                            <Horizontal key={item.id} align='center' gap={2}>
                                <FavoriteCard
                                    item={item}
                                    grow
                                    onPick={() => {
                                        setEditor(item);
                                    }}
                                />

                                <Button
                                    variant='danger'
                                    size='icon'
                                    onClick={() => {
                                        setRemoving(item);
                                    }}
                                    shrink={false}
                                    icon={<Trash size={16} />}
                                />
                            </Horizontal>
                        ))}

                        <Button
                            variant='normal'
                            size='action'
                            onClick={() => {
                                setEditor(true);
                            }}
                            leftIcon={<Plus size={16} />}
                            text={T('Dashboard.Browser.FavoriteAdd')}
                        />
                    </Vertical>
                ) : (
                    <Grid look='tiles'>
                        {favorites.map((item) => (
                            <GlassTile
                                key={item.id}
                                title={item.url}
                                label={item.name}
                                icon={<SiteIcon primary url={item.url} symbol={item.name} size={12} />}
                                onClick={() => {
                                    onOpen(item.url);
                                }}
                            />
                        ))}

                        <GlassTile
                            label={T('Dashboard.Browser.FavoriteAdd')}
                            icon={<Plus size={28} />}
                            onClick={() => {
                                setEditor(true);
                            }}
                        />
                    </Grid>
                )}

                {!editing && visits.length > 0 && (
                    <Vertical gap={2}>
                        <Text as='h3' variant='title' text={T('Dashboard.Browser.Recent')} />

                        <Grid look='recent'>
                            {visits.map((item) => (
                                <BrowserShortcut
                                    key={item.url}
                                    url={item.url}
                                    name={getSiteHost(item.url)}
                                    symbol={getSiteHost(item.url).toUpperCase()}
                                    title={item.url}
                                    onPick={onOpen}
                                />
                            ))}
                        </Grid>
                    </Vertical>
                )}

                {notice.length > 0 && (
                    <Vertical mt='auto' gap={1}>
                        <Text variant='caption' text={T('Dashboard.Browser.Hint')} />

                        <Alert dir='ltr' size='dense' textAlign='start' mono text={notice} />
                    </Vertical>
                )}
            </Vertical>

            <ScrollBar viewportRef={viewportRef} />

            {editor !== false && (
                <SiteForm
                    item={editor === true ? undefined : editor}
                    title={editor === true ? T('Dashboard.Browser.FavoriteAdd') : T('Dashboard.Browser.FavoriteEdit')}
                    devices={managesSiteDevices()}
                    onSave={(item) => {
                        onFavoriteSave(item);
                        setEditor(false);
                    }}
                    onClose={() => {
                        setEditor(false);
                    }}
                />
            )}

            {removing !== undefined && (
                <ConfirmDialog
                    title={T('Dashboard.Browser.FavoriteRemove')}
                    message={T('Dashboard.Browser.FavoriteRemoveConfirm', removing.name)}
                    onCancel={() => {
                        setRemoving(undefined);
                    }}
                    onConfirm={() => {
                        onFavoriteRemove(removing.id);
                        setRemoving(undefined);
                    }}
                />
            )}
        </Vertical>
    );
}
