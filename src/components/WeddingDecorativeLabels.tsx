import React from 'react';
import { WeddingGroup, WeddingLabel } from '../types/wedding';

interface WeddingDecorativeLabelsProps {
  labelIds?: string[];
  labels: WeddingLabel[];
  className?: string;
  groupIds?: string[];
  groupNames?: string[];
  groups?: WeddingGroup[];
}

export const WeddingDecorativeLabels: React.FC<WeddingDecorativeLabelsProps> = ({
  labelIds = [],
  labels,
  className = '',
  groupIds = [],
  groupNames = [],
  groups = [],
}) => {
  const selectedLabels = labelIds
    .map((labelId) => labels.find((label) => label.id === labelId))
    .filter((label): label is WeddingLabel => Boolean(label));

  if (!selectedLabels.length) return null;

  const attachmentGroup = groups.find((group) =>
    groupIds.includes(group.id)
    || groupNames.includes(group.name)
    || group.legacyNames.some((legacyName) => groupNames.includes(legacyName))
  );

  return (
    <span className={`inline-flex flex-wrap items-center justify-center gap-1.5 ${className}`}>
      {selectedLabels.map((label) => (
        <span
          key={label.id}
          className="box-border inline-flex min-h-7 max-w-full items-center justify-center rounded-full border px-2.5 py-1 text-center text-xs font-semibold leading-tight"
          style={{
            color: label.textColor,
            backgroundColor: label.backgroundColor,
            borderColor: label.borderEnabled
              ? label.borderColor
              : attachmentGroup?.borderColor || label.borderColor,
            borderWidth: label.borderEnabled || attachmentGroup ? '2px' : '1px',
            direction: 'rtl',
            overflowWrap: 'anywhere',
          }}
        >
          <span className="block text-center leading-none">
            {label.name}
          </span>
        </span>
      ))}
    </span>
  );
};
