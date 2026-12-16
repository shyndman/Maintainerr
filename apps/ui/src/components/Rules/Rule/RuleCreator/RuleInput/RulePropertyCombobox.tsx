import { Combobox } from '@base-ui/react/combobox'
import {
  AdjustmentsIcon,
  CalendarIcon,
  CheckCircleIcon,
  CheckIcon,
  ChevronDownIcon,
  DocumentTextIcon,
  HashtagIcon,
  InformationCircleIcon,
  SearchIcon,
  ViewListIcon,
  XIcon,
} from '@heroicons/react/solid'
import type { MessageDescriptor } from '@lingui/core'
import { msg } from '@lingui/core/macro'
import { Trans, useLingui } from '@lingui/react/macro'
import {
  type MediaItemType,
  MediaType,
  type RulePossibility,
} from '@maintainerr/contracts'
import clsx from 'clsx'
import { type KeyboardEvent, useMemo, useRef, useState } from 'react'
import {
  buildHighlightSegments,
  buildSortedPropertyGroups,
  fuzzySearchProperties,
  type RulePropertyOption,
} from './rulePropertySearch'

const DRAG_KEYS = new Set([' ', 'ArrowUp', 'ArrowDown', 'j', 'k', 'Escape'])

const stopDragKeyPropagation = (event: KeyboardEvent) => {
  if (DRAG_KEYS.has(event.key)) {
    event.stopPropagation()
  }
}

interface TypeMeta {
  label: MessageDescriptor
  iconClass: string
  badgeClass: string
  Icon: typeof HashtagIcon
}

const RULE_TYPE_META: Record<string, TypeMeta> = {
  '0': {
    label: msg`number`,
    iconClass: 'text-emerald-400',
    badgeClass: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
    Icon: HashtagIcon,
  },
  '1': {
    label: msg`date`,
    iconClass: 'text-sky-400',
    badgeClass: 'border-sky-500/30 bg-sky-500/10 text-sky-300',
    Icon: CalendarIcon,
  },
  '2': {
    label: msg`text`,
    iconClass: 'text-amber-400',
    badgeClass: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
    Icon: DocumentTextIcon,
  },
  '3': {
    label: msg`boolean`,
    iconClass: 'text-violet-400',
    badgeClass: 'border-violet-500/30 bg-violet-500/10 text-violet-300',
    Icon: CheckCircleIcon,
  },
  '4': {
    label: msg`text list`,
    iconClass: 'text-rose-400',
    badgeClass: 'border-rose-500/30 bg-rose-500/10 text-rose-300',
    Icon: ViewListIcon,
  },
}

const CUSTOM_TYPE_META: TypeMeta = {
  label: msg`custom`,
  iconClass: 'text-zinc-400',
  badgeClass: 'border-zinc-600/70 bg-zinc-800 text-zinc-300',
  Icon: AdjustmentsIcon,
}

const SHOW_TYPE_LABELS: Record<MediaItemType, MessageDescriptor> = {
  movie: msg`Movie`,
  show: msg`Show`,
  season: msg`Season`,
  episode: msg`Episode`,
}

const getTypeMeta = (option: RulePropertyOption): TypeMeta => {
  if (option.isCustom) {
    return CUSTOM_TYPE_META
  }
  return (option.typeKey && RULE_TYPE_META[option.typeKey]) || CUSTOM_TYPE_META
}

const HighlightedText = ({
  text,
  indexes,
}: {
  text: string
  indexes: ReadonlySet<number>
}) => {
  const segments = buildHighlightSegments(text, indexes)
  return (
    <>
      {segments.map((segment, index) =>
        segment.highlighted ? (
          <mark
            key={index}
            className="rounded-xs bg-maintainerr-500/25 font-semibold text-maintainerr-300"
          >
            {segment.text}
          </mark>
        ) : (
          <span key={index}>{segment.text}</span>
        ),
      )}
    </>
  )
}

export interface RulePropertyComboboxProps {
  id: string
  name: string
  label: string
  placeholder: string
  options: readonly RulePropertyOption[]
  value: string | undefined
  onChange: (nextValue: string) => void
  formatPossibility: (possibility: RulePossibility) => string
  disabled?: boolean
}

