import { useState, type FormEvent } from 'react'
import { motion } from 'motion/react'
import { ArrowRight, CalendarCheck, CheckCircle2, Info, Phone, Wrench } from 'lucide-react'
import { CONTACTS, SERVICES } from '../data/content'
import { PartArt } from './Parts'
import { Link, navigate } from '../lib/route'

const container = { show: { transition: { staggerChildren: 0.06 } } }
const item = { hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0 } }

/** Блок на главной: «Автосервис AMAXI» */
export function ServiceTeaser() {
  return (
    <section id="service-teaser" className="relative overflow-hidden bg-ink-950 py-16 text-white sm:py-20">
      <div className="hero-grid pointer-events-none absolute inset-0 opacity-60" aria-hidden />
      <div className="pointer-events-none absolute -right-32 top-10 size-[420px] rounded-full bg-amaxi-400/10 blur-3xl" aria-hidden />
      <div className="container-x relative">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-xl">
            <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Автосервис AMAXI</h2>
            <p className="mt-3 text-ink-400">Не только запчасти: обслуживаем и ремонтируем автомобили. Выберите направление и запишитесь заранее.</p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <button onClick={() => navigate('/service#booking')} className="inline-flex items-center justify-center gap-2 rounded-field bg-amaxi-400 px-7 py-4 font-extrabold text-ink-950 transition hover:-translate-y-0.5 hover:bg-amaxi-500">
              <CalendarCheck size={20} /> Записаться в автосервис
            </button>
            <Link href="/service" className="inline-flex items-center justify-center gap-2 rounded-field border border-white/15 px-6 py-4 font-bold transition hover:border-white">
              Все услуги <ArrowRight size={16} />
            </Link>
          </div>
        </div>

        <motion.ul
          className="mt-10 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4"
          initial="hidden" whileInView="show" viewport={{ once: true, margin: '-60px' }} variants={container}
        >
          {SERVICES.map((s) => (
            <motion.li key={s.id} variants={item}>
              <Link href="/service#services" className="group block h-full overflow-hidden rounded-card border border-white/10 bg-ink-900 transition duration-300 hover:-translate-y-1 hover:border-amaxi-400/60">
                <span className="relative block aspect-[4/3] bg-[radial-gradient(circle_at_50%_35%,#2c323c,#171a1f_72%)]">
                  <PartArt name={s.art} className="absolute inset-0 m-auto h-[86%] w-[86%] transition duration-500 group-hover:scale-110 group-hover:-rotate-2" />
                </span>
                <span className="block p-4">
                  <span className="block text-sm font-extrabold leading-tight sm:text-base">{s.title}</span>
                </span>
              </Link>
            </motion.li>
          ))}
          <motion.li variants={item}>
            <Link href="/service#booking" className="group flex h-full min-h-40 flex-col justify-between rounded-card bg-amaxi-400 p-5 text-ink-950 transition duration-300 hover:-translate-y-1 hover:bg-amaxi-500">
              <Wrench size={28} />
              <span>
                <span className="block text-lg font-extrabold leading-tight">Предварительная запись</span>
                <span className="mt-2 inline-flex items-center gap-1.5 text-sm font-bold">Заполнить форму <ArrowRight size={16} className="transition group-hover:translate-x-1" /></span>
              </span>
            </Link>
          </motion.li>
        </motion.ul>
      </div>
    </section>
  )
}

const field =
  'h-13 w-full rounded-field border border-paper-200 bg-paper-50 px-4 text-base outline-none transition focus:border-ink-950 focus:bg-white focus:ring-4 focus:ring-amaxi-400/30'
const VIN_RE = /^[A-HJ-NPR-Z0-9]{17}$/

function FieldError({ msg }: { msg?: string }) {
  return msg ? <p role="alert" className="mt-1 text-sm text-red-600">{msg}</p> : null
}

function BookingForm({ service, onService }: { service: string; onService: (v: string) => void }) {
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [sent, setSent] = useState(false)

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
    if (!Object.keys(errs).length) setSent(true) // данные никуда не отправляются
  }

  if (sent)
    return (
      <div className="py-10 text-center">
        <CheckCircle2 size={48} className="mx-auto mb-4" />
        <p className="text-xl font-extrabold">Так выглядела бы успешная запись</p>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-600">
          В рабочей версии заявка уйдёт сотрудникам автосервиса, а время подтвердят отдельно. Сейчас ничего не отправлено и не сохранено.
        </p>
        <button onClick={() => setSent(false)} className="mt-6 rounded-field bg-ink-950 px-6 py-3 font-bold text-white transition hover:bg-ink-800">Заполнить заново</button>
      </div>
    )

  return (
    <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <label htmlFor="b-service" className="mb-1.5 block text-sm font-semibold">Услуга</label>
        <select id="b-service" name="service" value={service} onChange={(e) => onService(e.target.value)} className={field} aria-invalid={!!errors.service}>
          <option value="" disabled>Выберите услугу</option>
          {SERVICES.map((s) => <option key={s.id} value={s.title}>{s.title}</option>)}
          <option value="Другое / нужна консультация">Другое / нужна консультация</option>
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
        <input id="b-car" name="car" placeholder="Марка, модель, год" autoComplete="off" className={field} aria-invalid={!!errors.car} />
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
        <textarea id="b-comment" name="comment" rows={3} className="w-full rounded-field border border-paper-200 bg-paper-50 px-4 py-3 text-base outline-none transition focus:border-ink-950 focus:bg-white focus:ring-4 focus:ring-amaxi-400/30" />
      </div>
      <div className="sm:col-span-2">
        <label className="flex cursor-pointer items-start gap-3 text-sm">
          <input type="checkbox" name="consent" className="mt-0.5 size-5 shrink-0 accent-ink-950" />
          <span>Согласен на обработку персональных данных. <span className="text-ink-600">В демо данные не обрабатываются.</span></span>
        </label>
        <FieldError msg={errors.consent} />
      </div>
      <button type="submit" className="inline-flex h-14 items-center justify-center gap-2 rounded-field bg-amaxi-400 px-8 font-extrabold text-ink-950 transition hover:bg-amaxi-500 active:scale-[0.98] sm:col-span-2">
        <CalendarCheck size={20} /> Записаться в автосервис
      </button>
    </form>
  )
}

