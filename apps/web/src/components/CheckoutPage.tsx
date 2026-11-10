import { useRef, useState, type FormEvent, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { AlertTriangle, ClipboardCheck, Loader2, MapPin, ShoppingCart, Store, Truck, UserRound } from 'lucide-react'
import { availableQty, fmtPrice, getProduct } from '../lib/catalog'
import { useCart } from '../lib/cart'
import {
  EMPTY_FORM, FIELD_ORDER, LIMITS, TEST_CONTACT, findAvailabilityIssues, formatPhone, validateCheckout,
  type AvailabilityIssue, type CheckoutErrors, type CheckoutField, type CheckoutForm, type Fulfillment,
} from '../lib/checkout'
import { newRequestKey, ordersStore } from '../lib/orders'
import { Link, navigate } from '../lib/route'
import { Breadcrumbs, DemoNote, ProductTile } from './Shop'

const field =
  'h-13 w-full rounded-field border bg-paper-50 px-4 text-base outline-none transition focus:border-ink-950 focus:bg-white focus:ring-4 focus:ring-amaxi-400/30 aria-[invalid=true]:border-red-500 aria-[invalid=true]:bg-red-50/40'

/** Небольшая пауза делает состояние «Сохраняем…» видимым и проверяемым. */
const SAVE_DELAY_MS = 450

function FieldError({ id, msg }: { id: string; msg?: string }) {
  return msg ? <p id={id} className="mt-1.5 text-sm font-medium text-red-600">{msg}</p> : null
}

function Section({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <fieldset className="rounded-card border border-paper-200 bg-paper-0 p-5 sm:p-6">
      <legend className="float-left mb-4 flex w-full items-center gap-2.5 text-lg font-extrabold">
        <span className="grid size-8 place-items-center rounded-full bg-paper-50">{icon}</span>{title}
      </legend>
      <div className="clear-both">{children}</div>
    </fieldset>
  )
}

export function CheckoutSteps({ current }: { current: 1 | 2 | 3 }) {
  const steps = ['Корзина', 'Оформление', 'Заявка']
  return (
    <ol className="mt-4 flex flex-wrap items-center gap-1.5 text-sm sm:gap-2" aria-label="Шаги оформления">
      {steps.map((s, i) => {
        const n = i + 1
        const state = n < current ? 'done' : n === current ? 'now' : 'next'
        return (
          <li key={s} className="flex items-center gap-1.5 sm:gap-2" aria-current={state === 'now' ? 'step' : undefined}>
            {i > 0 && <span className={`h-px w-3 sm:w-8 ${n <= current ? 'bg-ink-950' : 'bg-paper-200'}`} aria-hidden />}
            <span className={`grid size-6 place-items-center rounded-full text-xs font-extrabold ${state === 'now' ? 'bg-amaxi-400 text-ink-950' : state === 'done' ? 'bg-ink-950 text-white' : 'bg-paper-200 text-ink-600'}`}>{n}</span>
            <span className={state === 'next' ? 'text-ink-600' : 'font-bold'}>{s}</span>
          </li>
        )
      })}
    </ol>
  )
}

export default function CheckoutPage() {
  const cart = useCart()
  const [form, setForm] = useState<CheckoutForm>(EMPTY_FORM)
  const [errors, setErrors] = useState<CheckoutErrors>({})
  const [issues, setIssues] = useState<AvailabilityIssue[]>([])
  const [saveError, setSaveError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const inFlight = useRef(false) // синхронная защита от двойного нажатия (state обновляется не мгновенно)
  const [requestKey] = useState(newRequestKey)
  const formRef = useRef<HTMLFormElement>(null)

  const rows = cart.lines.flatMap((l) => { const p = getProduct(l.productId); return p ? [{ p, qty: l.qty }] : [] })

  const set = <K extends CheckoutField>(k: K, v: CheckoutForm[K]) => {
    setForm((f) => ({ ...f, [k]: v }))
    if (errors[k]) setErrors((e) => { const next = { ...e }; delete next[k]; return next })
  }

  const fillTest = () => {
    const delivery = form.fulfillment === 'delivery'
    setForm((f) => ({ ...f, name: TEST_CONTACT.name, phone: TEST_CONTACT.phone, address: delivery && !f.address.trim() ? TEST_CONTACT.address : f.address }))
    setErrors((e) => { const next = { ...e }; delete next.name; delete next.phone; if (delivery) delete next.address; return next })
  }

  const focusFirst = (errs: CheckoutErrors) => {
    const first = FIELD_ORDER.find((k) => errs[k])
    if (first) formRef.current?.querySelector<HTMLElement>(`[data-field="${first}"]`)?.focus()
  }

  const checkStock = () => findAvailabilityIssues(cart.lines, availableQty, (id) => getProduct(id)?.name)

  const fixCart = () => {
    for (const i of issues) cart.setQty(i.productId, i.available)
    setIssues([])
  }

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (inFlight.current) return
    setSaveError(null)
    const errs = validateCheckout(form)
    setErrors(errs)
    if (Object.keys(errs).length) { focusFirst(errs); return }
    const found = checkStock()
    setIssues(found)
    if (found.length || !cart.lines.length) return

    inFlight.current = true
    setSubmitting(true)
    window.setTimeout(() => {
      // Повторная проверка непосредственно перед сохранением: остатки могли измениться в другой вкладке.
      const again = checkStock()
      if (again.length) { setIssues(again); inFlight.current = false; setSubmitting(false); return }
      const lines = cart.lines.flatMap((l) => {
        const p = getProduct(l.productId)
        return p ? [{ productId: p.id, name: p.name, brand: p.brand, article: p.article, price: p.price, qty: l.qty }] : []
      })
      // Сохраняется только состав и способ получения. Имя, телефон, адрес и комментарий остаются в памяти страницы.
      const res = ordersStore.place({ requestKey, fulfillment: form.fulfillment as Fulfillment, lines })
      if (!res.ok) { setSaveError(res.error); inFlight.current = false; setSubmitting(false); return }
      cart.clear()
      navigate(`/account?created=${encodeURIComponent(res.order.number)}`)
    }, SAVE_DELAY_MS)
  }

  const describedBy = (k: CheckoutField) => (errors[k] ? `err-${k}` : undefined)

  return (
    <div className="pb-20">
      <div className="border-b border-paper-200 bg-paper-0">
        <div className="container-x py-5 sm:py-7">
          <Breadcrumbs items={[{ label: 'Главная', href: '/' }, { label: 'Корзина', href: '/cart' }, { label: 'Оформление' }]} />
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">Оформление заявки</h1>
          <CheckoutSteps current={2} />
        </div>
      </div>

      <div className="container-x mt-6">
        <DemoNote>Заявка будет тестовой: она сохранится только в этом браузере и не уйдёт в магазин.</DemoNote>
        {cart.notice && (
          <p role="status" className="mt-4 flex items-start justify-between gap-3 rounded-field border border-amber-300 bg-amber-50 p-3 text-sm">
            <span>{cart.notice}</span>
            <button onClick={cart.dismissNotice} className="shrink-0 font-bold underline underline-offset-4">Закрыть</button>
          </p>
        )}

        {rows.length === 0 ? (
          <div className="mt-8 rounded-panel border border-dashed border-paper-200 bg-paper-0 px-6 py-16 text-center" data-testid="checkout-empty">
            <span className="mx-auto mb-4 grid size-16 place-items-center rounded-full bg-paper-50"><ShoppingCart size={28} /></span>
            <p className="text-xl font-extrabold">Оформлять пока нечего</p>
            <p className="mx-auto mt-2 max-w-sm text-sm text-ink-600">Корзина пуста. Добавьте товары из каталога, а созданные заявки ищите в разделе «Мои заявки».</p>
            <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
              <Link href="/catalog" className="inline-flex justify-center rounded-field bg-amaxi-400 px-7 py-3.5 font-extrabold transition hover:bg-amaxi-500">Перейти в каталог</Link>
              <Link href="/account" className="inline-flex justify-center rounded-field border border-paper-200 px-7 py-3.5 font-bold transition hover:border-ink-950">Мои заявки</Link>
            </div>
          </div>
        ) : (
          <form ref={formRef} onSubmit={submit} noValidate className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start" aria-busy={submitting}>
            <div className="min-w-0 space-y-5">
              <Section icon={<UserRound size={17} />} title="Покупатель">
                <div className="mb-4 flex flex-col gap-2 rounded-field bg-paper-50 p-3 text-sm sm:flex-row sm:items-center sm:justify-between">
                  <span className="text-ink-600">Не вводите настоящие данные: это демонстрация.</span>
                  <button type="button" onClick={fillTest} className="shrink-0 self-start font-bold underline underline-offset-4 hover:text-ink-600 sm:self-auto">Подставить тестовые</button>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="c-name" className="mb-1.5 block text-sm font-semibold">Имя</label>
                    <input id="c-name" data-field="name" value={form.name} onChange={(e) => set('name', e.target.value)} maxLength={LIMITS.nameMax + 20}
                      placeholder="Например, Тест Тестов" autoComplete="off" className={field} aria-invalid={!!errors.name} aria-describedby={describedBy('name')} aria-required />
                    <FieldError id="err-name" msg={errors.name} />
                  </div>
                  <div>
                    <label htmlFor="c-phone" className="mb-1.5 block text-sm font-semibold">Телефон</label>
                    <input id="c-phone" data-field="phone" type="tel" inputMode="tel" value={form.phone} onChange={(e) => set('phone', e.target.value)} onBlur={() => set('phone', formatPhone(form.phone))}
                      maxLength={24} placeholder="+7 (900) 000-00-00" autoComplete="off" className={field} aria-invalid={!!errors.phone} aria-describedby={describedBy('phone')} aria-required />
                    <FieldError id="err-phone" msg={errors.phone} />
                  </div>
                </div>
              </Section>

              <Section icon={<MapPin size={17} />} title="Способ получения">
                <div role="radiogroup" aria-label="Способ получения" aria-invalid={!!errors.fulfillment} aria-describedby={describedBy('fulfillment')} className="grid gap-3 sm:grid-cols-2">
                  {([
                    { v: 'pickup', icon: <Store size={20} />, title: 'Самовывоз', text: 'Из магазина AMAXI в Крымске. Точный адрес уточняется.' },
                    { v: 'delivery', icon: <Truck size={20} />, title: 'Доставка', text: 'По указанному адресу. Стоимость доставки в сумму не входит.' },
                  ] as const).map((o, i) => {
                    const on = form.fulfillment === o.v
                    return (
                      <label key={o.v} className={`relative flex cursor-pointer gap-3 rounded-card border-2 p-4 transition ${on ? 'border-ink-950 bg-amaxi-400/10' : errors.fulfillment ? 'border-red-400' : 'border-paper-200 hover:border-ink-950/30'}`}>
                        <input type="radio" name="fulfillment" value={o.v} checked={on} onChange={() => set('fulfillment', o.v as Fulfillment)}
                          data-field={i === 0 ? 'fulfillment' : undefined} className="peer sr-only" />
                        <span className={`grid size-10 shrink-0 place-items-center rounded-full ${on ? 'bg-amaxi-400' : 'bg-paper-50'}`}>{o.icon}</span>
                        <span>
                          <span className="block font-extrabold">{o.title}</span>
                          <span className="mt-0.5 block text-sm text-ink-600">{o.text}</span>
                        </span>
                        <span className="pointer-events-none absolute inset-0 rounded-card peer-focus-visible:ring-4 peer-focus-visible:ring-amaxi-400/50" aria-hidden />
                      </label>
                    )
                  })}
                </div>
                <FieldError id="err-fulfillment" msg={errors.fulfillment} />

                <AnimatePresence initial={false}>
                  {form.fulfillment === 'delivery' && (
                    <motion.div key="addr" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22 }} className="overflow-hidden">
                      <div className="pt-4">
                        <label htmlFor="c-address" className="mb-1.5 block text-sm font-semibold">Адрес доставки</label>
                        <input id="c-address" data-field="address" value={form.address} onChange={(e) => set('address', e.target.value)} maxLength={LIMITS.addressMax + 20}
                          placeholder="Город, улица, дом, квартира" autoComplete="off" className={field} aria-invalid={!!errors.address} aria-describedby={describedBy('address')} aria-required />
                        <FieldError id="err-address" msg={errors.address} />
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </Section>

              <Section icon={<ClipboardCheck size={17} />} title="Комментарий">
                <label htmlFor="c-comment" className="sr-only">Комментарий к заявке</label>
                <textarea id="c-comment" data-field="comment" rows={3} value={form.comment} onChange={(e) => set('comment', e.target.value)}
                  placeholder="Например, удобное время для звонка" aria-invalid={!!errors.comment} aria-describedby={describedBy('comment') ?? 'comment-count'}
                  className="w-full rounded-field border border-paper-200 bg-paper-50 px-4 py-3 text-base outline-none transition focus:border-ink-950 focus:bg-white focus:ring-4 focus:ring-amaxi-400/30 aria-[invalid=true]:border-red-500" />
                <div className="mt-1 flex justify-between gap-3">
                  <FieldError id="err-comment" msg={errors.comment} />
                  <span id="comment-count" className={`ml-auto text-xs ${form.comment.trim().length > LIMITS.comment ? 'font-bold text-red-600' : 'text-ink-600'}`}>{form.comment.trim().length} / {LIMITS.comment}</span>
                </div>
              </Section>

              <div className="rounded-card border border-paper-200 bg-paper-0 p-5 sm:p-6">
                <label className="flex cursor-pointer items-start gap-3 text-sm">
                  <input type="checkbox" data-field="consent" checked={form.consent} onChange={(e) => set('consent', e.target.checked)}
                    className="mt-0.5 size-5 shrink-0 accent-ink-950" aria-invalid={!!errors.consent} aria-describedby={describedBy('consent')} />
                  <span>Согласен на обработку персональных данных.</span>
                </label>
                <FieldError id="err-consent" msg={errors.consent} />
              </div>
            </div>

            <aside className="space-y-4 lg:sticky lg:top-24" aria-label="Ваша заявка">
              <div className="rounded-card border border-paper-200 bg-paper-0 p-5">
                <div className="flex items-baseline justify-between gap-3">
                  <h2 className="text-lg font-extrabold">Ваша заявка</h2>
                  <Link href="/cart" className="text-sm font-bold underline underline-offset-4 hover:text-ink-600">Изменить</Link>
                </div>
                <ul className="mt-4 divide-y divide-paper-200" data-testid="checkout-lines">
                  {rows.map(({ p, qty }) => (
                    <li key={p.id} className="flex gap-3 py-3 first:pt-0">
                      <ProductTile p={p} className="size-14 shrink-0 rounded-lg" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold leading-snug">{p.name}</p>
                        <p className="mt-0.5 text-xs text-ink-600">{qty} × {fmtPrice(p.price)}</p>
                      </div>
                      <p className="shrink-0 text-sm font-extrabold">{fmtPrice(p.price * qty)}</p>
                    </li>
                  ))}
                </ul>
                <dl className="mt-2 space-y-2 border-t border-paper-200 pt-4 text-sm">
                  <div className="flex justify-between"><dt className="text-ink-600">Товаров</dt><dd className="font-semibold" data-testid="checkout-count">{cart.count} шт.</dd></div>
                  {form.fulfillment === 'delivery' && <div className="flex justify-between"><dt className="text-ink-600">Доставка</dt><dd className="font-semibold">не рассчитывается</dd></div>}
                  <div className="flex items-end justify-between border-t border-paper-200 pt-3"><dt className="font-bold">Итого (демо)</dt><dd className="text-2xl font-extrabold tracking-tight" data-testid="checkout-total">{fmtPrice(cart.total)}</dd></div>
                </dl>
              </div>

              {issues.length > 0 && (
                <div role="alert" className="rounded-card border border-red-200 bg-red-50 p-4 text-sm" data-testid="checkout-issues">
                  <p className="flex items-center gap-2 font-extrabold text-red-700"><AlertTriangle size={17} /> Не хватает товара</p>
                  <ul className="mt-2 space-y-1">
                    {issues.map((i) => (
                      <li key={i.productId}>{i.name}: в корзине {i.requested}, {i.available ? `доступно ${i.available}` : 'нет в наличии'}</li>
                    ))}
                  </ul>
                  <button type="button" onClick={fixCart} className="mt-3 rounded-field bg-ink-950 px-4 py-2.5 font-bold text-white transition hover:bg-ink-800">Исправить по наличию</button>
                </div>
              )}

              <div className="rounded-card bg-ink-950 p-5 text-white">
                <p className="font-extrabold text-amaxi-400">Это демонстрационная заявка</p>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-400">
                  Она сохранится только в этом браузере и никуда не отправится. Оплата не нужна, товар не резервируется.
                  Имя, телефон, адрес и комментарий проверяются, но не сохраняются.
                </p>
                {saveError && <p role="alert" className="mt-3 rounded-field bg-red-500/15 p-3 text-sm text-red-200">{saveError}</p>}
                <button type="submit" disabled={submitting} data-testid="checkout-submit"
                  className="mt-4 inline-flex h-14 w-full items-center justify-center gap-2 rounded-field bg-amaxi-400 px-6 font-extrabold text-ink-950 transition hover:bg-amaxi-500 active:scale-[0.98] disabled:cursor-wait disabled:opacity-80 disabled:active:scale-100">
                  {submitting ? <><Loader2 size={20} className="animate-spin" /> Сохраняем…</> : 'Создать демо-заявку'}
                </button>
              </div>
            </aside>
          </form>
        )}
      </div>
    </div>
  )
}
