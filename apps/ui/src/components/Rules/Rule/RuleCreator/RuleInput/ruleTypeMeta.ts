/**
 * Shared rule property type metadata (icons, labels, and accepted custom value
 * labels) used across RuleInput and RulePropertyCombobox.
 */
import {
  AdjustmentsIcon,
  CalendarIcon,
  CheckCircleIcon,
  DocumentTextIcon,
  HashtagIcon,
  ViewListIcon,
} from '@heroicons/react/solid'
import type { MessageDescriptor } from '@lingui/core'
import { msg } from '@lingui/core/macro'

export enum RuleType {
  NUMBER = 0,
  DATE = 1,
  TEXT = 2,
  BOOL = 3,
  TEXT_LIST = 4,
}

export interface RuleTypeMeta {
  label: MessageDescriptor
  iconClass: string
  badgeClass: string
  Icon: typeof HashtagIcon
  customValueLabels: readonly MessageDescriptor[]
}

export const RULE_TYPE_META: Record<RuleType, RuleTypeMeta> = {
  [RuleType.NUMBER]: {
    label: msg`number`,
    iconClass: 'text-emerald-400',
    badgeClass: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
    Icon: HashtagIcon,
    customValueLabels: [msg`Number`],
  },
  [RuleType.DATE]: {
    label: msg`date`,
    iconClass: 'text-sky-400',
    badgeClass: 'border-sky-500/30 bg-sky-500/10 text-sky-300',
    Icon: CalendarIcon,
    customValueLabels: [msg`Amount of days`, msg`Specific date`],
  },
  [RuleType.TEXT]: {
    label: msg`text`,
    iconClass: 'text-amber-400',
    badgeClass: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
    Icon: DocumentTextIcon,
    customValueLabels: [msg`Text`],
  },
  [RuleType.BOOL]: {
    label: msg`boolean`,
    iconClass: 'text-violet-400',
    badgeClass: 'border-violet-500/30 bg-violet-500/10 text-violet-300',
    Icon: CheckCircleIcon,
    customValueLabels: [msg`Boolean`],
  },
  [RuleType.TEXT_LIST]: {
    label: msg`text list`,
    iconClass: 'text-rose-400',
    badgeClass: 'border-rose-500/30 bg-rose-500/10 text-rose-300',
    Icon: ViewListIcon,
    customValueLabels: [msg`Text`, msg`Count (number)`],
  },
}

export const CUSTOM_RULE_TYPE_META: RuleTypeMeta = {
  label: msg`custom`,
  iconClass: 'text-zinc-400',
  badgeClass: 'border-zinc-600/70 bg-zinc-800 text-zinc-300',
  Icon: AdjustmentsIcon,
  customValueLabels: [],
}

export const parseRuleTypeKey = (key?: string): RuleType | undefined => {
  if (key == null || key === '') {
    return undefined
  }
  const parsed = Number(key)
  return parsed in RULE_TYPE_META ? (parsed as RuleType) : undefined
}

export const getRuleTypeMeta = (
  ruleType?: RuleType,
  isCustom?: boolean,
): RuleTypeMeta => {
  if (isCustom || ruleType == null) {
    return CUSTOM_RULE_TYPE_META
  }
  return RULE_TYPE_META[ruleType] ?? CUSTOM_RULE_TYPE_META
}
