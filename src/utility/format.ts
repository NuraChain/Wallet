import { getLanguage } from './language';

export const shortAddress = (address: string, lead = 6, tail = 4) => {
    if (address.length <= lead + tail) {
        return address;
    }

    return `${address.slice(0, lead)}…${address.slice(-tail)}`;
};

export const formatUsd = (value: number) =>
    new Intl.NumberFormat('en-US', {
        currency: 'USD',
        maximumFractionDigits: value !== 0 && Math.abs(value) < 0.01 ? 6 : 2,
        minimumFractionDigits: 2,
        style: 'currency'
    }).format(value);

export const formatDate = (timestamp: number) => {
    if (!Number.isFinite(timestamp) || timestamp <= 0) {
        return '';
    }

    return new Intl.DateTimeFormat(getLanguage().code, { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(timestamp * 1000));
};

const ageUnits: { unit: Intl.RelativeTimeFormatUnit; size: number }[] = [
    { size: 60, unit: 'second' },
    { size: 60, unit: 'minute' },
    { size: 24, unit: 'hour' },
    { size: Number.POSITIVE_INFINITY, unit: 'day' }
];

export const formatAge = (at: number) => {
    if (!Number.isFinite(at) || at <= 0) {
        return '';
    }

    let amount = Math.max(0, Math.round((Date.now() - at) / 1000));

    for (const step of ageUnits) {
        if (amount < step.size) {
            return new Intl.RelativeTimeFormat(getLanguage().code, { numeric: 'auto' }).format(-amount, step.unit);
        }

        amount = Math.round(amount / step.size);
    }

    return '';
};

// A Persian or Arabic keyboard types its own digits and decimal mark; a number is read in Latin ones.
export const latinDigits = (value: string) =>
    value.replaceAll(/[٠-٩۰-۹٫]/gu, (char) => {
        if (char === '٫') {
            return '.';
        }

        const code = char.codePointAt(0) ?? 0;

        return String(code >= 0x06_f0 ? code - 0x06_f0 : code - 0x06_60);
    });

// Display only: a grouped amount no longer parses back into a number.
export const groupDigits = (amount: string) => amount.replace(/^[-+]?\d+/u, (whole) => whole.replaceAll(/(?<=\d)(?=(?:\d{3})+$)/gu, ','));

export const trimAmount = (amount: string, max = 6) => {
    if (!amount.includes('.')) {
        return groupDigits(amount);
    }

    const [whole, fraction] = amount.split('.'),
        cut = fraction.slice(0, max).replace(/0+$/u, '');

    return groupDigits(cut.length > 0 ? `${whole}.${cut}` : whole);
};
