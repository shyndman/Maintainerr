import {
  type MediaItemType,
  type MediaType,
  type RulePossibility,
} from '@maintainerr/contracts'
import fuzzysort from 'fuzzysort'

export interface RulePropertyOption {
  value: string
  cleanLabel: string
  triggerLabel: string
  groupLabel: string
  groupKey: string
  isCustom?: boolean
  yamlKey?: string
  typeKey?: string
  description?: string
  possibilities?: RulePossibility[]
  mediaType?: MediaType
  showType?: MediaItemType[]
  requiresUsername?: boolean
  requiresDiskPath?: boolean
  /**
   * Combined "<group> <label> <group>" target so multi-word queries work
   * regardless of whether the user types the integration before or after the
   * field name (e.g. "radarr disk" or "disk radarr").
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

const splitQueryTokens = (query: string): string[] => {
  const tokens: string[] = []
  let start = -1
  for (let i = 0; i <= query.length; i++) {
    const ch = i < query.length ? query.charCodeAt(i) : 32
    const isSpace = ch === 32 || ch === 9 || ch === 10 || ch === 13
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
    if (match && match.score > 0.2) {
      for (const idx of match.indexes) {
        indexes.add(idx)
      }
    }
  }
  return indexes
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
    threshold: 0.15,
    scoreFn: (r) =>
      Math.max(
        r[0].score,
        r[1].score * 0.96,
        r[2].score * 0.92,
        r[3].score * 0.85,
        r[4].score * 0.65,
      ),
  })

  const tokens = splitQueryTokens(trimmed)

  return results.map((result) => {
    const labelResult = result[0]
    const groupResult = result[3]

    const labelHighlightIndexes =
      labelResult && labelResult.score > 0
        ? new Set(labelResult.indexes)
        : tokens.length > 1
          ? collectTokenIndexes(tokens, result.obj.cleanLabel)
          : new Set<number>()

    const groupHighlightIndexes =
      groupResult && groupResult.score > 0
        ? new Set(groupResult.indexes)
        : tokens.length > 1
          ? collectTokenIndexes(tokens, result.obj.groupLabel)
          : new Set<number>()

    return {
      option: result.obj,
      score: result.score,
      labelHighlightIndexes,
      groupHighlightIndexes,
    }
  })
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
