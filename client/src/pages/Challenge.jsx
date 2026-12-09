import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Swords } from 'lucide-react';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import Spinner from '@/components/ui/Spinner';
import SceneHeader from '@/components/realm/SceneHeader';
import { get, post } from '@/lib/api';
import { useAuth } from '@/store/auth';

export default function Challenge() {
  const { token } = useParams();
  const user = useAuth((s) => s.user);
  const navigate = useNavigate();
  const [c, setC] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    get(`/challenges/${token}`).then(setC).catch((e) => setError(e.message));
  }, [token]);

  useEffect(() => {
    if (c?.gameId) navigate(`/game/${c.gameId}`, { replace: true });
  }, [c, navigate]);

  async function accept() {
    setBusy(true);
    try {
      const r = await post(`/challenges/${token}/accept`);
      navigate(`/game/${r.gameId}`);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  if (error) return <p className="p-8 text-center text-danger">{error} <Link to="/play" className="text-glow">Lobby</Link></p>;
  if (!c) return <Spinner label="Loading challenge" />;
  const mine = user?.id === c.from.id;
  const colour = c.colour === 'random' ? 'random colours' : `you play ${c.colour === 'white' ? 'black' : 'white'}`;

  return (
    <div className="mx-auto mt-8 max-w-lg">
      <SceneHeader caption="The Crossing · A duel is offered" kicker="Friend challenge" title="A challenger awaits." />
      <Card title={<span className="flex items-center gap-2"><Swords className="text-glow" /> Challenge</span>}>
        <p className="mb-4 text-lg">
          <b>{c.from.username}</b> challenges you to a <b>{c.rated ? 'rated' : 'casual'} {c.timeControl}</b> game ({colour}).
        </p>
        {mine ? (
          <p className="text-sm text-muted">This is your own challenge. Send the link to a friend; you’ll be taken to the game when they accept.</p>
        ) : user ? (
          <Button onClick={accept} disabled={busy} size="lg" className="w-full">Accept challenge</Button>
        ) : (
          <Link to="/login" state={{ from: `/challenge/${token}` }} className="realm-btn realm-btn-primary w-full !py-4">Log in to accept</Link>
        )}
      </Card>
    </div>
  );
}
