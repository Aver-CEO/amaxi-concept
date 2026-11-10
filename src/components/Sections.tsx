import { ArrowRight, MessageCircle, Phone, Search, Headset, UserCheck, MapPin, Clock, Mail, AlertCircle, CheckCircle2 } from 'lucide-react'
import { CATEGORIES, STEPS, CONTACTS } from '../data/content'
import { motion } from 'motion/react'
import { Link, navigate } from '../lib/route'
import { catalogUrl } from '../lib/catalog'
import { PartArt } from './Parts'
import { Logo, NAV } from './Header'

export function Categories() {
  return (
    <section id="catalog" className="py-16 sm:py-20">
      <div className="container-x">
        <div className="mb-8 max-w-xl">
          <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Категории товаров</h2>
          <p className="mt-2 text-ink-600">Выберите группу запчастей. Все товары в каталоге тестовые.</p>
        </div>
        <motion.div
          className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4"
          initial="hidden" whileInView="show" viewport={{ once: true, margin: '-60px' }}
          variants={{ show: { transition: { staggerChildren: 0.06 } } }}
        >
          {CATEGORIES.map(({ title, hint, art, slug }) => (
            <motion.button key={title} onClick={() => navigate(catalogUrl({ cat: slug }))}
              variants={{ hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0 } }}
              whileHover={{ y: -6 }} transition={{ type: 'spring', stiffness: 300, damping: 24 }}
              className="group flex flex-col overflow-hidden rounded-card border border-paper-200 bg-paper-0 text-left shadow-sm transition-shadow duration-300 hover:border-ink-950/20 hover:shadow-2xl">
              <span className="relative block aspect-[4/3] overflow-hidden bg-[radial-gradient(circle_at_50%_35%,#2c323c,#14171c_72%)]">
                <span className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-amaxi-400/0 to-transparent transition duration-500 group-hover:from-amaxi-400/25" />
                <PartArt name={art} className="absolute inset-0 m-auto h-[88%] w-[88%] transition duration-500 ease-out group-hover:scale-110 group-hover:-rotate-2" />
              </span>
              <span className="flex flex-1 flex-col p-4 sm:p-5">
                <span className="text-base font-extrabold leading-tight sm:text-lg">{title}</span>
                <span className="mt-1.5 flex-1 text-xs leading-relaxed text-ink-600 sm:text-sm">{hint}</span>
                <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold">
                  Смотреть <ArrowRight size={16} className="transition group-hover:translate-x-1" />
                </span>
              </span>
            </motion.button>
          ))}
        </motion.div>
      </div>
    </section>
  )
}

export function HowToOrder({ onLead }: { onLead: () => void }) {
  return (
    <section id="how" className="border-y border-paper-200 bg-paper-0 py-16 sm:py-24">
      <div className="container-x">
        <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Как заказать запчасть</h2>
        <p className="mt-2 max-w-xl text-ink-600">Четыре шага — от поиска до получения. Условия оплаты и доставки согласуются с магазином.</p>
        <ol className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s) => (
            <li key={s.n} className="relative rounded-card bg-paper-50 p-6">
              <span className="font-mono text-4xl font-semibold text-amaxi-500">{s.n}</span>
              <h3 className="mt-3 text-lg font-extrabold">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-600">{s.text}</p>
            </li>
          ))}
        </ol>
        <button onClick={onLead} className="mt-8 inline-flex items-center gap-2 rounded-field bg-ink-950 px-6 py-3.5 font-bold text-white transition hover:bg-ink-800">
          <Headset size={18} /> Не уверены — спросить специалиста
        </button>
      </div>
    </section>
  )
}

function Row({ icon: Icon, label, value, verified, href }: { icon: typeof Phone; label: string; value: string; verified: boolean; href?: string }) {
  const body = (
    <>
      <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-ink-950 text-amaxi-400"><Icon size={18} /></span>
      <span className="min-w-0">
        <span className="block text-xs font-semibold uppercase tracking-wider text-ink-600">{label}</span>
        <span className={`block font-bold ${verified ? '' : 'text-ink-600'}`}>{value}</span>
        <span className={`mt-0.5 inline-flex items-center gap-1 text-xs ${verified ? 'text-emerald-700' : 'text-amber-700'}`}>
          {verified ? <><CheckCircle2 size={12} /> сверено с amaxi.ru</> : <><AlertCircle size={12} /> не подтверждено</>}
        </span>
      </span>
    </>
  )
  return href
    ? <a href={href} className="flex items-start gap-4 rounded-field p-3 transition hover:bg-paper-50">{body}</a>
    : <div className="flex items-start gap-4 p-3">{body}</div>
}

