import { MediaType, RulePossibility } from '@maintainerr/contracts'
import { describe, expect, it, vi } from 'vitest'
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '../../../../../test-utils/render'
import { RulePropertyCombobox } from './RulePropertyCombobox'
import {
  buildSearchText,
  buildSortedPropertyGroups,
  fuzzySearchProperties,
  type RulePropertyOption,
  stripHumanNamePrefix,
} from './rulePropertySearch'
import { RuleType } from './ruleTypeMeta'

const makeOption = (
  overrides: Partial<RulePropertyOption> & {
    value: string
    cleanLabel: string
    groupLabel: string
    groupKey: string
  },
): RulePropertyOption => ({
  triggerLabel: overrides.isCustom
    ? overrides.cleanLabel
    : `${overrides.groupLabel} - ${overrides.cleanLabel}`,
  searchText: buildSearchText(overrides.groupLabel, overrides.cleanLabel),
  ...overrides,
})

const sampleOptions: RulePropertyOption[] = [
  makeOption({
    value: '[2,10]',
    cleanLabel: 'Tags',
    groupLabel: 'Sonarr',
    groupKey: 'app:2',
    yamlKey: 'Sonarr.tags',
    ruleType: RuleType.TEXT_LIST,
    description: 'List of Sonarr tag names assigned to the series.',
    possibilities: [RulePossibility.CONTAINS, RulePossibility.EXISTS],
    mediaType: MediaType.SHOW,
  }),
  makeOption({
    value: '[2,0]',
    cleanLabel: 'Date added',
    groupLabel: 'Sonarr',
    groupKey: 'app:2',
    yamlKey: 'Sonarr.addDate',
    ruleType: RuleType.DATE,
    description: 'Date the series was added to Sonarr, regardless of tags.',
    possibilities: [RulePossibility.IN_LAST, RulePossibility.BEFORE],
    mediaType: MediaType.SHOW,
  }),
  makeOption({
    value: '[1,22]',
    cleanLabel: 'Remaining disk space (GB)',
    groupLabel: 'Radarr',
    groupKey: 'app:1',
    yamlKey: 'Radarr.diskspace_remaining_gb',
    ruleType: RuleType.NUMBER,
    description: 'Remaining free disk space in GiB.',
    possibilities: [RulePossibility.SMALLER, RulePossibility.BIGGER],
    mediaType: MediaType.MOVIE,
    requiresDiskPath: true,
  }),
  makeOption({
    value: '[8,4]',
    cleanLabel: 'Times viewed by user',
    groupLabel: 'Streamystats',
    groupKey: 'app:8',
    yamlKey: 'Streamystats.viewCountByUser',
    ruleType: RuleType.NUMBER,
    description: 'Selected rule user watch count from Streamystats.',
    possibilities: [RulePossibility.EQUALS, RulePossibility.BIGGER],
    mediaType: MediaType.BOTH,
    requiresUsername: true,
  }),
]

const formatPossibility = (possibility: RulePossibility): string => {
  switch (possibility) {
    case RulePossibility.CONTAINS:
      return 'Contains'
    case RulePossibility.EXISTS:
      return 'Exists'
    case RulePossibility.IN_LAST:
      return 'In Last'
    case RulePossibility.BEFORE:
      return 'Before'
    case RulePossibility.SMALLER:
      return 'Smaller'
    case RulePossibility.BIGGER:
      return 'Bigger'
    case RulePossibility.EQUALS:
      return 'Equals'
    default:
      return String(possibility)
  }
}

