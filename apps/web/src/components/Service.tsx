import { useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowRight, CalendarCheck, CheckCircle2, Clock, Headset, Info, MapPin, Phone } from 'lucide-react'
import { CONTACTS, SERVICES } from '../data/content'
import { PartArt } from './Parts'
import { SectionHead } from './Sections'
import { Link, navigate } from '../lib/route'
import { revealItem, revealList, revealViewport } from '../lib/motion'
import { TEST_CONTACT } from '../lib/checkout'
import { newRequestKey, requestsStore } from '../lib/requests'
import { fmtWish } from '../lib/requestFormat'
import ServiceHero3D from './ServiceHero3D'
import { zoneByService, type ZoneId } from '../service3d/config'

/** Блок на главной: «Автосервис AMAXI» */
export function ServiceTeaser() {
  return (
    <section id="service-teaser" className="bg-ink-950 py-16 text-white sm:py-20">
      <div className="container-x">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-xl">
            <h2 className="text-[26px] font-bold leading-tight sm:text-[32px]">Автосервис AMAXI</h2>
            <p className="mt-3 text-ink-400">Не только запчасти: обслуживаем и ремонтируем автомобили. Выберите направление и запишитесь заранее.</p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <button onClick={() => navigate('/service#booking')} className="btn btn-primary">
              <CalendarCheck size={19} /> Записаться в автосервис
            </button>
            <Link href="/service" className="btn btn-ghost-dark">Все услуги <ArrowRight size={16} /></Link>
          </div>
        </div>

        <motion.ul className="mt-10 grid grid-cols-2 gap-px overflow-hidden rounded-card border border-ink-800 bg-ink-800 lg:grid-cols-4"
          initial="hidden" whileInView="show" viewport={revealViewport} variants={revealList}>
          {SERVICES.map((s) => (
            <motion.li key={s.id} variants={revealItem} className="bg-ink-950">
              <Link href="/service#services" className="group flex h-full flex-col p-4 transition-colors hover:bg-ink-900 sm:p-5">
                <span className="art-dark relative block aspect-[16/10]">
                  <PartArt name={s.art} className="absolute inset-0 m-auto h-full w-full" />
                </span>
                <span className="mt-3 text-sm font-semibold leading-tight sm:text-base">{s.title}</span>
              </Link>
            </motion.li>
          ))}
          <motion.li variants={revealItem} className="bg-ink-950">
            <Link href="/service#booking" className="group flex h-full min-h-40 flex-col justify-between bg-amaxi-400 p-5 text-ink-950 transition-colors hover:bg-amaxi-500">
              <CalendarCheck size={26} />
              <span>
                <span className="block text-base font-bold leading-tight sm:text-lg">Предварительная запись</span>
                <span className="mt-1.5 inline-flex items-center gap-1.5 text-sm font-semibold">Заполнить форму <ArrowRight size={16} className="transition group-hover:translate-x-1" /></span>
              </span>
            </Link>
          </motion.li>
        </motion.ul>
      </div>
    </section>
  )
}

const field = 'field'

/** Подпись карточки услуги: при выборе плавно сменяется на «Выбрано для записи». */
function PickLabel({ on }: { on: boolean }) {
  return (
    <span className="mt-3 inline-flex h-5 items-center overflow-hidden text-sm font-semibold">
      <AnimatePresence mode="wait" initial={false}>
        <motion.span key={on ? 'on' : 'off'} className="inline-flex items-center gap-1.5"
          initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.16 }}>
          {on ? <><CheckCircle2 size={16} /> Выбрано для записи</> : <>Записаться <ArrowRight size={16} className="transition group-hover:translate-x-1" /></>}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}
const OTHER = 'Другое / нужна консультация'
const VIN_RE = /^[A-HJ-NPR-Z0-9]{17}$/

function FieldError({ msg }: { msg?: string }) {
  return msg ? <p role="alert" className="mt-1 text-sm text-red-600">{msg}</p> : null
}

