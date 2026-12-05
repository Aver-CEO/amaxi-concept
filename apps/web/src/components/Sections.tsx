import { IconClock, IconPhone, IconPin, IconWhatsApp, type IconProps } from './icons'
import type { ComponentType, ReactNode } from 'react'
import { motion } from 'motion/react'
import { revealItem, revealList, revealViewport } from '../lib/motion'
import { CATEGORIES, STEPS, CONTACTS } from '../data/content'
import { CATALOG_CATEGORIES } from '../data/products'
import { getProducts } from '../lib/store'
import { Link } from '../lib/route'
import { catalogUrl } from '../lib/catalog'
import { isApiCatalog } from '../catalog/mode'
import { countsFromTree, useCategoryTree } from '../catalog/server'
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
  // серверный каталог: количество товаров из дерева категорий API (пока не загружено - без числа)
  const tree = useCategoryTree()
  const counts = isApiCatalog ? countsFromTree(tree?.data) : null
  const countOf = (slug: string) => (isApiCatalog ? counts?.[slug] ?? '' : getProducts().filter((p) => p.category === slug).length)
  return (
    <section id="catalog" className="py-16 sm:py-20">
      <div className="container-x">
        <SectionHead title="Категории товаров" text="Расходники, детали ходовой и всё для комплектации автомобиля."
          action={<Link href="/catalog" className="btn btn-outline h-11 self-start text-sm sm:self-auto">Весь каталог</Link>} />
        <motion.ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4" initial="hidden" whileInView="show" viewport={revealViewport} variants={revealList}>
          {CATEGORIES.map(({ title, art, slug }) => {
            const cat = CATALOG_CATEGORIES.find((c) => c.slug === slug)
            const count = countOf(slug)
            return (
              <motion.li key={slug} variants={revealItem}>
                <Link href={catalogUrl({ cat: slug })}
                  className="flex h-full flex-col overflow-hidden rounded-card border border-paper-200 bg-paper-0 transition-colors duration-150 hover:border-ink-950">
                  <span className="art-tile aspect-[16/11]">
                    <PartArt name={art} className="absolute inset-0 m-auto h-[78%] w-[78%]" />
                  </span>
                  <span className="flex flex-1 flex-col p-3.5 sm:p-4">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="text-[15px] font-bold leading-tight sm:text-base">{title}</span>
                      <span className="num shrink-0 text-xs text-ink-500">{count}</span>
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
          action={<button onClick={onLead} className="btn btn-dark h-11 self-start text-sm sm:self-auto">Спросить специалиста</button>} />
        <ol className="grid gap-x-6 gap-y-8 md:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <li key={s.n} className="relative border-t-2 border-paper-200 pt-5">
              <span className={`absolute -top-[2px] left-0 h-[2px] ${i === 0 ? 'w-full bg-amaxi-400' : 'w-10 bg-ink-950'}`} aria-hidden />
              <span className="num text-sm font-semibold text-ink-500">Шаг {i + 1}</span>
              <h3 className="mt-1.5 text-lg font-bold">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-600">{s.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

const MAP_HREF = 'https://yandex.ru/maps/?text=' + encodeURIComponent('Крымск, улица Луначарского, 255')

function Row({ icon: Icon, label, value, note, href, external, mono }: { icon?: ComponentType<IconProps>; label: string; value: string; note?: string; href?: string; external?: boolean; mono?: boolean }) {
  const body = (
    <>
      <span className="flex items-center gap-1.5 text-[13px] text-ink-600">{Icon && <Icon size={15} />}{label}</span>
      <span className={`mt-0.5 block font-semibold ${mono ? 'num' : ''}`}>{value}</span>
      {note && <span className="mt-0.5 block text-[13px] text-ink-600">{note}</span>}
    </>
  )
  return href
    ? <a href={href} {...(external ? { target: '_blank', rel: 'noreferrer noopener' } : {})} className="block rounded-field p-3 transition-colors duration-150 hover:bg-paper-50">{body}</a>
    : <div className="p-3">{body}</div>
}

export function Contacts({ onLead }: { onLead: () => void }) {
  const flow = [
    { t: 'Вы', s: 'артикул, VIN или фото шильдика' },
    { t: 'Канал связи', s: 'сайт, телефон или WhatsApp' },
    { t: 'Менеджер', s: 'подбор и проверка' },
    { t: 'Ответ', s: 'варианты, цена, срок' },
  ]
  return (
    <section id="contacts" className="py-16 sm:py-20">
      <div className="container-x">
        <SectionHead title="Контакты" text="Магазин автозапчастей и автосервис AMAXI в Крымске." />
        <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr] lg:items-start">
          <div className="grid content-start gap-1 rounded-card border border-paper-200 bg-paper-0 p-2 sm:grid-cols-2 sm:p-3">
            <Row icon={IconPhone} label="Магазин запчастей" value={CONTACTS.phoneDisplay} href={CONTACTS.phoneHref} mono />
            <Row icon={IconWhatsApp} label="WhatsApp" value="Написать в WhatsApp" href={CONTACTS.whatsappHref} external />
            <Row icon={IconPin} label="Адрес" value={CONTACTS.address} note="Открыть на карте" href={MAP_HREF} external />
            <Row icon={IconClock} label="Режим работы" value={CONTACTS.hours} />
            <Row icon={IconPhone} label="Запись в автосервис" value={CONTACTS.servicePhoneDisplay} href={CONTACTS.servicePhoneHref} mono />
            <Row label="Сайт магазина" value={CONTACTS.siteLabel} href={CONTACTS.site} external />
          </div>

          <div className="flex flex-col rounded-card bg-ink-950 p-6 text-white sm:p-7">
            <h3 className="text-lg font-bold">Как проходит обращение</h3>
            <ol className="mt-6 flex-1">
              {flow.map(({ t, s }, i) => (
                <li key={t} className="relative flex gap-4 pb-5 last:pb-0">
                  {i < flow.length - 1 && <span className="absolute left-[17px] top-10 h-[calc(100%-2.25rem)] w-px bg-ink-800" aria-hidden />}
                  <span className={`grid size-9 shrink-0 place-items-center text-sm font-bold ${i === 0 ? 'bg-amaxi-400 text-ink-950' : 'border border-ink-800 text-ink-400'}`}>{i + 1}</span>
                  <span><b className="block font-semibold">{t}</b><span className="text-sm text-ink-400">{s}</span></span>
                </li>
              ))}
            </ol>
            <button onClick={onLead} className="btn btn-primary mt-6 w-full">Оставить заявку</button>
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
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1.2fr]">
          <div className="sm:col-span-2 lg:col-span-1">
            <Logo />
            <p className="mt-4 max-w-xs text-sm leading-relaxed">
              Автозапчасти и автосервис в Крымске.<br />{CONTACTS.address.replace('г. Крымск, ', '')}<br /><span className="whitespace-nowrap">{CONTACTS.hours}</span>
            </p>
          </div>
          <nav aria-label="Разделы" className="text-sm">
            <b className="mb-3 block font-semibold text-white">Разделы</b>
            <ul className="space-y-0 md:space-y-2">
              {NAV.map((n) => <li key={n.href}><Link href={n.href} className="inline-block py-[13px] md:py-0 transition-colors duration-150 hover:text-amaxi-400">{n.label}</Link></li>)}
              <li><Link href="/account" className="inline-block py-[13px] md:py-0 transition-colors duration-150 hover:text-amaxi-400">Мои заявки</Link></li>
            </ul>
          </nav>
          <div className="text-sm">
            <b className="mb-3 block font-semibold text-white">Связь</b>
            <ul className="space-y-0 md:space-y-2">
              <li>Магазин: <a href={CONTACTS.phoneHref} className="num inline-block whitespace-nowrap py-[13px] text-white md:py-0 transition-colors duration-150 hover:text-amaxi-400">{CONTACTS.phoneDisplay}</a></li>
              <li>Автосервис: <a href={CONTACTS.servicePhoneHref} className="num inline-block whitespace-nowrap py-[13px] text-white md:py-0 transition-colors duration-150 hover:text-amaxi-400">{CONTACTS.servicePhoneDisplay}</a></li>
              <li><a href={CONTACTS.whatsappHref} target="_blank" rel="noreferrer noopener" className="inline-block py-[13px] md:py-0 transition-colors duration-150 hover:text-amaxi-400">WhatsApp</a></li>
              <li><a href={CONTACTS.site} target="_blank" rel="noreferrer noopener" className="inline-block py-[13px] md:py-0 transition-colors duration-150 hover:text-amaxi-400">{CONTACTS.siteLabel}</a></li>
            </ul>
          </div>
        </div>
        <div className="mt-10 flex flex-col gap-2 border-t border-ink-800 pt-6 text-xs sm:flex-row sm:justify-between">
          <span>© AMAXI, Крымск</span>
          <span>Демонстрационная версия сайта: цены, наличие и заявки не настоящие.</span>
        </div>
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-0 text-xs md:gap-y-2">
          <Link href="/privacy" className="py-[14px] md:py-0 transition-colors duration-150 hover:text-amaxi-400">Политика конфиденциальности</Link>
          <Link href="/consent" className="py-[14px] md:py-0 transition-colors duration-150 hover:text-amaxi-400">Согласие на обработку данных</Link>
        </div>
        {/* атрибуция по лицензии CC BY 4.0 для 3D-модели автомобиля (видео на главной, 3D на «Автосервисе») */}
        <details className="mt-3 text-xs" data-testid="credits">
          <summary className="cursor-pointer py-[14px] md:py-0 text-ink-400 transition-colors duration-150 hover:text-white">Источники материалов</summary>
          <p className="mt-2 max-w-3xl leading-relaxed text-ink-400">
            3D-модель автомобиля: «Car Concept», © 2024 Darmstadt Graphics Group GmbH, модель и текстуры: Eric Chadwick,{' '}
            <a href="https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept" target="_blank" rel="noreferrer noopener" className="underline hover:text-white">источник</a>,{' '}
            лицензия <a href="https://creativecommons.org/licenses/by/4.0/deed.ru" target="_blank" rel="noreferrer noopener" className="underline hover:text-white">CC BY 4.0</a>.
            Изменено: удалены логотипы и номерной знак, графитовая окраска, сжатие для сайта. Анимация и рендер: AMAXI.
          </p>
        </details>
      </div>
    </footer>
  )
}
