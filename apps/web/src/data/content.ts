import type { PartKey } from '../components/Parts'

/**
 * Контакты AMAXI (публичные данные, проверены 10.11.2026):
 * - телефон магазина, WhatsApp, «без выходных» - amaxi.ru (главная);
 * - адрес и часы - amaxi.ru/carservice и krymsk.spravker.ru/avtozapchasti/amaxi.htm;
 * - телефон записи в автосервис - amaxi.ru/carservice (отличается от телефона магазина, не смешивать).
 * E-mail публично не найден - не показываем. ПЕРЕД ПУБЛИКАЦИЕЙ подтвердить у владельца (см. docs/CONTACTS.md).
 */
export const CONTACTS = {
  phoneDisplay: '+7 (988) 155-55-52',
  phoneHref: 'tel:+79881555552',
  whatsappHref: 'https://wa.me/79881555552',
  servicePhoneDisplay: '+7 (928) 439-92-55',
  servicePhoneHref: 'tel:+79284399255',
  city: 'Крымск',
  address: 'г. Крымск, ул. Луначарского, 255',
  hours: 'Ежедневно, 09:00-19:00',
  site: 'https://amaxi.ru',
  siteLabel: 'amaxi.ru',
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
  { n: '01', title: 'Найдите запчасть', text: 'Введите артикул или VIN на сайте. Если не уверены, отправьте заявку.' },
  { n: '02', title: 'Уточните у специалиста', text: 'Менеджер сверит применимость по вашему автомобилю.' },
  { n: '03', title: 'Подтвердите заказ', text: 'Вы получаете варианты, цену и сроки и выбираете подходящий.' },
  { n: '04', title: 'Получите деталь', text: 'Самовывоз или доставка: условия согласуются при подтверждении.' },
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