export const RulePropertyCombobox = ({
  id,
  name,
  label,
  placeholder,
  options,
  value,
  onChange,
  formatPossibility,
  disabled = false,
}: RulePropertyComboboxProps) => {
  const { t } = useLingui()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [showDocs, setShowDocs] = useState(true)
  const [highlightedOption, setHighlightedOption] =
    useState<RulePropertyOption | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)

  const selectedOption = useMemo(
    () => options.find((option) => option.value === value) ?? null,
    [options, value],
  )

  const sortedGroups = useMemo(
    () => buildSortedPropertyGroups(options),
    [options],
  )

  const trimmedQuery = query.trim()
  const isSearching = trimmedQuery.length > 0

  const fuzzyMatches = useMemo(
    () => (isSearching ? fuzzySearchProperties(options, trimmedQuery) : []),
    [isSearching, options, trimmedQuery],
  )

  const displayedFlatOptions = useMemo(
    () =>
      isSearching
        ? fuzzyMatches.map((match) => match.option)
        : sortedGroups.flatMap((group) => group.items),
    [fuzzyMatches, isSearching, sortedGroups],
  )

  // Keep the detail pane synchronized with an item that is actually in the
  // current result set (so typing immediately updates the pane to the top hit).
  const activeOption = useMemo(() => {
    if (
      highlightedOption &&
      displayedFlatOptions.some(
        (option) => option.value === highlightedOption.value,
      )
    ) {
      return highlightedOption
    }
    if (
      !isSearching &&
      selectedOption &&
      displayedFlatOptions.some(
        (option) => option.value === selectedOption.value,
      )
    ) {
      return selectedOption
    }
    return displayedFlatOptions[0] ?? null
  }, [displayedFlatOptions, highlightedOption, isSearching, selectedOption])

  const selectedTypeMeta = selectedOption ? getTypeMeta(selectedOption) : null
  const activeTypeMeta = activeOption ? getTypeMeta(activeOption) : null

  const formatMediaScope = (option: RulePropertyOption): string | null => {
    if (option.isCustom || option.mediaType == null) {
      return null
    }

    if (option.showType && option.showType.length > 0) {
      const levels = option.showType.map((item) => t(SHOW_TYPE_LABELS[item]))
      if (option.mediaType === MediaType.BOTH) {
        return `${t`Movies`}, ${levels.join(', ')}`
      }
      return levels.join(', ')
    }

    if (option.mediaType === MediaType.MOVIE) {
      return t`Movies`
    }
    if (option.mediaType === MediaType.SHOW) {
      return t`Shows`
    }
    return t`Movies & Shows`
  }

  const renderItemRow = (
    option: RulePropertyOption,
    labelHighlightIndexes: ReadonlySet<number>,
    groupHighlightIndexes: ReadonlySet<number>,
    showGroupTag: boolean,
  ) => {
    const typeMeta = getTypeMeta(option)
    const TypeIcon = typeMeta.Icon
    const isSelected = selectedOption?.value === option.value

    return (
      <Combobox.Item
        key={option.value}
        value={option}
        aria-label={option.triggerLabel}
        className="group flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm text-zinc-200 outline-hidden select-none data-highlighted:bg-zinc-800 data-highlighted:text-maintainerr-300"
      >
        <TypeIcon
          className={clsx('h-4 w-4 shrink-0', typeMeta.iconClass)}
          aria-hidden="true"
        />
        <span className="min-w-0 flex-1 truncate">
          <HighlightedText
            text={option.cleanLabel}
            indexes={labelHighlightIndexes}
          />
        </span>
        {showGroupTag ? (
          <span className="shrink-0 rounded-sm bg-zinc-800/90 px-1.5 py-0.5 text-[11px] text-zinc-400 group-data-highlighted:bg-zinc-700/80 group-data-highlighted:text-zinc-200">
            <HighlightedText
              text={option.groupLabel}
              indexes={groupHighlightIndexes}
            />
          </span>
        ) : null}
        <span className="shrink-0 font-mono text-[11px] text-zinc-500 group-data-highlighted:text-zinc-300">
          {t(typeMeta.label)}
        </span>
        {isSelected ? (
          <CheckIcon
            className="h-3.5 w-3.5 shrink-0 text-maintainerr-400"
            aria-hidden="true"
          />
        ) : null}
      </Combobox.Item>
    )
  }

  const emptyIndexes = useMemo(() => new Set<number>(), [])

  return (
    <Combobox.Root<RulePropertyOption>
      name={name}
      items={options}
      filteredItems={displayedFlatOptions}
      filter={null}
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen)
        if (!nextOpen) {
          setQuery('')
          setHighlightedOption(null)
        } else {
          setHighlightedOption(
            selectedOption ?? displayedFlatOptions[0] ?? null,
          )
        }
      }}
      value={selectedOption}
      onValueChange={(nextValue) => {
        onChange(nextValue?.value ?? '')
      }}
      inputValue={query}
      onInputValueChange={(nextInputValue, eventDetails) => {
        if (
          eventDetails.reason === 'input-change' ||
          eventDetails.reason === 'input-clear'
        ) {
          setQuery(nextInputValue)
          setHighlightedOption(null)
        }
      }}
      isItemEqualToValue={(item, candidate) => item.value === candidate.value}
      itemToStringLabel={(item) => item.triggerLabel}
      itemToStringValue={(item) => item.value}
      autoHighlight
      disabled={disabled}
      onItemHighlighted={(item) => {
        if (item) {
          setHighlightedOption(item)
        }
      }}
    >
      <Combobox.Label className="mb-1 block text-sm leading-5 font-bold text-zinc-400">
        {label}
      </Combobox.Label>

      <div className="relative flex w-full items-center">
        <Combobox.Trigger
          id={id}
          onKeyDown={stopDragKeyPropagation}
          className={clsx(
            'flex h-10 w-full items-center justify-between gap-2 rounded-md border border-zinc-500 bg-zinc-700 px-3 text-left text-sm transition duration-150 ease-in-out focus:border-maintainerr-600 focus:outline-hidden disabled:cursor-not-allowed disabled:opacity-50',
            selectedOption ? 'text-zinc-100' : 'text-zinc-400',
            selectedOption ? 'pr-14' : 'pr-9',
          )}
        >
          <span className="flex min-w-0 flex-1 items-center gap-2 truncate">
            {selectedTypeMeta ? (
              <selectedTypeMeta.Icon
                className={clsx('h-4 w-4 shrink-0', selectedTypeMeta.iconClass)}
                aria-hidden="true"
              />
            ) : null}
            <span className="truncate">
              {selectedOption ? selectedOption.triggerLabel : placeholder}
            </span>
          </span>
        </Combobox.Trigger>

        {selectedOption && !disabled ? (
          <Combobox.Clear
            aria-label={t`Clear ${{ field: label }}`}
            className="absolute right-8 flex h-6 w-6 items-center justify-center rounded-sm text-zinc-400 hover:bg-zinc-600 hover:text-zinc-100 focus:outline-hidden"
          >
            <XIcon className="h-3.5 w-3.5" aria-hidden="true" />
          </Combobox.Clear>
        ) : null}

        <ChevronDownIcon
          className="pointer-events-none absolute right-3 h-4 w-4 text-zinc-400"
          aria-hidden="true"
        />
      </div>

      <Combobox.Portal>
        <Combobox.Positioner
          align="start"
          sideOffset={6}
          collisionPadding={12}
          className="z-50"
        >
          <Combobox.Popup
            initialFocus={inputRef}
            onKeyDown={stopDragKeyPropagation}
            className={clsx(
              'flex max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-lg border border-zinc-700 bg-zinc-900 text-zinc-100 shadow-2xl outline-hidden',
              showDocs ? 'w-[min(92vw,46rem)]' : 'w-[min(92vw,26rem)]',
            )}
          >
            {/* Left pane: fuzzy filter input + scrollable option list */}
            <div className="flex min-w-0 flex-1 flex-col">
              <div className="flex items-center gap-2 border-b border-zinc-800 bg-zinc-950/70 px-3 py-2">
                <SearchIcon
                  className="h-4 w-4 shrink-0 text-zinc-400"
                  aria-hidden="true"
                />
                <Combobox.Input
                  ref={inputRef}
                  aria-label={t`Filter ${{ field: label }}`}
                  placeholder={t`Filter fields...`}
                  className="w-full border-0 bg-transparent p-0 text-sm text-zinc-100 shadow-none placeholder:text-zinc-500 focus:border-0 focus:ring-0 focus:outline-hidden"
                />
                {isSearching ? (
                  <button
                    type="button"
                    aria-label={t`Clear filter`}
                    onClick={() => {
                      setQuery('')
                      inputRef.current?.focus()
                    }}
                    className="rounded-sm p-0.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
                  >
                    <XIcon className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                ) : null}
                <span className="shrink-0 font-mono text-[11px] text-zinc-500">
                  {displayedFlatOptions.length}
                </span>
              </div>

              <Combobox.Empty className="px-3 py-8 text-center text-sm text-zinc-400 empty:p-0">
                <Trans>No matching fields</Trans>
              </Combobox.Empty>

              <Combobox.List className="max-h-80 overflow-y-auto p-1 outline-hidden">
                {isSearching
                  ? fuzzyMatches.map((match) =>
                      renderItemRow(
                        match.option,
                        match.labelHighlightIndexes,
                        match.groupHighlightIndexes,
                        true,
                      ),
                    )
                  : sortedGroups.map((group) => (
                      <Combobox.Group
                        key={group.key}
                        className="mb-1 last:mb-0"
                      >
                        <Combobox.GroupLabel className="sticky top-0 z-10 bg-zinc-900/95 px-2 py-1 text-[11px] font-semibold tracking-wider text-zinc-400 uppercase backdrop-blur-xs">
                          {group.label}
                        </Combobox.GroupLabel>
                        {group.items.map((option) =>
                          renderItemRow(
                            option,
                            emptyIndexes,
                            emptyIndexes,
                            false,
                          ),
                        )}
                      </Combobox.Group>
                    ))}
              </Combobox.List>

              <div className="flex items-center justify-between border-t border-zinc-800 bg-zinc-950/60 px-3 py-1.5 text-[11px] text-zinc-500">
                <span>
                  <Trans>Arrows navigate - Enter selects - Esc closes</Trans>
                </span>
                {!showDocs ? (
                  <button
                    type="button"
                    onClick={() => setShowDocs(true)}
                    className="hidden items-center gap-1 text-zinc-400 hover:text-maintainerr-300 sm:inline-flex"
                  >
                    <InformationCircleIcon
                      className="h-3.5 w-3.5"
                      aria-hidden="true"
                    />
                    <Trans>Details</Trans>
                  </button>
                ) : null}
              </div>
            </div>

            {/* Right pane: IDE-style documentation & metadata sidecar */}
            {showDocs ? (
              <aside
                aria-label={t`Field details`}
                className="hidden w-76 shrink-0 flex-col border-l border-zinc-800 bg-zinc-950/75 sm:flex"
              >
                {activeOption && activeTypeMeta ? (
                  <>
                    <div className="flex items-center justify-between gap-2 border-b border-zinc-800/80 px-3 py-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className={clsx(
                            'shrink-0 rounded-sm border px-1.5 py-0.5 font-mono text-[11px]',
                            activeTypeMeta.badgeClass,
                          )}
                        >
                          {t(activeTypeMeta.label)}
                        </span>
                        {activeOption.yamlKey ? (
                          <span className="truncate font-mono text-xs text-zinc-400">
                            {activeOption.yamlKey}
                          </span>
                        ) : null}
                      </div>
                      <button
                        type="button"
                        aria-label={t`Hide field details`}
                        onClick={() => setShowDocs(false)}
                        className="shrink-0 rounded-sm p-0.5 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200"
                      >
                        <XIcon className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="flex-1 space-y-3 overflow-y-auto p-3 text-xs">
                      <div>
                        <div className="text-sm font-semibold text-zinc-100">
                          {activeOption.cleanLabel}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span className="rounded-sm bg-zinc-800 px-1.5 py-0.5 text-[11px] font-medium text-zinc-300">
                            {activeOption.groupLabel}
                          </span>
                          {formatMediaScope(activeOption) ? (
                            <span className="rounded-sm border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 text-[11px] text-zinc-400">
                              {formatMediaScope(activeOption)}
                            </span>
                          ) : null}
                        </div>
                      </div>

                      {activeOption.description ? (
                        <p className="leading-relaxed text-zinc-300">
                          {activeOption.description}
                        </p>
                      ) : null}

                      {activeOption.requiresUsername ||
                      activeOption.requiresDiskPath ? (
                        <div className="flex flex-wrap gap-1.5">
                          {activeOption.requiresUsername ? (
                            <span className="rounded-sm border border-maintainerr-500/40 bg-maintainerr-500/10 px-1.5 py-0.5 text-[11px] text-maintainerr-300">
                              <Trans>Requires username</Trans>
                            </span>
                          ) : null}
                          {activeOption.requiresDiskPath ? (
                            <span className="rounded-sm border border-maintainerr-500/40 bg-maintainerr-500/10 px-1.5 py-0.5 text-[11px] text-maintainerr-300">
                              <Trans>Requires disk path</Trans>
                            </span>
                          ) : null}
                        </div>
                      ) : null}

                      {activeOption.possibilities &&
                      activeOption.possibilities.length > 0 ? (
                        <div>
                          <div className="mb-1.5 text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
                            <Trans>Operators</Trans>
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {activeOption.possibilities.map((possibility) => (
                              <span
                                key={possibility}
                                className="rounded-sm border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 text-[11px] text-zinc-300"
                              >
                                {formatPossibility(possibility)}
                              </span>
                            ))}
                          </div>
                        </div>
                      ) : null}
                    </div>
                  </>
                ) : (
                  <div className="flex flex-1 items-center justify-center p-4 text-center text-xs text-zinc-500">
                    <Trans>Select or highlight a field to view details</Trans>
                  </div>
                )}
              </aside>
            ) : null}
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  )
}
