import { ArrowRight, MessageCircle, Phone, Search, Headset, UserCheck, MapPin, Clock, Mail, AlertCircle, CheckCircle2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { motion } from 'motion/react'
import { revealItem, revealList, revealViewport } from '../lib/motion'
import { CATEGORIES, STEPS, CONTACTS } from '../data/content'
import { CATALOG_CATEGORIES } from '../data/products'
import { getProducts } from '../lib/store'
import { Link } from '../lib/route'
import { catalogUrl } from '../lib/catalog'
import { PartArt } from './Parts'
import { Logo, NAV } from './Header'

/** Заголовок секции: название слева, действие справа. */
export function SectionHead({ title, text, action }: { title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-xl">
        <h2 className="text-[26px] font-bold leading-tight sm:text-[32px]">{title}</h2>
        {text && <p className="mt-2 text-ink-600">{text}</p>}
      </div>
      {action}
    </div>
  )
}

export function Categories() {
  return (
    <section id="catalog" className="py-16 sm:py-20">
      <div className="container-x">
        <SectionHead title="Категории товаров" text="Расходники, детали ходовой и всё для комплектации автомобиля. Товары в каталоге тестовые."
          action={<Link href="/catalog" className="btn btn-outline h-11 self-start text-sm sm:self-auto">Весь каталог <ArrowRight size={16} /></Link>} />
        <motion.ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4" initial="hidden" whileInView="show" viewport={revealViewport} variants={revealList}>
          {CATEGORIES.map(({ title, art, slug }) => {
            const cat = CATALOG_CATEGORIES.find((c) => c.slug === slug)
            const count = getProducts().filter((p) => p.category === slug).length
            return (
              <motion.li key={slug} variants={revealItem}>
                <Link href={catalogUrl({ cat: slug })}
                  className="lift group flex h-full flex-col overflow-hidden rounded-card border border-paper-200 bg-paper-0 hover:border-ink-400">
                  <span className="art-tile aspect-[16/11]">
                    <PartArt name={art} className="absolute inset-0 m-auto h-[78%] w-[78%]" />
                  </span>
                  <span className="flex flex-1 flex-col p-3.5 sm:p-4">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="text-[15px] font-bold leading-tight sm:text-base">{title}</span>
                      <span className="num shrink-0 text-xs text-ink-400">{count}</span>
                    </span>
                    <span className="mt-1.5 hidden text-[13px] leading-relaxed text-ink-600 sm:block">{cat?.subs.map((s) => s.title).join(', ')}</span>
                  </span>
                </Link>
              </motion.li>
            )
          })}
        </motion.ul>
      </div>
    </section>
  )
}

export function HowToOrder({ onLead }: { onLead: () => void }) {
  return (
    <section id="how" className="border-y border-paper-200 bg-paper-0 py-16 sm:py-20">
      <div className="container-x">
        <SectionHead title="Как заказать запчасть" text="От поиска до получения. Условия оплаты и доставки согласуются с магазином."
          action={<button onClick={onLead} className="btn btn-dark h-11 self-start text-sm sm:self-auto"><Headset size={17} /> Спросить специалиста</button>} />
        <ol className="grid gap-x-6 gap-y-8 md:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <li key={s.n} className="relative border-t-2 border-paper-200 pt-5">
              <span className={`absolute -top-[2px] left-0 h-[2px] ${i === 0 ? 'w-full bg-amaxi-400' : 'w-10 bg-ink-950'}`} aria-hidden />
              <span className="num text-sm font-semibold text-ink-400">Шаг {i + 1}</span>
              <h3 className="mt-1.5 text-lg font-bold">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-600">{s.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

function Row({ icon: Icon, label, value, verified, href }: { icon: typeof Phone; label: string; value: string; verified: boolean; href?: string }) {
  const body = (
    <>
      <span className={`grid size-10 shrink-0 place-items-center rounded-field ${verified ? 'bg-paper-50 text-ink-950' : 'bg-paper-50 text-ink-400'}`}><Icon size={18} /></span>
      <span className="min-w-0">
        <span className="block text-[13px] text-ink-600">{label}</span>
        <span className={`num block font-semibold ${verified ? '' : 'text-ink-600'}`}>{value}</span>
        <span className={`mt-0.5 inline-flex items-center gap-1 text-xs ${verified ? 'text-emerald-700' : 'text-amber-700'}`}>
          {verified ? <><CheckCircle2 size={12} /> сверено с amaxi.ru</> : <><AlertCircle size={12} /> не подтверждено</>}
        </span>
      </span>
    </>
  )
  return href
    ? <a href={href} className="flex items-start gap-3.5 rounded-field p-3 transition hover:bg-paper-50">{body}</a>
    : <div className="flex items-start gap-3.5 p-3">{body}</div>
}

export function Contacts({ onLead }: { onLead: () => void }) {
  const flow = [
    { icon: Search, t: 'Вы', s: 'артикул, VIN или фото шильдика' },
    { icon: MessageCircle, t: 'Канал связи', s: 'сайт, телефон или WhatsApp' },
    { icon: UserCheck, t: 'Менеджер', s: 'подбор и проверка' },
    { icon: CheckCircle2, t: 'Ответ', s: 'варианты, цена, срок' },
  ]
  return (
    <section id="contacts" className="py-16 sm:py-20">
      <div className="container-x">
        <SectionHead title="Контакты и связь с магазином" />
        <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="grid rounded-card border border-paper-200 bg-paper-0 p-2 sm:grid-cols-2 sm:p-3">
            <Row icon={Phone} label="Телефон" value={CONTACTS.phoneDisplay} verified href={CONTACTS.phoneHref} />
            <Row icon={MessageCircle} label="WhatsApp" value="Написать в WhatsApp" verified href={CONTACTS.whatsappHref} />
            <Row icon={MapPin} label="Город" value={CONTACTS.city} verified />
            <Row icon={Clock} label="График" value={CONTACTS.schedule} verified />
            <Row icon={MapPin} label="Адрес" value={CONTACTS.address.value} verified={false} />
            <Row icon={Clock} label="Часы работы" value={CONTACTS.hours.value} verified={false} />
            <Row icon={Mail} label="E-mail" value={CONTACTS.email.value} verified={false} />
            <p className="mx-3 mt-2 border-t border-paper-200 pb-2 pt-4 text-xs leading-relaxed text-ink-600 sm:col-span-2">
              Страница «Контакты» на amaxi.ru закрыта автоматической проверкой браузера, поэтому адрес, часы и e-mail нужно сверить с владельцем перед запуском. Карта не добавлена намеренно.
            </p>
          </div>

          <div className="flex flex-col rounded-card bg-ink-950 p-6 text-white sm:p-7">
            <h3 className="text-lg font-bold">Как проходит обращение</h3>
            <ol className="mt-6 flex-1">
              {flow.map(({ icon: Icon, t, s }, i) => (
                <li key={t} className="relative flex gap-4 pb-5 last:pb-0">
                  {i < flow.length - 1 && <span className="absolute left-[17px] top-10 h-[calc(100%-2.25rem)] w-px bg-ink-800" aria-hidden />}
                  <span className={`grid size-9 shrink-0 place-items-center rounded-full ${i === 0 ? 'bg-amaxi-400 text-ink-950' : 'border border-ink-800 text-ink-400'}`}><Icon size={16} /></span>
                  <span><b className="block font-semibold">{t}</b><span className="text-sm text-ink-400">{s}</span></span>
                </li>
              ))}
            </ol>
            <button onClick={onLead} className="btn btn-primary mt-6 w-full">Оставить заявку (демо)</button>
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
