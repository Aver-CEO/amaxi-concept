import { Component, lazy, memo, Suspense, useCallback, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { useNearScreen } from '../lib/useNearScreen'

import { asset } from '../lib/route'

const BMWScene = lazy(() => import('../bmw-preview/BMWScene'))
const stacked = window.matchMedia('(width < 1024px)')
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
const narrow = window.matchMedia('(width < 768px)')

function useMedia(query: MediaQueryList) {
  return useSyncExternalStore(
    (notify) => {
      query.addEventListener('change', notify)
      return () => query.removeEventListener('change', notify)
    },
    () => query.matches,
  )
}

function StudioPoster({ mobile, final }: { mobile: boolean; final: boolean }) {
  const shot = final ? 'end' : 'start'
  const framing = mobile ? 'compact' : 'wide'
  return (
    <div className="hero-bmw-poster absolute inset-0 overflow-hidden">
      <img src={asset(`hero/bmw-studio-${shot}-${framing}.webp`)} alt="" fetchPriority="high"
        width={mobile ? 1050 : 2340} height={mobile ? 420 : 900} />
    </div>
  )
}

class SceneBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() { return this.state.failed ? this.props.fallback : this.props.children }
}

function ScenePresentation({ mobile, reduced }: { mobile: boolean; reduced: boolean }) {
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const startAfterCommit = useRef<(() => void) | null>(null)
  const onError = useCallback(() => setFailed(true), [])
  const onReady = useCallback((start: () => void) => {
    startAfterCommit.current = start
    setReady(true)
  }, [])
  useLayoutEffect(() => {
    if (!ready || failed) return
    const start = startAfterCommit.current
    startAfterCommit.current = null
    start?.()
  }, [ready, failed])

  const fallback = <StudioPoster mobile={mobile} final />
  return (
    <SceneBoundary fallback={fallback}>
      {!failed && <Suspense fallback={null}>
        <BMWScene mobile={mobile} context reduced={reduced} onReady={onReady} onError={onError} />
      </Suspense>}
      {failed ? fallback : !ready && <StudioPoster mobile={mobile} final={reduced} />}
    </SceneBoundary>
  )
}

export default memo(function HeroVisual() {
  const mobile = useMedia(stacked)
  const reduced = useMedia(reducedMotion)
  const small = useMedia(narrow)
  const ref = useRef<HTMLDivElement>(null)
  // 3D (three.js и модель) грузится, только когда блок подходит к экрану; на узких экранах и при
  // уменьшенном движении вместо сцены статичный кадр припаркованной машины.
  const near = useNearScreen(ref)
  const static3d = small || reduced
  return (
    <div ref={ref} className="hero-bmw-visual pointer-events-none overflow-hidden" aria-hidden="true">
      {static3d ? <StudioPoster mobile={mobile} final />
        : near ? <ScenePresentation key={`${mobile}:${reduced}`} mobile={mobile} reduced={reduced} />
        : <StudioPoster mobile={mobile} final={false} />}
    </div>
  )
})
