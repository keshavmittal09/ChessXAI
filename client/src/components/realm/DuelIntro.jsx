import { useEffect } from 'react';
import { sounds } from '@/lib/sounds';

/** "THE DUEL" title card shown for ~2 s when a fresh game opens; never blocks input. */
export default function DuelIntro({ left = 'You', right = 'Rival', caption = 'The Colosseum presents' }) {
  useEffect(() => sounds.duel(), []);
  return (
    <div aria-hidden className="duel-intro pointer-events-none fixed inset-0 z-[60] grid place-content-center bg-[#07191de8] text-center">
      <small className="realm-caption">{caption}</small>
      <p className="realm-title my-3 text-[clamp(45px,9vw,120px)]">THE DUEL</p>
      <p className="tracking-[0.3em] text-[#a7c8c1]">
        {left.toUpperCase()} &nbsp;— VS —&nbsp; {right.toUpperCase()}
      </p>
    </div>
  );
}
