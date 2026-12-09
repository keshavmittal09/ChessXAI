import { Suspense } from 'react';
import { Outlet, useLocation, useSearchParams } from 'react-router-dom';
import Navbar from './Navbar';
import RealmBackdrop from '@/components/realm/RealmBackdrop';
import Spinner from '@/components/ui/Spinner';

/** Maps the route to a realm scene (backdrop theme). */
function sceneFor(pathname, params) {
  if (pathname.startsWith('/game')) return 'game';
  if (pathname.startsWith('/watch')) return 'watch';
  if (pathname.startsWith('/review')) return 'review';
  if (pathname.startsWith('/ai')) return params.get('game') ? 'game' : 'ai';
  if (pathname.startsWith('/leaderboard')) return 'leader';
  if (pathname.startsWith('/u/')) return 'profile';
  if (pathname.startsWith('/admin')) return 'admin';
  if (pathname.startsWith('/puzzles')) return 'puzzles';
  return 'lobby';
}

export default function Layout() {
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const scene = sceneFor(pathname, params);
  return (
    <div className="flex min-h-svh flex-col">
      <RealmBackdrop scene={scene} />
      <Navbar />
      <main key={pathname} className="realm-arrive mx-auto w-full max-w-[1400px] flex-1 px-3 pb-8 pt-4 sm:px-[3vw]">
        <Suspense fallback={<Spinner />}>
          <Outlet />
        </Suspense>
      </main>
      <footer className="mx-auto w-full max-w-[1400px] px-3 pb-5 text-[11px] tracking-[0.18em] text-muted/70 sm:px-[3vw]">
        ENDGAME · BUILT BY TEAM CHESSXAI · <i className="font-display normal-case tracking-normal">“I love you 3000.”</i>
      </footer>
    </div>
  );
}
