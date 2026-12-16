import { MediaType, RulePossibility } from '@maintainerr/contracts'
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '../../../../../test-utils/render'
import { describe, expect, it, vi } from 'vitest'
import { RulePropertyCombobox } from './RulePropertyCombobox'
import {
  buildSearchText,
  buildSortedPropertyGroups,
  fuzzySearchProperties,
  type RulePropertyOption,
  stripHumanNamePrefix,
} from './rulePropertySearch'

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
    typeKey: '4',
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
    typeKey: '1',
    description: 'Date the series was added to Sonarr.',
    possibilities: [RulePossibility.IN_LAST, RulePossibility.BEFORE],
    mediaType: MediaType.SHOW,
  }),
  makeOption({
    value: '[1,22]',
    cleanLabel: 'Remaining disk space (GB)',
    groupLabel: 'Radarr',
    groupKey: 'app:1',
    yamlKey: 'Radarr.diskspace_remaining_gb',
    typeKey: '0',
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
    typeKey: '0',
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
})

describe('RulePropertyCombobox', () => {
  it('renders alphabetically sorted groups on open and shows details for the highlighted field', async () => {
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

    const options = await screen.findAllByRole('option')
    expect(options.map((el) => el.textContent)).toEqual([
      'Remaining disk space (GB)number',
      'Date addeddate',
      'Tagstext list',
      'Times viewed by usernumber',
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
  })

  it('fuzzy-filters as the user types, updates the detail pane to the top match, and selects on click', async () => {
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

    fireEvent.change(filterInput, { target: { value: 'streamy user' } })

    const detailsPane = screen.getByRole('complementary', {
      name: 'Field details',
    })
    await waitFor(() => {
      expect(
        within(detailsPane).getByText('Streamystats.viewCountByUser'),
      ).toBeDefined()
    })
    expect(within(detailsPane).getByText('Requires username')).toBeDefined()

    fireEvent.click(
      screen.getByRole('option', {
        name: 'Streamystats - Times viewed by user',
      }),
    )
    expect(onChange).toHaveBeenCalledWith('[8,4]')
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

  it('updates field details on arrow-key navigation and selects on Enter', async () => {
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

    // ArrowDown from the initially highlighted first option moves to Sonarr.addDate.
    fireEvent.keyDown(filterInput, { key: 'ArrowDown' })
    fireEvent.keyDown(filterInput, { key: 'ArrowDown' })

    const detailsPane = screen.getByRole('complementary', {
      name: 'Field details',
    })
    await waitFor(() => {
      expect(within(detailsPane).getByText('Sonarr.addDate')).toBeDefined()
    })

    fireEvent.keyDown(filterInput, { key: 'Enter' })
    expect(onChange).toHaveBeenCalledWith('[2,0]')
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
