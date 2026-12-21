import fs from 'fs';
import path from 'path';
import { randomCode, randomInt, randomItem, randomTag, randomTags } from '../../utils/RandomUtils';
import type { ActionItemData, ActionItemType } from '../../pages/action-items/ActionItemFormPage';

interface ActionItemRules {
  priorities: string[];
  storyStatuses: string[];
  storyPoints: { min: number; max: number };
  tagsPerItem: number;
  builtinMenuLabels: string[];
  menuNonTypeLabelPrefixes: string[];
}

// Option lists, value ranges and menu label rules live in action-item.data.json, not in code.
const rules: ActionItemRules = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'action-item.data.json'), 'utf8'),
);

/** Menu labels of the built-in types, and label prefixes that are not types. Used to find custom types. */
export const menuDiscoveryRules = {
  builtinLabels: rules.builtinMenuLabels,
  nonTypePrefixes: rules.menuNonTypeLabelPrefixes,
};

/** Builds one action item with random values for the given type, assigned to the given user. */
export function randomActionItem(type: ActionItemType, assignee: string): ActionItemData {
  const code = randomCode();
  const isStory = type === 'Story';
  return {
    type,
    title: `${type} auto ${code}`,
    priority: randomItem(rules.priorities),
    assignee,
    description: `Automated ${type.toLowerCase()} created with code ${code}.`,
    tags: randomTags(rules.tagsPerItem, type.toLowerCase()),
    ...(isStory
      ? {
          status: randomItem(rules.storyStatuses),
          points: randomInt(rules.storyPoints.min, rules.storyPoints.max),
          acceptanceCriteria: `Given random input ${code}, when the story is opened, then the criteria are shown.`,
        }
      : {}),
  };
}

export interface ActionItemEdit {
  title: string;
  priority: string;
  description: string;
  tag: string;
}

/** Random new values for editing an existing item. */
export function randomActionItemEdit(type: ActionItemType): ActionItemEdit {
  const code = randomCode();
  return {
    title: `${type} edited ${code}`,
    priority: randomItem(rules.priorities),
    description: `Edited ${type.toLowerCase()} with code ${code}.`,
    tag: randomTag(type.toLowerCase()),
  };
}
