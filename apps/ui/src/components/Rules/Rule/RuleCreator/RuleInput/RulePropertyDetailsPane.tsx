/**
 * IDE-style documentation and metadata sidecar rendered beside the option list
 * inside RulePropertyCombobox.
 */
import { XIcon } from '@heroicons/react/solid'
import type { MessageDescriptor } from '@lingui/core'
import { msg } from '@lingui/core/macro'
import { Trans, useLingui } from '@lingui/react/macro'
import {
  type MediaItemType,
  MediaType,
  type RulePossibility,
} from '@maintainerr/contracts'
import clsx from 'clsx'
import { type RulePropertyOption } from './rulePropertySearch'
import { getRuleTypeMeta } from './ruleTypeMeta'

export interface RulePropertyDetailsPaneProps {
  option: RulePropertyOption | null
  formatPossibility: (possibility: RulePossibility) => string
  onHide: () => void
}

export const RulePropertyDetailsPane = ({
  option,
  formatPossibility,
  onHide,
}: RulePropertyDetailsPaneProps) => {
  const { i18n, t } = useLingui()
  const typeMeta = option
    ? getRuleTypeMeta(option.ruleType, option.isCustom)
    : null
  const mediaScope = option ? formatMediaScope(option, i18n.locale, t) : null
  const customValueLabels =
    option && !option.isCustom && typeMeta ? typeMeta.customValueLabels : []

  return (
    <aside
      aria-label={t`Field details`}
      className="hidden w-76 shrink-0 flex-col border-l border-zinc-800 bg-zinc-950/75 sm:flex"
    >
      {option && typeMeta ? (
        <>
          <div className="flex items-center justify-between gap-2 border-b border-zinc-800/80 px-3 py-2">
            <div className="flex min-w-0 items-center gap-2">
              <span
                className={clsx(
                  'shrink-0 rounded-sm border px-1.5 py-0.5 font-mono text-[11px]',
                  typeMeta.badgeClass,
                )}
              >
                {t(typeMeta.label)}
              </span>
              {option.yamlKey ? (
                <span className="truncate font-mono text-xs text-zinc-400">
                  {option.yamlKey}
                </span>
              ) : null}
            </div>
            <button
              type="button"
              aria-label={t`Hide field details`}
              onClick={onHide}
              className="shrink-0 rounded-sm p-0.5 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200"
            >
              <XIcon className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto p-3 text-xs">
            <div>
              <div className="text-sm font-semibold text-zinc-100">
                {option.cleanLabel}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                <span className="rounded-sm bg-zinc-800 px-1.5 py-0.5 text-[11px] font-medium text-zinc-300">
                  {option.groupLabel}
                </span>
                {mediaScope ? (
                  <span className="rounded-sm border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 text-[11px] text-zinc-400">
                    {mediaScope}
                  </span>
                ) : null}
              </div>
            </div>

            {option.description ? (
              <p className="leading-relaxed text-zinc-300">
                {option.description}
              </p>
            ) : null}

            {option.requiresUsername || option.requiresDiskPath ? (
              <div className="flex flex-wrap gap-1.5">
                {option.requiresUsername ? (
                  <span className="rounded-sm border border-maintainerr-500/40 bg-maintainerr-500/10 px-1.5 py-0.5 text-[11px] text-maintainerr-300">
                    <Trans>Requires username</Trans>
                  </span>
                ) : null}
                {option.requiresDiskPath ? (
                  <span className="rounded-sm border border-maintainerr-500/40 bg-maintainerr-500/10 px-1.5 py-0.5 text-[11px] text-maintainerr-300">
                    <Trans>Requires disk path</Trans>
                  </span>
                ) : null}
              </div>
            ) : null}

            {option.possibilities && option.possibilities.length > 0 ? (
              <div>
                <div className="mb-1.5 text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
                  <Trans>Operators</Trans>
                </div>
                <div className="flex flex-wrap gap-1">
                  {option.possibilities.map((possibility) => (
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

            {customValueLabels.length > 0 ? (
              <div>
                <div className="mb-1.5 text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
                  <Trans>Accepted custom values</Trans>
                </div>
                <div className="flex flex-wrap gap-1">
                  {customValueLabels.map((descriptor) => (
                    <span
                      key={descriptor.id}
                      className="rounded-sm border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 text-[11px] text-zinc-300"
                    >
                      {t(descriptor)}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </>
      ) : (
        <div className="flex flex-1 flex-col">
          <div className="flex justify-end border-b border-zinc-800/80 px-3 py-2">
            <button
              type="button"
              aria-label={t`Hide field details`}
              onClick={onHide}
              className="shrink-0 rounded-sm p-0.5 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200"
            >
              <XIcon className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <div className="flex flex-1 items-center justify-center p-4 text-center text-xs text-zinc-500">
            <Trans>Select or highlight a field to view details</Trans>
          </div>
        </div>
      )}
    </aside>
  )
}

const SHOW_TYPE_LABELS: Record<MediaItemType, MessageDescriptor> = {
  movie: msg`Movie`,
  show: msg`Show`,
  season: msg`Season`,
  episode: msg`Episode`,
}

const formatMediaScope = (
  option: RulePropertyOption,
  locale: string,
  t: (descriptor: MessageDescriptor) => string,
): string | null => {
  if (option.isCustom || option.mediaType == null) {
    return null
  }

  if (option.showType && option.showType.length > 0) {
    const parts = option.showType.map((item) => t(SHOW_TYPE_LABELS[item]))
    if (option.mediaType === MediaType.BOTH) {
      parts.unshift(t(msg`Movies`))
    }
    return new Intl.ListFormat(locale, {
      style: 'short',
      type: 'conjunction',
    }).format(parts)
  }

  if (option.mediaType === MediaType.MOVIE) {
    return t(msg`Movies`)
  }
  if (option.mediaType === MediaType.SHOW) {
    return t(msg`Shows`)
  }
  return t(msg`Movies & Shows`)
}
