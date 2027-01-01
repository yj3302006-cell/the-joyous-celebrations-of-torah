import { Wedding, WeddingLabel } from '../types/wedding';

export function formatWeddingCycle(wedding: Wedding, labels: WeddingLabel[]): string {
  const cycle = wedding.groomCycle
    || wedding.groomShiur
    || wedding.groupNames?.join(', ')
    || '';
  const labelNames = (wedding.weddingLabelIds || [])
    .map((labelId) => labels.find((label) => label.id === labelId)?.name.trim() || '')
    .filter(Boolean);
  const labelsText = labelNames.length ? `(${labelNames.join(', ')})` : '';

  return [cycle, labelsText].filter(Boolean).join(' ');
}
