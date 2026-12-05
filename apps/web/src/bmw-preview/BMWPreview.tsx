import { useCallback, useEffect, useState } from 'react'
import BMWScene, { HERO_DURATION, previewDiagnostics } from './BMWScene'
import Header from '../components/Header'
import LeadModal, { type LeadTopic } from '../components/LeadModal'
import { CartProvider } from '../lib/cart'
import '../index.css'

const { QUERY, QUALITY, CLEAN, CAPTURE_AT, QUALITY_FOCUS, DIAGNOSTIC_FRAME, LIGHTS_OFF, HOOD_DETAIL, PAINT_SHADOW } = previewDiagnostics

export default function BMWPreview() {
  const poster = QUERY.get('hero-poster')
  const context = QUERY.has('context')
  const [mobile, setMobile] = useState(() => window.matchMedia('(max-width: 699px)').matches)
  const forceReduced = QUERY.has('reduced') || QUALITY
  const [systemReduced, setSystemReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [manualPlay, setManualPlay] = useState(false)
  const reduced = !DIAGNOSTIC_FRAME && !manualPlay && (forceReduced || systemReduced)
  const [replay, setReplay] = useState(0)
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [lead, setLead] = useState<LeadTopic>(null)
  const [mockNotice, setMockNotice] = useState(false)
  useEffect(() => {
    const media = window.matchMedia('(max-width: 699px)')
    const update = () => setMobile(media.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setSystemReduced(media.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  const ready = useCallback((start: () => void) => { setState('ready'); start() }, [])
  const failed = useCallback(() => setState('error'), [])
  const restart = () => { setState('loading'); setReplay((value) => value + 1) }
  const saveNativePng = () => {
    const canvas = document.querySelector('.context-car canvas, .preview canvas') as HTMLCanvasElement | null
    canvas?.toBlob((blob) => {
      if (!blob) return
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = CAPTURE_AT === null ? `bmw-quality-${QUALITY_FOCUS}.png` : `bmw-drive-${CAPTURE_AT.toFixed(1)}.png`
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    }, 'image/png')
  }
  const mode = <div className="preview-mode" role="status">
    <strong>{DIAGNOSTIC_FRAME ? `Диагностический кадр: ${CAPTURE_AT!.toLocaleString('ru-RU', { maximumFractionDigits: 1 })} с` : reduced ? 'Без движения' : 'Анимация'}</strong>
    {DIAGNOSTIC_FRAME ? <span>Воспроизведение остановлено параметром адреса</span> : reduced && <span>Причина: {QUALITY ? 'проверка качества автомобиля' : forceReduced ? 'параметр reduced в адресе' : 'системная настройка уменьшения движения'}</span>}
    {LIGHTS_OFF && <span>Диагностика: фары выключены</span>}
    {manualPlay && (forceReduced || systemReduced) && <span>Запущено по запросу</span>}
  </div>
  const scene = <>
    <BMWScene mobile={poster ? poster === 'mobile' : mobile} context={context || !!poster} reduced={reduced} replay={replay} onReady={ready} onError={failed} />
    <div className="preview-message" role={state === 'error' ? 'alert' : 'status'} hidden={state === 'ready'}>
      {state === 'error' ? 'Не удалось загрузить 3D-модель BMW X3. Обновите страницу.' : 'Загружаем BMW X3…'}
    </div>
  </>
  const controls = <div className={`preview-check-panel${context ? '' : ' preview-check-panel--standalone'}`}>
    {mode}
    {DIAGNOSTIC_FRAME && <a className="preview-replay" href={`/bmw-preview.html${context ? '?context' : ''}`}>Обычный просмотр</a>}
    {context && !HOOD_DETAIL && <a className="preview-replay" href={`/bmw-preview.html?context&hood-detail&at=${HERO_DURATION}`}>Кузов крупно</a>}
    {HOOD_DETAIL && <a className="preview-replay" href={`/bmw-preview.html?context&hood-detail&at=${HERO_DURATION}${PAINT_SHADOW ? '' : '&paint-shadow'}`}>{PAINT_SHADOW ? 'Без теней на лаке' : 'Тени на лаке'}</a>}
    {QUALITY || CAPTURE_AT !== null
      ? <button className="preview-replay" type="button" disabled={state !== 'ready'} onClick={saveNativePng}>Сохранить PNG буфера</button>
      : reduced
      ? <button className="preview-replay" type="button" disabled={state !== 'ready'} onClick={() => { setManualPlay(true); restart() }}>Проиграть анимацию по запросу</button>
      : <button className="preview-replay" type="button" disabled={state !== 'ready'} onClick={restart} aria-label="Повторить анимацию BMW">Повторить</button>}
  </div>
  if (!context) return <><main className={poster ? "preview !min-h-0" : "preview"} aria-label="Предпросмотр BMW X3">{scene}</main>{(QUALITY || !CLEAN) && controls}</>
  return <CartProvider>
    <div className="preview-context-header"><Header onLead={() => setLead({ title: 'Заявка на подбор запчасти' })} /></div>
    <main className={`context-hero${CLEAN ? ' context-hero--clean' : ''}`} aria-label="BMW в контексте главной AMAXI">
      <div className="context-copy">
        <h1>Подберём запчасти для вашего автомобиля</h1>
        <p className="context-intro">Ищите по артикулу, марке автомобиля или VIN. Если сомневаетесь в подборе, его проверит специалист магазина.</p>
        <div className="context-search" aria-label="Макет формы поиска">
          <div className="context-tabs" aria-label="Способ подбора"><span>Артикул</span><span>Автомобиль</span><span>VIN</span></div>
          <form onSubmit={(event) => { event.preventDefault(); setMockNotice(true) }}>
            <label htmlFor="context-query" className="sr-only">Артикул, OEM или название</label>
            <input id="context-query" placeholder="Артикул, OEM или название" autoComplete="off" />
            <button type="submit">Найти</button>
          </form>
          <p className="context-mock-note" role={mockNotice ? 'status' : undefined}>{mockNotice ? 'Поиск в этом визуальном макете не подключён.' : 'Визуальный макет: поиск здесь не подключён.'}</p>
        </div>
      </div>
      <div className="preview context-car" aria-label="Анимация BMW X3">{scene}</div>
    </main>
    {!CLEAN && controls}
    <LeadModal topic={lead} onClose={() => setLead(null)} />
  </CartProvider>
}
