import { ethers } from 'ethers';
import type { CallSummary } from '../type/dapp';

/** At or above this an allowance is unlimited in practice; wallets and routers approve max-uint. */
const unlimitedFloor = 1n << 255n;

interface Known {
    name: string;
    types: string[];
    /** Argument indexes of the spender, the payee and the amount. */
    spender?: number;
    recipient?: number;
    amount?: number;
    approval: boolean;
}

const abi: Record<string, Known> = {},
    register = (signature: string, detail: Omit<Known, 'name' | 'types'>) => {
        const open = signature.indexOf('(');

        abi[ethers.id(signature).slice(0, 10)] = {
            name: signature.slice(0, open),
            types: signature.slice(open + 1, -1).split(','),
            ...detail
        };
    };

register('approve(address,uint256)', { amount: 1, approval: true, spender: 0 });
register('setApprovalForAll(address,bool)', { approval: true, spender: 0 });
register('increaseAllowance(address,uint256)', { amount: 1, approval: true, spender: 0 });
register('transfer(address,uint256)', { amount: 1, approval: false, recipient: 0 });
register('transferFrom(address,address,uint256)', { amount: 2, approval: false });

export const readCalldata = (data: string): CallSummary | undefined => {
    if (!data.startsWith('0x') || data.length < 10) {
        return undefined;
    }

    const selector = data.slice(0, 10).toLowerCase(),
        bytes = (data.length - 2) / 2,
        known = abi[selector],
        plain = {
            approval: known?.approval ?? false,
            bytes,
            method: known?.name ?? '',
            recipient: '',
            revoke: false,
            selector,
            spender: '',
            unlimited: false
        };

    if (known === undefined) {
        return plain;
    }

    try {
        const args = ethers.AbiCoder.defaultAbiCoder().decode(known.types, `0x${data.slice(10)}`),
            spender = known.spender === undefined ? '' : String(args[known.spender]),
            recipient = known.recipient === undefined ? '' : String(args[known.recipient]),
            // oxlint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
            amount = known.amount === undefined ? undefined : (args[known.amount] as bigint),
            flagAt = known.types.indexOf('bool'),
            blanket = flagAt !== -1 && args[flagAt] === true,
            revoke = (known.name === 'approve' && amount === 0n) || (known.name === 'setApprovalForAll' && !blanket),
            approval = known.approval && !revoke;

        return {
            ...plain,
            amount,
            approval,
            recipient,
            revoke,
            spender,
            unlimited: approval && (blanket || (amount !== undefined && amount >= unlimitedFloor))
        };
    } catch {
        // The selector is known even though the payload does not decode, so say that much.
        return plain;
    }
};
