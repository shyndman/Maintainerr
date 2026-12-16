/**
 * Fuzzy-searchable rule field combobox built on Base UI with alphabetical
 * default grouping and an IDE-style field documentation sidecar.
 */
import { Combobox } from '@base-ui/react/combobox'
import {
  CheckIcon,
  ChevronDownIcon,
  InformationCircleIcon,
  SearchIcon,
  XIcon,
} from '@heroicons/react/solid'
import { Trans, useLingui } from '@lingui/react/macro'
import { type RulePossibility } from '@maintainerr/contracts'
import clsx from 'clsx'
import { useMemo, useRef, useState } from 'react'
import { stopDragKeyPropagation } from '../dragKeys'
import { RulePropertyDetailsPane } from './RulePropertyDetailsPane'
import {
  buildHighlightSegments,
  buildSortedPropertyGroups,
  fuzzySearchProperties,
  type RulePropertyOption,
} from './rulePropertySearch'
import { getRuleTypeMeta } from './ruleTypeMeta'

const EMPTY_HIGHLIGHT_INDEXES: ReadonlySet<number> = new Set<number>()
const guardDragKeys = stopDragKeyPropagation()

export interface RulePropertyComboboxProps {
  id: string
  name: string
  label: string
  placeholder: string
  options: readonly RulePropertyOption[]
  value: string | undefined
  onChange: (nextValue: string) => void
  formatPossibility: (possibility: RulePossibility) => string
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

  const activeOption = useMemo(
    () =>
      resolveActiveOption(
        highlightedOption,
        selectedOption,
        displayedFlatOptions,
        isSearching,
      ),
    [displayedFlatOptions, highlightedOption, isSearching, selectedOption],
  )

  const selectedTypeMeta = selectedOption
    ? getRuleTypeMeta(selectedOption.ruleType, selectedOption.isCustom)
    : null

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
          setHighlightedOption(selectedOption)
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
          onKeyDown={guardDragKeys}
          className={clsx(
            'flex h-10 w-full items-center justify-between gap-2 rounded-md border border-zinc-500 bg-zinc-700 px-3 text-left text-sm transition duration-150 ease-in-out focus:border-maintainerr-600 focus:outline-hidden',
            selectedOption ? 'pr-14 text-zinc-100' : 'pr-9 text-zinc-400',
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

        {selectedOption ? (
          <Combobox.Clear
            aria-label={t`Clear ${{ field: label }}`}
            onKeyDown={guardDragKeys}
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
            onKeyDown={guardDragKeys}
            className={clsx(
              'flex max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-lg border border-zinc-700 bg-zinc-900 text-zinc-100 shadow-2xl outline-hidden',
              showDocs ? 'w-[min(92vw,46rem)]' : 'w-[min(92vw,26rem)]',
            )}
          >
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
                  ? fuzzyMatches.map((match) => (
                      <PropertyOptionRow
                        key={match.option.value}
                        option={match.option}
                        isSelected={
                          selectedOption?.value === match.option.value
                        }
                        labelHighlightIndexes={match.labelHighlightIndexes}
                        groupHighlightIndexes={match.groupHighlightIndexes}
                        showGroupTag
                      />
                    ))
                  : sortedGroups.map((group) => (
                      <Combobox.Group
                        key={group.key}
                        className="mb-1 last:mb-0"
                      >
                        <Combobox.GroupLabel className="sticky top-0 z-10 bg-zinc-900/95 px-2 py-1 text-[11px] font-semibold tracking-wider text-zinc-400 uppercase backdrop-blur-xs">
                          {group.label}
                        </Combobox.GroupLabel>
                        {group.items.map((option) => (
                          <PropertyOptionRow
                            key={option.value}
                            option={option}
                            isSelected={selectedOption?.value === option.value}
                            labelHighlightIndexes={EMPTY_HIGHLIGHT_INDEXES}
                            groupHighlightIndexes={EMPTY_HIGHLIGHT_INDEXES}
                            showGroupTag={false}
                          />
                        ))}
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

            {showDocs ? (
              <RulePropertyDetailsPane
                option={activeOption}
                formatPossibility={formatPossibility}
                onHide={() => setShowDocs(false)}
              />
            ) : null}
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  )
}

const resolveActiveOption = (
  highlightedOption: RulePropertyOption | null,
  selectedOption: RulePropertyOption | null,
  displayedFlatOptions: readonly RulePropertyOption[],
  isSearching: boolean,
): RulePropertyOption | null => {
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
    displayedFlatOptions.some((option) => option.value === selectedOption.value)
  ) {
    return selectedOption
  }
  if (isSearching) {
    return displayedFlatOptions[0] ?? null
  }
  return null
}

const PropertyOptionRow = ({
  option,
  isSelected,
  labelHighlightIndexes,
  groupHighlightIndexes,
  showGroupTag,
}: {
  option: RulePropertyOption
  isSelected: boolean
  labelHighlightIndexes: ReadonlySet<number>
  groupHighlightIndexes: ReadonlySet<number>
  showGroupTag: boolean
}) => {
  const { t } = useLingui()
  const typeMeta = getRuleTypeMeta(option.ruleType, option.isCustom)
  const TypeIcon = typeMeta.Icon

  return (
    <Combobox.Item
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