function BookingForm({ service, onService }: { service: string; onService: (v: string) => void }) {
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [sent, setSent] = useState<{ number: string; wish: string } | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const requestKey = useRef(newRequestKey())
  const formRef = useRef<HTMLFormElement>(null)

  const fillTest = () => {
    const f = formRef.current
    if (!f) return
    ;(f.elements.namedItem('name') as HTMLInputElement).value = TEST_CONTACT.name
    ;(f.elements.namedItem('phone') as HTMLInputElement).value = TEST_CONTACT.phone
    setErrors((e) => { const n = { ...e }; delete n.name; delete n.phone; return n })
  }

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const d = new FormData(e.currentTarget)
    const g = (k: string) => String(d.get(k) ?? '').trim()
    const errs: Record<string, string> = {}
    if (!g('service')) errs.service = 'Выберите услугу'
    if (!g('car')) errs.car = 'Укажите марку и модель автомобиля'
    const vin = g('vin').toUpperCase().replace(/\s/g, '')
    if (vin && !VIN_RE.test(vin)) errs.vin = 'VIN — 17 символов, без букв I, O, Q'
    if (!g('name')) errs.name = 'Укажите имя'
    if (g('phone').replace(/\D/g, '').length < 10) errs.phone = 'Введите номер телефона'
    if (d.get('consent') !== 'on') errs.consent = 'Нужно согласие на обработку персональных данных'
    setErrors(errs)
    if (Object.keys(errs).length) return
    // Сохраняется только в этом браузере. Телефон — нет, имя — первой буквой, VIN — без серийной части.
    const res = requestsStore.submit({
      kind: 'service', requestKey: requestKey.current, service: g('service'), car: g('car'), vin: vin || undefined,
      preferredDate: g('date') || undefined, preferredTime: g('time') || undefined, clientName: g('name'), comment: g('comment'),
    })
    if (!res.ok) { setSaveError(res.error); return }
    setSaveError(null)
    setSent({ number: res.request.number, wish: fmtWish(g('date'), g('time')) })
  }

  const again = () => { requestKey.current = newRequestKey(); setSent(null) }

  if (sent)
    return (
      <div className="py-10 text-center">
        <CheckCircle2 size={48} className="mx-auto mb-4" />
        <p className="text-xl font-bold" data-testid="booking-sent">Демо-запись {sent.number} сохранена</p>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-600">
          Желаемое время: {sent.wish}. Это пожелание, а не подтверждённая запись: в рабочей версии время согласует автосервис.
          Сейчас заявка хранится только в этом браузере и никуда не отправлена.
        </p>
        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <button onClick={again} className="btn btn-dark">Заполнить заново</button>
          <Link href="/account" className="btn btn-outline">Мои заявки</Link>
        </div>
      </div>
    )

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <label htmlFor="b-service" className="mb-1.5 block text-sm font-semibold">Услуга</label>
        <select id="b-service" name="service" value={service} onChange={(e) => onService(e.target.value)} className={field} aria-invalid={!!errors.service}>
          <option value="" disabled>Выберите услугу</option>
          {SERVICES.map((s) => <option key={s.id} value={s.title}>{s.title}</option>)}
          <option value={OTHER}>{OTHER}</option>
        </select>
        <FieldError msg={errors.service} />
      </div>
      <div>
        <label htmlFor="b-date" className="mb-1.5 block text-sm font-semibold">Желаемая дата</label>
        <input id="b-date" name="date" type="date" className={field} />
      </div>
      <div>
        <label htmlFor="b-time" className="mb-1.5 block text-sm font-semibold">Желаемое время</label>
        <input id="b-time" name="time" type="time" className={field} />
      </div>
      <p className="-mt-1 flex gap-2 text-xs text-ink-600 sm:col-span-2">
        <Info size={14} className="mt-0.5 shrink-0" /> Свободное время не проверяется: это только пожелание, окончательное время согласуется отдельно.
      </p>
      <div>
        <label htmlFor="b-car" className="mb-1.5 block text-sm font-semibold">Автомобиль</label>
        <input id="b-car" name="car" placeholder="Марка, модель, год" autoComplete="off" maxLength={80} className={field} aria-invalid={!!errors.car} />
        <FieldError msg={errors.car} />
      </div>
      <div>
        <label htmlFor="b-vin" className="mb-1.5 block text-sm font-semibold">VIN <span className="font-normal text-ink-600">(по желанию)</span></label>
        <input id="b-vin" name="vin" placeholder="17 символов" autoComplete="off" spellCheck={false} className={`${field} font-mono`} aria-invalid={!!errors.vin} />
        <FieldError msg={errors.vin} />
      </div>
      <div>
        <label htmlFor="b-name" className="mb-1.5 block text-sm font-semibold">Имя</label>
        <input id="b-name" name="name" autoComplete="name" className={field} aria-invalid={!!errors.name} />
        <FieldError msg={errors.name} />
      </div>
      <div>
        <label htmlFor="b-phone" className="mb-1.5 block text-sm font-semibold">Телефон</label>
        <input id="b-phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="+7" className={field} aria-invalid={!!errors.phone} />
        <FieldError msg={errors.phone} />
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="b-comment" className="mb-1.5 block text-sm font-semibold">Что случилось</label>
        <textarea id="b-comment" name="comment" rows={3} maxLength={500} className="field h-auto py-3" />
      </div>
      <div className="sm:col-span-2">
        <label className="flex cursor-pointer items-start gap-3 text-sm">
          <input type="checkbox" name="consent" className="mt-0.5 size-5 shrink-0 accent-ink-950" />
          <span>Согласен на обработку персональных данных.</span>
        </label>
        <FieldError msg={errors.consent} />
      </div>
      <p className="flex flex-wrap gap-x-2 text-xs text-ink-600 sm:col-span-2">
        <span>Не вводите настоящие данные: телефон не сохраняется, имя — только первой буквой.</span>
        <button type="button" onClick={fillTest} className="font-bold text-ink-950 underline underline-offset-4">Подставить тестовые</button>
      </p>
      {saveError && <p role="alert" className="text-sm text-red-600 sm:col-span-2">{saveError}</p>}
      <button type="submit" className="btn btn-primary h-13 text-base sm:col-span-2">
        <CalendarCheck size={20} /> Записаться в автосервис
      </button>
    </form>
  )
}

