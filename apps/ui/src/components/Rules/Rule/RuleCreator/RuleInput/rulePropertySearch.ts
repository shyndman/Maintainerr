/**
 * Pure sorting, fuzzy ranking, and match-highlighting helpers for
 * RulePropertyCombobox.
 */
import {
  type MediaItemType,
  type MediaType,
  type RulePossibility,
} from '@maintainerr/contracts'
import fuzzysort, { type Result } from 'fuzzysort'
import { type RuleType } from './ruleTypeMeta'

export interface RulePropertyOption {
  value: string
  cleanLabel: string
  triggerLabel: string
  groupLabel: string
  groupKey: string
  isCustom?: boolean
  yamlKey?: string
  ruleType?: RuleType
  description?: string
  possibilities?: RulePossibility[]
  mediaType?: MediaType
  showType?: MediaItemType[]
  requiresUsername?: boolean
  requiresDiskPath?: boolean
  /**
   * Combined "<group> <label> <group>" target so multi-word queries match
   * whether the integration is typed before or after the field name.
   */
  searchText: string
}

export interface RulePropertyGroup {
  key: string
  label: string
  items: RulePropertyOption[]
}

export interface HighlightSegment {
  text: string
  highlighted: boolean
}

export interface FuzzyPropertyMatch {
  option: RulePropertyOption
  score: number
  labelHighlightIndexes: ReadonlySet<number>
  groupHighlightIndexes: ReadonlySet<number>
}

const FUZZY_SCORE_THRESHOLD = 0.15
const TOKEN_MATCH_THRESHOLD = 0.2
const KEY_WEIGHTS = {
  yamlKey: 0.96,
  searchText: 0.92,
  groupLabel: 0.85,
  description: 0.65,
} as const
const WHITESPACE_CHARS = new Set([' ', '\t', '\n', '\r'])

/**
 * Strip leading "[list]", "[time]", etc. prefixes used in legacy humanName
 * strings without regex so display labels stay clean and sortable.
 */
export const stripHumanNamePrefix = (humanName: string): string => {
  const trimmed = humanName.trim()
  if (trimmed.startsWith('[')) {
    const close = trimmed.indexOf(']')
    if (close !== -1) {
      return trimmed.slice(close + 1).trim()
    }
  }
  return trimmed
}

export const buildSearchText = (
  groupLabel: string,
  cleanLabel: string,
): string => `${groupLabel} ${cleanLabel} ${groupLabel}`

/**
 * Group options for the empty-query state: Custom values first (if any), then
 * integrations sorted alphabetically, with properties sorted alphabetically
 * within each integration.
 */
export const buildSortedPropertyGroups = (
  options: readonly RulePropertyOption[],
): RulePropertyGroup[] => {
  const groupMap = new Map<
    string,
    { label: string; isCustom: boolean; items: RulePropertyOption[] }
  >()

  for (const option of options) {
    const existing = groupMap.get(option.groupKey)
    if (existing) {
      existing.items.push(option)
    } else {
      groupMap.set(option.groupKey, {
        label: option.groupLabel,
        isCustom: Boolean(option.isCustom),
        items: [option],
      })
    }
  }

  return Array.from(groupMap.entries())
    .sort(([, a], [, b]) => {
      if (a.isCustom !== b.isCustom) {
        return a.isCustom ? -1 : 1
      }
      return a.label.localeCompare(b.label, undefined, { sensitivity: 'base' })
    })
    .map(([key, group]) => ({
      key,
      label: group.label,
      items: group.isCustom
        ? group.items
        : [...group.items].sort((a, b) =>
            a.cleanLabel.localeCompare(b.cleanLabel, undefined, {
              sensitivity: 'base',
            }),
          ),
    }))
}

/**
 * Fuzzy-search and rank rule property options across label, YAML key,
 * combined group+label text, group name, and description.
 */
export const fuzzySearchProperties = (
  options: readonly RulePropertyOption[],
  query: string,
): FuzzyPropertyMatch[] => {
  const trimmed = query.trim()
  if (!trimmed) {
    return []
  }

  const results = fuzzysort.go(trimmed, options, {
    keys: ['cleanLabel', 'yamlKey', 'searchText', 'groupLabel', 'description'],
    limit: 0,
    threshold: FUZZY_SCORE_THRESHOLD,
    scoreFn: (r) =>
      Math.max(
        r[0].score,
        r[1].score * KEY_WEIGHTS.yamlKey,
        r[2].score * KEY_WEIGHTS.searchText,
        r[3].score * KEY_WEIGHTS.groupLabel,
        r[4].score * KEY_WEIGHTS.description,
      ),
  })

  const tokens = splitQueryTokens(trimmed)

  return results.map((result) => ({
    option: result.obj,
    score: result.score,
    labelHighlightIndexes: resolveHighlightIndexes(
      result[0],
      tokens,
      result.obj.cleanLabel,
    ),
    groupHighlightIndexes: resolveHighlightIndexes(
      result[3],
      tokens,
      result.obj.groupLabel,
    ),
  }))
}

/**
 * Merge highlighted character indexes into contiguous text spans for rendering.
 */
export const buildHighlightSegments = (
  text: string,
  indexes: ReadonlySet<number>,
): HighlightSegment[] => {
  if (!text || indexes.size === 0) {
    return [{ text, highlighted: false }]
  }

  const segments: HighlightSegment[] = []
  let segmentStart = 0
  let currentHighlighted = indexes.has(0)

  for (let i = 1; i < text.length; i++) {
    const nextHighlighted = indexes.has(i)
    if (nextHighlighted !== currentHighlighted) {
      segments.push({
        text: text.slice(segmentStart, i),
        highlighted: currentHighlighted,
      })
      segmentStart = i
      currentHighlighted = nextHighlighted
    }
  }

  segments.push({
    text: text.slice(segmentStart),
    highlighted: currentHighlighted,
  })

  return segments
}

const resolveHighlightIndexes = (
  keyResult: Result | undefined,
  tokens: readonly string[],
  target: string,
): ReadonlySet<number> => {
  if (keyResult && keyResult.score > 0) {
    return new Set(keyResult.indexes)
  }
  return tokens.length > 1
    ? collectTokenIndexes(tokens, target)
    : new Set<number>()
}

const splitQueryTokens = (query: string): string[] => {
  const tokens: string[] = []
  let start = -1
  for (let i = 0; i <= query.length; i++) {
    const isSpace = i === query.length || WHITESPACE_CHARS.has(query[i])
    if (isSpace) {
      if (start !== -1) {
        tokens.push(query.slice(start, i))
        start = -1
      }
    } else if (start === -1) {
      start = i
    }
  }
  return tokens
}

const collectTokenIndexes = (
  tokens: readonly string[],
  target: string,
): Set<number> => {
  const indexes = new Set<number>()
  for (const token of tokens) {
    const match = fuzzysort.single(token, target)
    if (match && match.score > TOKEN_MATCH_THRESHOLD) {
      for (const idx of match.indexes) {
        indexes.add(idx)
      }
    }
  }
  return indexes
}
