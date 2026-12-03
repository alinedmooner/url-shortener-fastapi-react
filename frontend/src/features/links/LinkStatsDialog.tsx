/**
 * Analytics for one link, in a dialog (container).
 *
 * Loaded with `React.lazy` (**Dynamic Import** pattern): its code is fetched
 * only when someone opens stats, keeping the initial bundle small.
 */
import type { Link } from '../../api/types'
import { Button, Dialog, Loader } from '../../design-system'
import { ClicksChart } from './ClicksChart'
import { useLinkStats } from './queries'

/**
 * One headline number.
 *
 * @param props - Stat props.
 * @param props.label - What the number counts.
 * @param props.value - The number.
 * @returns The stat tile.
 */
function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="stat">
      <span className="al-eyebrow">{label}</span>
      <span className="stat__value">{value}</span>
    </div>
  )
}

/**
 * Fetch and show a link's stats.
 *
 * @param props - Dialog props.
 * @param props.link - The link to inspect.
 * @param props.onClose - Close the dialog.
 * @returns The dialog.
 */
export default function LinkStatsDialog({ link, onClose }: { link: Link; onClose: () => void }) {
  const stats = useLinkStats(link.code)
  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      title={`Stats · ${link.code}`}
      description={link.target_url}
      footer={
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      }
    >
      {stats.isPending ? (
        <Loader size={24} label="Loading stats" />
      ) : stats.isError ? (
        <p role="alert">{stats.error.message}</p>
      ) : (
        <div className="stats">
          <div className="stats__tiles">
            <Stat label="Total clicks" value={stats.data.click_count} />
            <Stat label="Unique visitors" value={stats.data.unique_visitors} />
          </div>
          <ClicksChart data={stats.data.clicks_by_day} />
        </div>
      )}
    </Dialog>
  )
}