/** Отдельная страница /service */
export function ServicePage() {
  const [service, setService] = useState('')
  const [tagZone, setTagZone] = useState<ZoneId | null>(null)
  const [zone, setZone] = useState<ZoneId | null>(null) // выбранная зона на автомобиле первого экрана
  /** Стрелки влево/вправо (и вверх/вниз) переводят фокус между услугами, Home/End — к первой и последней. */
  const tagKeys = (e: KeyboardEvent<HTMLUListElement>) => {
    const btns = [...e.currentTarget.querySelectorAll('button')]
    const i = btns.indexOf(document.activeElement as HTMLButtonElement)
    if (i < 0) return
    const next = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? (i + 1) % btns.length
      : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? (i - 1 + btns.length) % btns.length
      : e.key === 'Home' ? 0 : e.key === 'End' ? btns.length - 1 : -1
    if (next < 0) return
    e.preventDefault()
    btns[next].focus()
  }
  const pick = (title: string) => {
    setService(title)
    document.getElementById('booking')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <>
      <section className="bg-ink-950 text-white">
        <div className="container-x grid gap-8 pb-14 pt-10 sm:pt-14 lg:grid-cols-[0.82fr_1.18fr] lg:items-center lg:gap-8 lg:pb-16">
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: 'easeOut' }}>
            <h1 className="text-display font-bold">Автосервис AMAXI</h1>
            <p className="mt-4 max-w-[28.4em] text-base leading-relaxed text-ink-400 sm:text-lg">
              Ремонт и обслуживание автомобилей. Выберите услугу и оставьте предварительную заявку — время согласуем отдельно.
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <button onClick={() => pick(service)} className="btn btn-primary h-13 px-6 text-base">
                <CalendarCheck size={19} /> Записаться в автосервис
              </button>
              <a href={CONTACTS.servicePhoneHref} className="btn btn-ghost-dark num h-13 px-6 text-base" aria-label={`Записаться по телефону автосервиса ${CONTACTS.servicePhoneDisplay}`}>
                <Phone size={18} /> {CONTACTS.servicePhoneDisplay}
              </a>
            </div>
            <p className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-400">
              <span className="inline-flex items-center gap-1.5"><MapPin size={15} /> {CONTACTS.address}</span>
              <span className="inline-flex items-center gap-1.5"><Clock size={15} /> {CONTACTS.hours}</span>
            </p>
            <ul className="mt-8 flex flex-wrap gap-2" aria-label="Направления: стрелки — переход между услугами, Esc — общий вид" onKeyDown={tagKeys}>
              {SERVICES.map((s) => {
                const id = zoneByService(s.title)?.id ?? null
                const on = !!id && zone === id
                return (
                  <li key={s.id}><button type="button" aria-pressed={on} data-testid={`tag-${s.id}`}
                    onClick={() => (id ? setZone(on ? null : id) : pick(s.title))}
                    onPointerEnter={(e) => { if (e.pointerType === 'mouse') setTagZone(id) }} onPointerLeave={() => setTagZone(null)}
                    onFocus={() => setTagZone(id)} onBlur={() => setTagZone(null)}
                    className={`rounded-full border px-3 py-1.5 text-[13px] transition ${on ? 'border-amaxi-400 bg-amaxi-400/10 text-white' : 'border-ink-800 text-ink-400 hover:border-ink-400 hover:text-white'}`}>{s.title}</button></li>
                )
              })}
            </ul>
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: 'easeOut', delay: 0.1 }}>
            <ServiceHero3D selected={zone} onSelect={setZone} externalZone={tagZone} onBook={pick} />
          </motion.div>
        </div>
      </section>

      <section id="services" className="py-14 sm:py-20">
        <div className="container-x">
          <SectionHead title="Направления" text="Выберите услугу — она подставится в форму записи. Стоимость и сроки работ сервис называет после осмотра." />
          <motion.ul className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4" initial="hidden" whileInView="show" viewport={revealViewport} variants={revealList}>
            {SERVICES.map((s) => {
              const on = service === s.title
              return (
                <motion.li key={s.id} variants={revealItem}>
                  <button onClick={() => pick(s.title)} aria-pressed={on}
                    className={`lift group flex h-full w-full overflow-hidden rounded-card border bg-paper-0 text-left sm:flex-col ${on ? 'border-ink-950' : 'border-paper-200 hover:border-ink-400'}`}>
                    <span className="art-tile w-32 shrink-0 sm:aspect-[16/9] sm:w-auto">
                      <PartArt name={s.art} className="absolute inset-0 m-auto h-[82%] w-[82%]" />
                    </span>
                    <span className="flex flex-1 flex-col p-4 sm:p-5">
                      <span className="text-base font-bold leading-tight sm:text-lg">{s.title}</span>
                      <span className="mt-1.5 flex-1 text-sm leading-relaxed text-ink-600">{s.text}</span>
                      <PickLabel on={on} />
                    </span>
                  </button>
                </motion.li>
              )
            })}
            <motion.li variants={revealItem}>
              <button onClick={() => pick(OTHER)} aria-pressed={service === OTHER}
                className={`lift group flex h-full min-h-36 w-full flex-col justify-between rounded-card p-5 text-left text-white ${service === OTHER ? 'bg-ink-800 ring-2 ring-amaxi-400' : 'bg-ink-950 hover:bg-ink-800'}`}>
                <Headset size={24} className="text-amaxi-400" />
                <span>
                  <span className="block text-base font-bold leading-tight sm:text-lg">Другая работа или консультация</span>
                  <span className="mt-1.5 block text-sm text-ink-400">Опишите задачу в форме — сервис подскажет, что нужно.</span>
                  <PickLabel on={service === OTHER} />
                </span>
              </button>
            </motion.li>
          </motion.ul>
        </div>
      </section>

      <section id="booking" className="border-t border-paper-200 bg-paper-0 py-14 sm:py-20">
        <div className="container-x grid gap-8 lg:grid-cols-[0.75fr_1.25fr] lg:gap-12">
          <div>
            <h2 className="text-[26px] font-bold leading-tight sm:text-[32px]">Предварительная запись</h2>
            <p className="mt-3 max-w-sm text-ink-600">Укажите услугу, желаемое время и данные автомобиля. Окончательное время согласуется отдельно.</p>
            <p className="mt-5 flex max-w-sm gap-3 rounded-field border border-amaxi-400/50 bg-amaxi-50 p-4 text-sm">
              <Info size={18} className="mt-0.5 shrink-0" />
              <span>Демонстрационная форма: запись сохранится только в этом браузере и никуда не отправится. Свободное время не проверяется.</span>
            </p>
          </div>
          <div className="rounded-panel border border-paper-200 bg-paper-50 p-5 sm:p-7">
            <BookingForm service={service} onService={setService} />
          </div>
        </div>
      </section>
    </>
  )
}