/** Отдельная страница /service */
export function ServicePage() {
  const [service, setService] = useState('')
  const pick = (title: string) => {
    setService(title)
    document.getElementById('booking')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <>
      <section className="relative overflow-hidden bg-ink-950 text-white">
        <div className="hero-grid pointer-events-none absolute inset-0" aria-hidden />
        <div className="pointer-events-none absolute -left-32 top-0 size-[420px] rounded-full bg-amaxi-400/10 blur-3xl" aria-hidden />
        <div className="container-x relative grid gap-10 pb-24 pt-12 sm:pt-16 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:pb-28">
          <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
            <h1 className="max-w-xl text-[clamp(1.85rem,3.6vw,2.9rem)] font-extrabold leading-[1.12] tracking-tight">Автосервис AMAXI</h1>
            <p className="mt-4 max-w-lg text-base leading-relaxed text-ink-400 sm:text-lg">
              Ремонт и обслуживание автомобилей. Выберите услугу и оставьте предварительную заявку.
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <button onClick={() => pick(service)} className="inline-flex items-center justify-center gap-2 rounded-field bg-amaxi-400 px-7 py-4 font-extrabold text-ink-950 transition hover:-translate-y-0.5 hover:bg-amaxi-500">
                <CalendarCheck size={20} /> Записаться в автосервис
              </button>
              <a href={CONTACTS.phoneHref} className="inline-flex items-center justify-center gap-2 rounded-field border border-white/15 px-6 py-4 font-bold transition hover:border-white">
                <Phone size={18} className="text-amaxi-400" /> {CONTACTS.phoneDisplay}
              </a>
            </div>
          </motion.div>
          <motion.div className="hidden lg:block" initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.7 }} aria-hidden>
            <div className="relative mx-auto grid w-full max-w-[440px] grid-cols-2 gap-4">
              {(['svcWrench', 'svcTuning', 'svcAc', 'svcBody'] as const).map((k, i) => (
                <div key={k} className={`rounded-2xl border border-white/10 bg-ink-900/80 p-3 backdrop-blur ${i % 2 ? 'translate-y-6' : ''}`}>
                  <PartArt name={k} className="w-full" />
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      </section>

      <section id="services" className="relative z-10 -mt-12 pb-16 sm:pb-20">
        <div className="container-x">
          <div className="rounded-panel border border-paper-200 bg-paper-0 p-5 shadow-[0_30px_60px_-30px_rgba(13,15,18,0.35)] sm:p-8">
            <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Направления</h2>
            <p className="mt-2 max-w-xl text-ink-600">Выберите услугу, и она подставится в форму записи. Стоимость и сроки работ называет сервис после осмотра.</p>
            <motion.ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" initial="hidden" whileInView="show" viewport={{ once: true, margin: '-60px' }} variants={container}>
              {SERVICES.map((s) => (
                <motion.li key={s.id} variants={item}>
                  <button onClick={() => pick(s.title)} className="group flex h-full w-full flex-col overflow-hidden rounded-card border border-paper-200 bg-paper-0 text-left transition duration-300 hover:-translate-y-1 hover:border-ink-950/20 hover:shadow-2xl">
                    <span className="relative block aspect-[16/10] bg-[radial-gradient(circle_at_50%_35%,#2c323c,#14171c_72%)]">
                      <PartArt name={s.art} className="absolute inset-0 m-auto h-[88%] w-[88%] transition duration-500 group-hover:scale-110 group-hover:-rotate-2" />
                    </span>
                    <span className="flex flex-1 flex-col p-5">
                      <span className="text-lg font-extrabold leading-tight">{s.title}</span>
                      <span className="mt-1.5 flex-1 text-sm leading-relaxed text-ink-600">{s.text}</span>
                      <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold">Записаться <ArrowRight size={16} className="transition group-hover:translate-x-1" /></span>
                    </span>
                  </button>
                </motion.li>
              ))}
            </motion.ul>
          </div>
        </div>
      </section>

      <section id="booking" className="border-t border-paper-200 bg-paper-0 py-16 sm:py-20">
        <div className="container-x grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Предварительная запись</h2>
            <p className="mt-3 max-w-sm text-ink-600">Укажите услугу, желаемое время и данные автомобиля. Форма работает в демонстрационном режиме.</p>
            <p className="mt-5 flex max-w-sm gap-3 rounded-field bg-amaxi-400/15 p-4 text-sm">
              <Info size={18} className="mt-0.5 shrink-0" />
              <span>Данные никуда не отправляются и не сохраняются. Свободное время записи не проверяется.</span>
            </p>
          </div>
          <div className="rounded-panel border border-paper-200 bg-paper-50/60 p-5 sm:p-8">
            <BookingForm service={service} onService={setService} />
          </div>
        </div>
      </section>
    </>
  )
}