describe('rulePropertySearch', () => {
  it('strips leading bracketed prefixes from legacy humanName strings', () => {
    expect(stripHumanNamePrefix('[list] Viewed by (username)')).toBe(
      'Viewed by (username)',
    )
    expect(stripHumanNamePrefix('[time] Watch time')).toBe('Watch time')
    expect(stripHumanNamePrefix('Date added')).toBe('Date added')
  })

  it('sorts integrations and their fields alphabetically while keeping Custom values first', () => {
    const withCustom: RulePropertyOption[] = [
      ...sampleOptions,
      makeOption({
        value: 'custom_days',
        cleanLabel: 'Amount of days',
        groupLabel: 'Custom values',
        groupKey: 'custom',
        isCustom: true,
      }),
    ]

    const groups = buildSortedPropertyGroups(withCustom)
    expect(groups.map((group) => group.label)).toEqual([
      'Custom values',
      'Radarr',
      'Sonarr',
      'Streamystats',
    ])
    expect(groups[2].items.map((item) => item.cleanLabel)).toEqual([
      'Date added',
      'Tags',
    ])
  })

  it('fuzzy-matches across integration and field name in either word order', () => {
    const forward = fuzzySearchProperties(sampleOptions, 'radarr disk')
    expect(forward[0]?.option.yamlKey).toBe('Radarr.diskspace_remaining_gb')
    expect(forward[0]?.labelHighlightIndexes.size).toBeGreaterThan(0)
    expect(forward[0]?.groupHighlightIndexes.size).toBeGreaterThan(0)

    const reversed = fuzzySearchProperties(sampleOptions, 'disk radarr')
    expect(reversed[0]?.option.yamlKey).toBe('Radarr.diskspace_remaining_gb')
  })

  it('ranks direct label matches ahead of description-only matches', () => {
    const matches = fuzzySearchProperties(sampleOptions, 'tags')
    expect(matches.map((match) => match.option.yamlKey)).toEqual([
      'Sonarr.tags',
      'Sonarr.addDate',
    ])
  })
})

