import { lazy, Suspense, useCallback, useState } from 'react';
import { INTRO_STORAGE_KEY } from '../game/travelerIntro/introConfig';
const Intro = lazy(() => import('../components/traveler/intro/TravelerIntro').then(m => ({ default: m.TravelerIntro })));
const Portal = lazy(() => import('./TravelerPortalPage').then(m => ({ default: m.TravelerPortalPage })));

export function TravelerEntryPage() {
  const [intro, setIntro] = useState(() => { try { return localStorage.getItem(INTRO_STORAGE_KEY) !== 'seen'; } catch { return true; } });
  const finish = useCallback(() => { try { localStorage.setItem(INTRO_STORAGE_KEY, 'seen'); } catch { /* Private browsing can disable storage; entering the lab still works. */ } setIntro(false); }, []);
  return <Suspense fallback={<div role="status" style={{ padding: '2rem', color: '#f1cf82', background: '#070f1e', minHeight: '100dvh' }}>TRAVELER · Preparando la misión…</div>}>
    {intro ? <Intro onFinish={finish} /> : <Portal onReplayIntro={() => setIntro(true)} />}
  </Suspense>;
}
