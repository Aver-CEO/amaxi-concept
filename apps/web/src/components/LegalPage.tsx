import type { ReactNode } from 'react'
import { CONTACTS } from '../data/content'
import { Link } from '../lib/route'
import { Breadcrumbs } from './Shop'

type Doc = { title: string; updated: string; intro: string; sections: { h: string; body: ReactNode }[] }

const STORAGE_NOTE = (
  <p>
    В этой демонстрационной версии данные никуда не передаются. Заявка сохраняется только в памяти вашего браузера
    (localStorage): телефон и адрес не сохраняются вовсе, имя хранится первой буквой, телефоны и e-mail в комментарии скрываются.
    Удалить сохранённые заявки можно, очистив данные сайта в настройках браузера.
  </p>
)

const DOCS: Record<'privacy' | 'consent', Doc> = {
  privacy: {
    title: 'Политика конфиденциальности',
    updated: '06.12.2026',
    intro: 'Документ описывает, какие персональные данные собирают формы сайта, зачем они нужны и как с ними обращаются.',
    sections: [
      {
        h: '1. Кто обрабатывает данные',
        body: (
          <p>
            Магазин автозапчастей и автосервис AMAXI, {CONTACTS.address}. Связаться по вопросам обработки данных можно
            по телефону <a href={CONTACTS.phoneHref} className="num font-semibold underline underline-offset-4">{CONTACTS.phoneDisplay}</a>.
            Реквизиты оператора будут указаны после согласования с владельцем.
          </p>
        ),
      },
      {
        h: '2. Какие данные собираются',
        body: (
          <p>
            Имя, номер телефона, адрес доставки (если выбрана доставка), сведения об автомобиле (марка, модель, VIN)
            и текст комментария. Сайт не просит паспортные данные, данные банковских карт и e-mail.
          </p>
        ),
      },
      {
        h: '3. Зачем',
        body: (
          <p>
            Чтобы ответить на заявку: подобрать запчасть, уточнить наличие и цену, согласовать доставку или время записи
            в автосервис. Данные не используются для рассылок и не передаются третьим лицам, кроме случаев, предусмотренных законом.
          </p>
        ),
      },
      { h: '4. Где и сколько хранятся', body: STORAGE_NOTE },
      {
        h: '5. Ваши права',
        body: (
          <p>
            Вы можете узнать, какие данные о вас хранятся, потребовать их исправить или удалить и отозвать согласие
            на обработку, обратившись по телефону магазина. Основание обработки: Федеральный закон № 152-ФЗ «О персональных данных».
          </p>
        ),
      },
    ],
  },
  consent: {
    title: 'Согласие на обработку персональных данных',
    updated: '06.12.2026',
    intro: 'Отмечая галочку в форме заявки, вы даёте согласие на условиях ниже.',
    sections: [
      {
        h: '1. Кому',
        body: <p>Магазину автозапчастей и автосервису AMAXI, {CONTACTS.address}.</p>,
      },
      {
        h: '2. На какие данные',
        body: <p>Имя, номер телефона, адрес доставки, сведения об автомобиле и комментарий, указанные в форме.</p>,
      },
      {
        h: '3. Для чего',
        body: <p>Для ответа на заявку, подбора запчастей, оформления заказа и записи в автосервис.</p>,
      },
      {
        h: '4. Какие действия',
        body: <p>Сбор, запись, хранение, уточнение, использование и удаление. Автоматизированная и неавтоматизированная обработка.</p>,
      },
      {
        h: '5. Срок и отзыв',
        body: (
          <p>
            Согласие действует до достижения цели обработки или до его отзыва. Отозвать согласие можно в любой момент,
            позвонив по телефону <a href={CONTACTS.phoneHref} className="num font-semibold underline underline-offset-4">{CONTACTS.phoneDisplay}</a>.
          </p>
        ),
      },
      { h: '6. Демонстрационная версия', body: STORAGE_NOTE },
    ],
  },
}

export default function LegalPage({ doc }: { doc: 'privacy' | 'consent' }) {
  const d = DOCS[doc]
  const other = doc === 'privacy' ? { href: '/consent', label: DOCS.consent.title } : { href: '/privacy', label: DOCS.privacy.title }
  return (
    <div className="pb-20">
      <div className="border-b border-paper-200 bg-paper-0">
        <div className="container-x py-5 sm:py-7">
          <Breadcrumbs items={[{ label: 'Главная', href: '/' }, { label: d.title }]} />
          <h1 className="mt-3 max-w-3xl text-2xl font-bold tracking-tight sm:text-3xl">{d.title}</h1>
          <p className="mt-2 text-sm text-ink-600">Редакция от <span className="num">{d.updated}</span></p>
        </div>
      </div>
      <article className="container-x mt-8 max-w-3xl space-y-7 text-[15px] leading-relaxed text-ink-800">
        <p className="text-ink-600">{d.intro}</p>
        {d.sections.map((s) => (
          <section key={s.h}>
            <h2 className="mb-2 text-lg font-bold text-ink-950">{s.h}</h2>
            {s.body}
          </section>
        ))}
        <p className="border-t border-paper-200 pt-6 text-sm">
          См. также: <Link href={other.href} className="font-semibold underline underline-offset-4 hover:text-ink-600">{other.label}</Link>
        </p>
      </article>
    </div>
  )
}
