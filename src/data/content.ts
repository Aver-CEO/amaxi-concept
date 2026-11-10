import type { PartKey } from '../components/Parts'

/** Контакты. verified=true — данные видны на главной странице amaxi.ru на момент подготовки демо. */
export const CONTACTS = {
  phoneDisplay: '+7 (988) 1-55555-2',
  phoneHref: 'tel:+79881555552',
  whatsappHref: 'https://wa.me/79881555552',
  city: 'г. Крымск',
  schedule: 'Без выходных',
  site: 'https://amaxi.ru',
  // Не подтверждено: страница «Контакты» недоступна автоматической проверке.
  address: { value: 'Точный адрес — требует подтверждения', verified: false },
  hours: { value: 'Часы работы — требует подтверждения', verified: false },
  email: { value: 'E-mail — требует подтверждения', verified: false },
}

export type Category = { title: string; hint: string; art: PartKey; slug: string }

export const CATEGORIES: Category[] = [
  { title: 'Масла и жидкости', hint: 'Моторные, трансмиссионные, тормозные, антифриз', art: 'oil', slug: 'oils' },
  { title: 'Аккумуляторы', hint: 'Стартовые АКБ и зарядные устройства', art: 'battery', slug: 'batteries' },
  { title: 'Фильтры', hint: 'Масляные, воздушные, салонные, топливные', art: 'filter', slug: 'filters' },
  { title: 'Тормозная система', hint: 'Колодки, диски, суппорты', art: 'brake', slug: 'brakes' },
  { title: 'Автохимия', hint: 'Присадки, очистители, омыватели', art: 'chem', slug: 'chemistry' },
  { title: 'Щётки и обзор', hint: 'Дворники, жидкости, оптика', art: 'wiper', slug: 'wipers' },
  { title: 'Ходовая и двигатель', hint: 'Подбор по VIN вместе со специалистом', art: 'suspension', slug: 'suspension' },
  { title: 'Аксессуары', hint: 'Знаки, аптечки, огнетушители, чехлы', art: 'acc', slug: 'accessories' },
]

export const STEPS = [
  { n: '01', title: 'Найдите запчасть', text: 'Введите артикул или VIN на сайте. Если не уверены — отправьте заявку.' },
  { n: '02', title: 'Уточните у специалиста', text: 'Менеджер сверит применимость по вашему автомобилю.' },
  { n: '03', title: 'Подтвердите заказ', text: 'Вы получаете варианты, цену и сроки — и выбираете подходящий.' },
  { n: '04', title: 'Получите деталь', text: 'Самовывоз или доставка — условия согласуются при подтверждении.' },
]

import type { ArtKey } from '../components/Parts'

export type Service = { id: string; title: string; text: string; art: ArtKey }

export const SERVICES: Service[] = [
  { id: 'locksmith', title: 'Слесарные работы', text: 'Ремонт ходовой части, тормозной системы и подвески.', art: 'svcWrench' },
  { id: 'maintenance', title: 'Техническое обслуживание', text: 'Плановое обслуживание, замена масла и фильтров.', art: 'svcMaint' },
  { id: 'glass', title: 'Стёкла и тонировка', text: 'Замена и ремонт стёкол, тонирование.', art: 'svcGlass' },
  { id: 'electric', title: 'Автоэлектрика', text: 'Диагностика и ремонт электрооборудования.', art: 'svcElectric' },
  { id: 'ac', title: 'Обслуживание кондиционера', text: 'Диагностика и обслуживание климатической системы.', art: 'svcAc' },
  { id: 'body', title: 'Кузовные работы', text: 'Ремонт и окраска кузовных элементов.', art: 'svcBody' },
  { id: 'tuning', title: 'Тюнинг', text: 'Доработка автомобиля и установка дополнительного оборудования.', art: 'svcTuning' },
]
