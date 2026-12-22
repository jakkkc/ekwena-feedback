import { lowestChannel, type ChannelRow } from '@/lib/channels'
import { MIN_FOR_AVERAGE } from '@/lib/areaStats'
import { LOW } from '@/lib/palette'
import { channelTip } from '@/lib/tips'
import { Hint } from './Tip'

// One row per group: share of responses as a bar, with that group's rating and NPS underneath.
export function ChannelRows({ rows, href }: { rows: ChannelRow[]; href?: (row: ChannelRow) => string }) {
  const total = rows.reduce((a, r) => a + r.count, 0)
  const lowest = lowestChannel(rows)
  return (
    <div className="flex flex-col gap-1">
      {rows.map((r) => {
        const percent = total ? Math.round((r.count / total) * 100) : 0
        return (
          <Hint key={r.key} tip={channelTip(r, total)} className="rounded-lg py-1.5 font-body hover:bg-beige-light transition">
            <div className="flex justify-between items-baseline gap-2 text-sm text-brown">
              {href && r.count > 0 ? (
                <a href={href(r)} className="underline decoration-dotted hover:text-orange transition">{r.label}</a>
              ) : (
                <span>{r.label}</span>
              )}
              <span>
                <span className="font-semibold">{r.count}</span>
                <span className="text-xs text-brown-light ml-1">{percent}%</span>
              </span>
            </div>
            <div className="mt-1 h-2.5 rounded-full overflow-hidden bg-beige-light">
              <div className="h-full rounded-full bg-orange" style={{ width: `${percent}%` }} />
            </div>
            {r.count > 0 && (
              <p className="mt-1 text-[11px] text-brown-light">
                {r.avg == null ? `Too few responses for an average (under ${MIN_FOR_AVERAGE})` : `${r.avg}★ average`}
                {r.nps != null && ` · NPS ${r.nps}`}
                {r.key === lowest && <span className="font-semibold" style={{ color: LOW }}> · ▼ lowest</span>}
              </p>
            )}
          </Hint>
        )
      })}
    </div>
  )
}
