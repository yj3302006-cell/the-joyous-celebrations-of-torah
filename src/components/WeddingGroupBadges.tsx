import React from 'react';
import {
  DEFAULT_WEDDING_GROUP_STYLE,
  WeddingGroup,
} from '../types/wedding';

interface WeddingGroupBadgesProps {
  groupIds?: string[];
  groupNames?: string[];
  groups: WeddingGroup[];
  className?: string;
}

export const WeddingGroupBadges: React.FC<WeddingGroupBadgesProps> = ({
  groupIds = [],
  groupNames = [],
  groups,
  className = '',
}) => {
  const selectedGroups = groupIds
    .map((groupId) => groups.find((group) => group.id === groupId))
    .filter((group): group is WeddingGroup => Boolean(group));

  const badges = selectedGroups.length
    ? selectedGroups
    : groupNames.map((name, index) => ({
        id: `${name}-${index}`,
        name,
        ...DEFAULT_WEDDING_GROUP_STYLE,
      }));

  const visibleBadges = badges.length
    ? badges
    : [{ id: 'unassigned', name: 'לא שויך לקבוצה', ...DEFAULT_WEDDING_GROUP_STYLE }];

  return (
    <span className={`inline-flex flex-wrap items-center justify-center gap-1.5 ${className}`}>
      {visibleBadges.map((group) => (
        <span
          key={group.id}
          className="box-border inline-flex min-h-7 max-w-full items-center justify-center rounded-full border px-2.5 py-1 text-center text-xs font-semibold leading-tight"
          style={{
            color: group.textColor,
            backgroundColor: group.backgroundColor,
            borderColor: group.borderColor,
            borderStyle: 'solid',
            borderWidth: '1px',
            direction: 'rtl',
            overflowWrap: 'anywhere',
          }}
        >
          <span className="block text-center leading-none">
            {group.name}
          </span>
        </span>
      ))}
    </span>
  );
};