describe('RulePropertyCombobox', () => {
  it('renders alphabetically sorted groups and shows details for the selected field on open', async () => {
    render(
      <RulePropertyCombobox
        id="first_val_test"
        name="first_val"
        label="First Value"
        placeholder="Select First Value..."
        options={sampleOptions}
        value="[1,22]"
        onChange={vi.fn()}
        formatPossibility={formatPossibility}
      />,
    )

    fireEvent.click(screen.getByRole('combobox', { name: 'First Value' }))

    const options = await screen.findAllByRole('option')
    expect(options.map((el) => el.getAttribute('aria-label'))).toEqual([
      'Radarr - Remaining disk space (GB)',
      'Sonarr - Date added',
      'Sonarr - Tags',
      'Streamystats - Times viewed by user',
    ])

    const detailsPane = screen.getByRole('complementary', {
      name: 'Field details',
    })
    expect(
      within(detailsPane).getByText('Radarr.diskspace_remaining_gb'),
    ).toBeDefined()
    expect(
      within(detailsPane).getByText('Remaining free disk space in GiB.'),
    ).toBeDefined()
    expect(within(detailsPane).getByText('Requires disk path')).toBeDefined()
    expect(within(detailsPane).getByText('Smaller')).toBeDefined()
    expect(within(detailsPane).getByText('Number')).toBeDefined()
  })

  it('fuzzy-filters, renders match highlights, ranks label hits first, updates details, and selects on click', async () => {
    const onChange = vi.fn()
    render(
      <RulePropertyCombobox
        id="first_val_test"
        name="first_val"
        label="First Value"
        placeholder="Select First Value..."
        options={sampleOptions}
        value={undefined}
        onChange={onChange}
        formatPossibility={formatPossibility}
      />,
    )

    fireEvent.click(screen.getByRole('combobox', { name: 'First Value' }))
    const filterInput = await screen.findByLabelText('Filter First Value')

    fireEvent.change(filterInput, { target: { value: 'tags' } })

    const rankedOptions = await screen.findAllByRole('option')
    expect(rankedOptions.map((el) => el.getAttribute('aria-label'))).toEqual([
      'Sonarr - Tags',
      'Sonarr - Date added',
    ])

    const marks = rankedOptions[0].querySelectorAll('mark')
    expect(marks.length).toBeGreaterThan(0)
    expect(marks[0].textContent).toBe('Tags')

    const detailsPane = screen.getByRole('complementary', {
      name: 'Field details',
    })
    await waitFor(() => {
      expect(within(detailsPane).getByText('Sonarr.tags')).toBeDefined()
    })
    expect(within(detailsPane).getByText('Count (number)')).toBeDefined()

    fireEvent.click(rankedOptions[0])
    expect(onChange).toHaveBeenCalledWith('[2,10]')
  })

  it('updates field details on pointer hover and arrow-key navigation, and selects on Enter', async () => {
    const onChange = vi.fn()
    render(
      <RulePropertyCombobox
        id="first_val_test"
        name="first_val"
        label="First Value"
        placeholder="Select First Value..."
        options={sampleOptions}
        value={undefined}
        onChange={onChange}
        formatPossibility={formatPossibility}
      />,
    )

    fireEvent.click(screen.getByRole('combobox', { name: 'First Value' }))
    const filterInput = await screen.findByLabelText('Filter First Value')
    const detailsPane = screen.getByRole('complementary', {
      name: 'Field details',
    })

    // First ArrowDown highlights the first option (Radarr.diskspace_remaining_gb).
    fireEvent.keyDown(filterInput, { key: 'ArrowDown' })
    await waitFor(() => {
      expect(
        within(detailsPane).getByText('Radarr.diskspace_remaining_gb'),
      ).toBeDefined()
    })

    // Hovering another option updates the detail pane to that option.
    const dateOption = screen.getByRole('option', {
      name: 'Sonarr - Date added',
    })
    fireEvent.mouseMove(dateOption)
    await waitFor(() => {
      expect(within(detailsPane).getByText('Sonarr.addDate')).toBeDefined()
    })
    expect(within(detailsPane).getByText('Amount of days')).toBeDefined()
    expect(within(detailsPane).getByText('Specific date')).toBeDefined()

    fireEvent.keyDown(filterInput, { key: 'Enter' })
    expect(onChange).toHaveBeenCalledWith('[2,0]')
  })

  it('can hide and re-open the field details sidecar', async () => {
    render(
      <RulePropertyCombobox
        id="first_val_test"
        name="first_val"
        label="First Value"
        placeholder="Select First Value..."
        options={sampleOptions}
        value={undefined}
        onChange={vi.fn()}
        formatPossibility={formatPossibility}
      />,
    )

    fireEvent.click(screen.getByRole('combobox', { name: 'First Value' }))
    expect(
      await screen.findByRole('complementary', { name: 'Field details' }),
    ).toBeDefined()

    fireEvent.click(screen.getByLabelText('Hide field details'))
    expect(
      screen.queryByRole('complementary', { name: 'Field details' }),
    ).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Details' }))
    expect(
      screen.getByRole('complementary', { name: 'Field details' }),
    ).toBeDefined()
  })

  it('stops react-movable drag keys from bubbling out of the clear button', () => {
    const parentKeyDown = vi.fn()
    render(
      <div onKeyDown={parentKeyDown}>
        <RulePropertyCombobox
          id="first_val_test"
          name="first_val"
          label="First Value"
          placeholder="Select First Value..."
          options={sampleOptions}
          value="[1,22]"
          onChange={vi.fn()}
          formatPossibility={formatPossibility}
        />
      </div>,
    )

    fireEvent.keyDown(screen.getByLabelText('Clear First Value'), { key: ' ' })
    expect(parentKeyDown).not.toHaveBeenCalled()
  })

  it('shows the empty state when no fields match the query', async () => {
    render(
      <RulePropertyCombobox
        id="first_val_test"
        name="first_val"
        label="First Value"
        placeholder="Select First Value..."
        options={sampleOptions}
        value={undefined}
        onChange={vi.fn()}
        formatPossibility={formatPossibility}
      />,
    )

    fireEvent.click(screen.getByRole('combobox', { name: 'First Value' }))
    const filterInput = await screen.findByLabelText('Filter First Value')

    fireEvent.change(filterInput, { target: { value: 'zzzz-no-match' } })
    expect(await screen.findByText('No matching fields')).toBeDefined()
  })
})
