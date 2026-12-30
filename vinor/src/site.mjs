// Реквізити та налаштування сайту VINOR. Лише підтверджені дані.
export const site = {
  origin: 'https://vinortrade.com',
  brand: 'VINOR',
  company: { uk: 'ТОВ «ВІНОР»', en: 'VINOR LLC (TOV «VINOR»)' },
  companyFull: {
    uk: 'Товариство з обмеженою відповідальністю «ВІНОР»',
    en: 'Limited Liability Company «VINOR» (TOV «VINOR»)',
  },
  edrpou: '46365845',
  // Юридична адреса. Виробнича (фактична) адреса — та сама, за договором оренди.
  address: {
    uk: '65000, Україна, Одеська обл., м. Одеса, вул. Перлинна, буд. 21',
    en: '21 Perlynna Street, Odesa, Odesa Region, 65000, Ukraine',
  },
  iban: 'UA553005280000026008000059776',
  bank: { uk: 'АТ «ОТП Банк»', en: 'OTP Bank JSC' },
  phone: '+38 (095) 021-34-53',
  phoneHref: '+380950213453',
  phone2: '+38 (075) 406-97-21',
  phone2Href: '+380754069721',
  email: 'vinor.trade@gmail.com',
  // Instagram тимчасово прихований на час перевірки сайту платіжними сервісами (вимога: без посилань на інші сайти).
  // Щоб повернути — поставте showInstagram: true.
  showInstagram: false,
  // Portmone тимчасово прибрано з сайту (логотип і спосіб оплати). Щоб повернути — поставте showPortmone: true.
  showPortmone: false,
  instagram: 'https://www.instagram.com/vinor_oil',
  instagramName: '@vinor_oil',
  hours: null, // графік роботи не надано — блок не показується, доки не заповнено
  tu: 'ТУ У 10.4-46365845-001:2026',
  legalDate: { uk: '04.12.2026', en: '4 Dec 2026' },
  // Ідентифікатори аналітики. Порожні — скрипти не підключаються.
  analytics: { ga4: '', metaPixel: '', tiktokPixel: '', gsc: '' },
};