export function Contacts({ onLead }: { onLead: () => void }) {
  const flow = [
    { icon: Search, t: 'Вы', s: 'артикул, VIN или фото шильдика' },
    { icon: MessageCircle, t: 'Канал связи', s: 'сайт · телефон · WhatsApp' },
    { icon: UserCheck, t: 'Менеджер', s: 'подбор и проверка' },
    { icon: CheckCircle2, t: 'Ответ', s: 'варианты, цена, срок' },
  ]
  return (
    <section id="contacts" className="py-16 sm:py-24">
      <div className="container-x">
        <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Контакты и связь с магазином</h2>
        <div className="mt-10 grid gap-6 lg:grid-cols-2">
          <div className="rounded-card border border-paper-200 bg-paper-0 p-4 sm:p-6">
            <Row icon={Phone} label="Телефон" value={CONTACTS.phoneDisplay} verified href={CONTACTS.phoneHref} />
            <Row icon={MessageCircle} label="WhatsApp" value="Написать в WhatsApp" verified href={CONTACTS.whatsappHref} />
            <Row icon={MapPin} label="Город" value={CONTACTS.city} verified />
            <Row icon={Clock} label="График" value={CONTACTS.schedule} verified />
            <Row icon={MapPin} label="Адрес" value={CONTACTS.address.value} verified={false} />
            <Row icon={Clock} label="Часы работы" value={CONTACTS.hours.value} verified={false} />
            <Row icon={Mail} label="E-mail" value={CONTACTS.email.value} verified={false} />
            <p className="mt-3 border-t border-paper-200 px-3 pt-4 text-xs leading-relaxed text-ink-600">
              Страница «Контакты» на amaxi.ru закрыта автоматической проверкой браузера, поэтому адрес, часы и e-mail нужно сверить с владельцем перед запуском. Карта не добавлена намеренно.
            </p>
          </div>

          <div className="flex flex-col rounded-card bg-ink-950 p-6 text-white sm:p-8">
            <h3 className="text-xl font-extrabold">Схема связи</h3>
            <ol className="mt-6 flex-1 space-y-0">
              {flow.map(({ icon: Icon, t, s }, i) => (
                <li key={t} className="relative flex gap-4 pb-6 last:pb-0">
                  {i < flow.length - 1 && <span className="absolute left-5 top-11 h-[calc(100%-2.5rem)] w-px bg-ink-800" aria-hidden />}
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-amaxi-400 text-ink-950"><Icon size={18} /></span>
                  <span><b className="block">{t}</b><span className="text-sm text-ink-400">{s}</span></span>
                </li>
              ))}
            </ol>
            <button onClick={onLead} className="mt-6 w-full rounded-field bg-amaxi-400 py-3.5 font-extrabold text-ink-950 transition hover:bg-amaxi-500">
              Оставить заявку (демо)
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}

export function Footer() {
  return (
    <footer className="bg-ink-950 pb-8 pt-14 text-ink-400">
      <div className="container-x">
        <div className="grid gap-10 md:grid-cols-[1.5fr_1fr_1fr]">
          <div>
            <Logo />
            <p className="mt-4 max-w-sm text-sm leading-relaxed">
              Интернет-магазин автозапчастей, {CONTACTS.city}.
            </p>
          </div>
          <nav aria-label="Разделы" className="text-sm">
            <b className="mb-3 block text-white">Разделы</b>
            <ul className="space-y-2">{NAV.map((n) => <li key={n.href}><Link href={n.href} className="transition hover:text-amaxi-400">{n.label}</Link></li>)}</ul>
          </nav>
          <div className="text-sm">
            <b className="mb-3 block text-white">Связь</b>
            <ul className="space-y-2">
              <li><a href={CONTACTS.phoneHref} className="transition hover:text-amaxi-400">{CONTACTS.phoneDisplay}</a></li>
              <li><a href={CONTACTS.whatsappHref} className="transition hover:text-amaxi-400">WhatsApp</a></li>
              <li><a href={CONTACTS.site} className="transition hover:text-amaxi-400" rel="noreferrer">Действующий сайт amaxi.ru</a></li>
            </ul>
          </div>
        </div>
        <p className="mt-10 border-t border-ink-800 pt-6 text-xs leading-relaxed">
          Цены, остатки, заказы и оплата не обрабатываются, интеграция с ABCP не подключена.
        </p>
      </div>
    </footer>
  )
}
