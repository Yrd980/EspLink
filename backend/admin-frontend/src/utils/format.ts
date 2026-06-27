import dayjs from 'dayjs';
import type { PublicationLifecycleStatus } from '../types/contracts';

export function formatDateTime(value: string | null | undefined) {
  return value ? dayjs(value).format('YYYY-MM-DD HH:mm:ss') : '-';
}

export function formatNullable(value: string | number | null | undefined) {
  return value === null || value === undefined || value === '' ? '-' : String(value);
}

export function splitCsv(value: string | undefined) {
  return value
    ? value.split(',').map((item) => item.trim()).filter(Boolean)
    : [];
}

export function optionalNumber(value: unknown) {
  if (value === null || value === undefined || value === '') {
    return undefined;
  }
  return Number(value);
}

export function optionalNullableNumber(value: unknown) {
  if (value === null || value === undefined || value === '') {
    return null;
  }
  return Number(value);
}

export function optionalNullableString(value: unknown) {
  if (typeof value !== 'string') {
    return value ?? null;
  }
  return value.trim() === '' ? null : value;
}

export function statusColor(status: PublicationLifecycleStatus) {
  const colors: Record<PublicationLifecycleStatus, string> = {
    draft: 'default',
    published: 'green',
    disabled: 'orange',
    archived: 'red',
  };
  return colors[status];
}
