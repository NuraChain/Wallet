import TransactionRow from './dashboard.transaction';

import StatusBlock from '../../ui/state';
import ListCard from '../../ui/list';

import { T } from '../../utility/language';
import { useOnline } from '../../hook/connection';
import { Vertical } from '../../ui/stack';
import type { Transaction } from '../../type/wallet';

const preview = 10;

export default function DashboardActivity({
    items,
    loading,
    notice,
    canOpen,
    onOpen
}: {
    items: Transaction[];
    loading: boolean;
    notice: string;
    canOpen: boolean;
    onOpen: (hash: string) => void;
}) {
    const online = useOnline(),
        emptyText = () => {
            if (!online) {
                return T('Dashboard.Activity.Offline');
            }

            return notice.length > 0 ? T('Dashboard.Activity.Unavailable') : T('Dashboard.Activity.Empty');
        };

    return (
        <Vertical gap={2}>
            {items.length > 0 && (
                <ListCard>
                    {items.slice(0, preview).map((item) => (
                        <TransactionRow key={item.id} item={item} canOpen={canOpen} onOpen={onOpen} />
                    ))}
                </ListCard>
            )}

            {loading && items.length === 0 && <StatusBlock panel state='loading' text={T('Dashboard.Activity.Loading')} />}

            {!loading && items.length === 0 && <StatusBlock panel text={emptyText()} />}
        </Vertical>
    );
}
