import { Component, type ErrorInfo, type ReactNode } from 'react'

/**
 * Последняя линия защиты: если при отрисовке возникла ошибка (например, не загрузился
 * чанк после обновления сайта), показываем понятный экран вместо пустой страницы.
 */
export default class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() { return { failed: true } }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    console.error('Ошибка отрисовки', error, info.componentStack)
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main className="grid min-h-dvh place-items-center bg-paper-50 px-4 text-ink-950">
        <div className="max-w-md text-center">
          <h1 className="text-2xl font-bold">Не удалось открыть страницу</h1>
          <p className="mt-3 text-ink-600">Попробуйте обновить страницу. Если ошибка повторяется, вернитесь на главную.</p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <button onClick={() => window.location.reload()} className="btn btn-primary">Обновить</button>
            <a href="/" className="btn btn-outline">На главную</a>
          </div>
        </div>
      </main>
    )
  }
}
