import { Link } from 'react-router-dom';
import Modal from '@/components/ui/Modal';
import Button from '@/components/ui/Button';
import { REASON_TEXT, resultHeadline, signed } from '@/lib/format';
import { endgameQuote } from '@/lib/quotes';

/** Result screen with the exact Elo deltas (evaluators check one game by hand). */
export default function ResultModal({ open, onClose, over, myColor, white, black, onRematch, rematchState, reviewId }) {
  if (!over) return null;
  const aborted = over.status === 'ABORTED';
  const rows = [
    { c: 'w', p: white },
    { c: 'b', p: black },
  ];
  const quote = endgameQuote(over, myColor);
  return (
    <Modal open={open} onClose={onClose} title={aborted ? 'Game aborted' : resultHeadline(over.result, myColor)}>
      {quote && <p className="-mt-1 mb-2 font-display text-lg italic text-glow/90">“{quote}”</p>}
      <p className="mb-4 text-muted">
        {aborted ? 'No moves were made in time. The game is unrated.' : `${over.result?.replace('1/2-1/2', '½-½')} · ${REASON_TEXT[over.reason] ?? over.reason}`}
      </p>
      {over.ratingDelta && (
        <table className="mb-4 w-full text-sm">
          <thead>
            <tr className="text-left text-muted">
              <th className="py-1 font-normal">Player</th>
              <th className="font-normal">Before</th>
              <th className="font-normal">Change</th>
              <th className="font-normal">After</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ c, p }) => (
              <tr key={c} className={myColor === c ? 'font-semibold' : ''}>
                <td className="py-1">{p?.username ?? (c === 'w' ? 'White' : 'Black')}</td>
                <td className="tabular">{over.ratingBefore?.[c]}</td>
                <td className={`tabular ${over.ratingDelta[c] >= 0 ? 'text-ok' : 'text-danger'}`}>
                  {signed(over.ratingDelta[c])} <span className="text-xs text-muted">({signed(over.ratingDeltaExact?.[c])})</span>
                </td>
                <td className="tabular">{over.ratingBefore?.[c] + over.ratingDelta[c]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div className="flex flex-wrap gap-2">
        {onRematch && (
          <Button onClick={onRematch} disabled={rematchState === 'sent'} title="I can do this all day.">
            {rematchState === 'sent' ? 'Rematch offered…' : rematchState === 'received' ? 'Accept rematch' : 'Rematch'}
          </Button>
        )}
        {!aborted && reviewId && (
          <Link to={`/review/${reviewId}`} className="realm-btn realm-btn-primary !px-4 !py-2.5">
            Game Review
          </Link>
        )}
        <Link to="/play" className="inline-flex items-center border border-accent/50 px-4 py-2 text-xs uppercase tracking-[0.12em] hover:bg-accent hover:text-ink">
          Lobby
        </Link>
      </div>
    </Modal>
  );
}
