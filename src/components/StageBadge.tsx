import type { StageKey } from '../lib/types'

export function StageBadge({ stage, label }: { stage: StageKey; label: string }) {
  return <span className={`stage-badge stage-${stage}`}>{label}</span>
}
