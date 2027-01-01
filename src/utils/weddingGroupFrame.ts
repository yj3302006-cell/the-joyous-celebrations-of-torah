import { WeddingGroup, WeddingLabel } from '../types/wedding';

export function getWeddingGroupFrame(
  groupIds: string[] = [],
  groups: WeddingGroup[],
  groupNames: string[] = []
): WeddingGroup | null {
  let thickestFrame: WeddingGroup | null = null;

  const matchedGroups = groups.filter((group) =>
    groupIds.includes(group.id)
    || groupNames.includes(group.name)
    || group.legacyNames.some((legacyName) => groupNames.includes(legacyName))
  );

  matchedGroups.forEach((group) => {
    if (
      group?.borderEnabled
      && (!thickestFrame || group.borderWidth > thickestFrame.borderWidth)
    ) {
      thickestFrame = group;
    }
  });

  return thickestFrame;
}

export function getWeddingCardFrame(
  groupIds: string[] = [],
  groups: WeddingGroup[],
  groupNames: string[] = [],
  labelIds: string[] = [],
  labels: WeddingLabel[] = []
): Pick<WeddingGroup, 'borderColor' | 'borderWidth'> | null {
  const thickestLabelFrame = labelIds
    .map((labelId) => labels.find((label) => label.id === labelId))
    .filter((label): label is WeddingLabel => Boolean(label?.borderEnabled))
    .reduce<WeddingLabel | null>(
      (thickest, label) => !thickest || label.borderWidth > thickest.borderWidth ? label : thickest,
      null
    );

  return thickestLabelFrame || getWeddingGroupFrame(groupIds, groups, groupNames);
}
