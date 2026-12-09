import { useCallback, useEffect, useRef, useState } from 'react';
import PieceIcon from '@/components/board/PieceIcon';
import { Link, useNavigate } from 'react-router-dom';
import JourneyCanvas from '@/components/realm/JourneyCanvas';
import SnapIntro from '@/components/realm/SnapIntro';
import { StonePips } from '@/components/realm/SixStones';
import { useAuth } from '@/store/auth';
import { useQueue } from '@/store/queue';
import { AI_LEVELS } from '@/lib/aiLevels';
import { post } from '@/lib/api';
import { afterUnlock, sounds } from '@/lib/sounds';
import { useSettings } from '@/store/settings';
import { Volume2, VolumeX } from 'lucide-react';

const CHAPTERS = ['The Arrival', 'The Crossing', 'The Oracle', 'The Ascent'];

/** "Ascendant Realms" landing: a scroll-driven journey that leads into the real app. */
export default function Landing() {
  const user = useAuth((s) => s.user);
  const logout = useAuth((s) => s.logout);
  const { lobby } = useQueue();
  const navigate = useNavigate();
  const [chapter, setChapter] = useState(0);
  const [awakened, setAwakened] = useState(false);
  // The snap opening plays once per browser session, and never under reduced motion.
  const [intro, setIntro] = useState(() => !sessionStorage.getItem('endgame-snapped') && !matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [level, setLevel] = useState(4);
  const levelRef = useRef(4);
  const barRef = useRef(null);
  const sections = useRef([]);
  const sound = useSettings((s) => s.sound);
  const toggle = useSettings((s) => s.toggle);

  useEffect(() => {
    levelRef.current = level;
  }, [level]);

  const onProgress = useCallback((p) => {
    if (barRef.current) barRef.current.style.width = `${Math.min(100, p * 100)}%`;
  }, []);
  // Like the design: the Oracle panel is summoned in chapter three and dismissed on leaving it.
  const zoneRef = useRef(false);
  const onOracle = useCallback((z) => {
    if (zoneRef.current && !z) setAwakened(false);
    if (!zoneRef.current && z) sounds.rise();
    zoneRef.current = z;
  }, []);

  useEffect(() => {
    const onScroll = () => setChapter(Math.min(3, Math.floor((scrollY + innerHeight * 0.5) / (innerHeight * 1.4))));
    onScroll();
    addEventListener('scroll', onScroll, { passive: true });
    return () => removeEventListener('scroll', onScroll);
  }, []);

  // A breath of air between chapters (skipped on first paint).
  const lastChapter = useRef(chapter);
  useEffect(() => {
    if (lastChapter.current !== chapter) sounds.travel();
    lastChapter.current = chapter;
  }, [chapter]);

  // Quiet wind under the journey once audio is allowed (first click / key press).
  useEffect(() => {
    if (!sound) return;
    let stop = sounds.ambience();
    // The gesture only starts resuming audio, so begin the wind once it is actually running.
    const start = () =>
      afterUnlock(() => {
        stop();
        stop = sounds.ambience();
      });
    addEventListener('pointerdown', start, { once: true });
    addEventListener('keydown', start, { once: true });
    return () => {
      removeEventListener('pointerdown', start);
      removeEventListener('keydown', start);
      stop();
    };
  }, [sound]);

  const travel = (i) => sections.current[i]?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  const enter = (to) => navigate(user ? to : '/login', user ? undefined : { state: { from: to } });
  const oracleOpen = awakened;
  const rank = AI_LEVELS[level - 1];

  async function doLogout() {
    await post('/auth/logout').catch(() => {});
    logout();
  }

  return (
    <div className="relative text-text">
      {intro && <SnapIntro onDone={() => setIntro(false)} />}
      <JourneyCanvas levelRef={levelRef} onProgress={onProgress} oracleActive={onOracle} onImpact={sounds.impact} />
      <div ref={barRef} className="fixed left-0 top-0 z-50 h-[3px] bg-accent" style={{ width: 0 }} />
      <div aria-hidden className="pointer-events-none fixed inset-0 z-[2]" style={{ boxShadow: 'inset 0 0 100px 20px #101d2455' }} />

      <header className="fixed inset-x-0 top-0 z-40 flex items-center justify-between border-b border-accent/10 px-[4vw] py-5 text-xs tracking-[0.2em] backdrop-blur-md" style={{ background: 'linear-gradient(#0b1d22f0, #0b1d22c8)' }}>
        <Link to="/" className="flex items-center gap-2 text-sm font-bold tracking-[0.45em] sm:text-base"><PieceIcon code="wN" className="h-6 w-6" /> ENDGAME</Link>
        <nav className="flex items-center gap-2" aria-label="Account">
          {user ? (
            <>
              <span className="hidden text-muted sm:inline">{user.username.toUpperCase()}</span>
              <Link to="/play" className="realm-btn !px-3 !py-2.5 sm:!px-5">Enter arena</Link>
              <button onClick={doLogout} className="realm-btn !px-3 !py-2.5">Log out</button>
            </>
          ) : (
            <Link to="/login" className="realm-btn !px-3 !py-2.5 sm:!px-5">Login / Join</Link>
          )}
          <button onClick={() => toggle('sound')} className="realm-btn !px-3 !py-2.5" aria-label={sound ? 'Mute sound' : 'Turn sound on'} title={sound ? 'Mute sound' : 'Turn sound on'}>
            {sound ? <Volume2 size={15} /> : <VolumeX size={15} />}
          </button>
          <button onClick={() => document.documentElement.requestFullscreen?.()} className="realm-btn hidden !px-3 !py-2.5 sm:inline-flex">Fullscreen</button>
        </nav>
      </header>

      <nav aria-label="Journey chapters" className="fixed right-[2vw] top-[40%] z-30 hidden gap-3 md:grid">
        {CHAPTERS.map((c, i) => (
          <button
            key={c}
            onClick={() => travel(i)}
            aria-current={chapter === i ? 'step' : undefined}
            className={`cursor-pointer px-2 py-1.5 text-left text-[10px] tracking-[0.2em] ${chapter === i ? 'border-l-2 border-glow text-white [text-shadow:0_0_12px_#b9ffdc]' : 'text-accent'}`}
          >
            0{i + 1} — {c.replace('The ', '')}
          </button>
        ))}
      </nav>

      <Chapter refFn={(el) => (sections.current[0] = el)} kicker="01 / The Arrival" title={<>The fallen<br />kingdom.</>} hero>
        <p className="!mt-3 font-display text-xl italic !text-glow/90">Whatever it takes.</p>
        <p>Walk through the ruins of a kingdom where every move shapes destiny. Real-time rated chess, a referee that never sleeps, and an Oracle that explains your mistakes.</p>
        <button className="realm-btn" onClick={() => travel(1)}>Begin journey ↓</button>
      </Chapter>

      <Chapter refFn={(el) => (sections.current[1] = el)} kicker="02 / The Crossing" title={<>Choose your<br />battle.</>} right>
        <p>Face a worthy rival in the multiplayer arena: bullet, blitz or rapid, matched within your rating band, clocks kept by the server.</p>
        {lobby.online > 0 && (
          <p className="!mt-0 text-xs tracking-[0.2em] text-accent">
            {lobby.online} ONLINE · {lobby.liveGames} LIVE {lobby.liveGames === 1 ? 'GAME' : 'GAMES'}
          </p>
        )}
        <button className="realm-btn" onClick={() => enter('/play')}>Enter arena</button>
      </Chapter>

      <Chapter refFn={(el) => (sections.current[2] = el)} kicker="03 / The Oracle" title={<>Challenge<br />intelligence.</>}>
        <p>Eight levels of AI powered by Stockfish, running right in your browser. A new challenge at every turn.</p>
        <button className="realm-btn" onClick={() => { setAwakened(true); sounds.awaken(); }}>Awaken the Oracle</button>
      </Chapter>

      <Chapter refFn={(el) => (sections.current[3] = el)} kicker="04 / The Ascent" title={<>Every move<br />has meaning.</>} right>
        <p className="!mt-3 font-display text-xl italic !text-glow/90">We're in the endgame now.</p>
        <p>Millions of possible futures. Only a few of them end in your victory. Game review, accuracy scores and an AI coach grounded in the engine's own lines show you which one you missed.</p>
        <button className="realm-btn" onClick={() => (user ? navigate(`/u/${user.username}`) : navigate('/signup'))}>Explore review</button>
      </Chapter>

      {oracleOpen && (
        <div role="dialog" aria-label="The Oracle" className="realm-arrive fixed bottom-[12vh] right-[5vw] z-30 w-[min(320px,85vw)] border border-sage bg-bg-2/90 p-5 backdrop-blur-md">
          <p className="realm-caption">The Oracle / AI rival</p>
          <h3 className="realm-title my-2 text-3xl">{rank.title}</h3>
          <label htmlFor="oracle-level" className="flex justify-between text-sm">
            <span>Difficulty <output className="font-bold text-glow">{level}</output> / 8</span>
            <span className="text-muted">~{rank.approx} Elo</span>
          </label>
          <input id="oracle-level" type="range" min={1} max={8} value={level} onChange={(e) => setLevel(Number(e.target.value))} className="w-full" />
          <StonePips level={level} className="mt-1" />
          <p className="my-2 text-[13px] text-muted">{rank.quote ? <i className="font-display text-[15px] text-[#ffb27a]">“{rank.quote}”</i> : 'Choose the strength of your opponent.'}</p>
          <div className="flex gap-2">
            <button className="realm-btn realm-btn-primary flex-1" onClick={() => enter(`/ai?level=${level}`)}>Challenge</button>
            <button className="realm-btn" onClick={() => setAwakened(false)}>Close</button>
          </div>
        </div>
      )}

      <aside className="fixed bottom-6 right-[5vw] z-30 hidden items-center gap-4 text-[11px] tracking-[0.2em] sm:flex">
        {chapter === 0 && !oracleOpen && (
          <>
            <button className="realm-btn !py-2.5" onClick={() => enter('/play')}>Explore realm</button>
            <span>SCROLL TO TRAVEL ↓</span>
          </>
        )}
      </aside>
    </div>
  );
}

function Chapter({ refFn, kicker, title, children, right, hero }) {
  return (
    <section ref={refFn} className={`pointer-events-none flex h-[140vh] items-start px-[7vw] pt-[max(110px,18vh)] sm:px-[8vw] ${right ? 'justify-end md:pr-[220px]' : ''}`}>
      <article className="pointer-events-auto sticky top-[max(110px,18vh)] max-w-[650px] space-y-5 [&_p]:max-w-[380px] [&_p]:leading-relaxed [&_p]:text-[#d0e1db] [&_p]:[text-shadow:0_2px_8px_#071b1a]">
        <small className="realm-kicker">{kicker}</small>
        {hero ? <h1 className="realm-title text-[clamp(52px,min(11vw,15vh),160px)] !leading-[0.85] tracking-[-0.06em]">{title}</h1> : <h2 className="realm-title text-[clamp(44px,min(8vw,12vh),110px)]">{title}</h2>}
        {children}
      </article>
    </section>
  );
}
