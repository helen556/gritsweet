// КОМЕРЦІЙНІ ПРОПОЗИЦІЇ VINOR: експортні ціни, документи для завантаження, типи B2B-запитів.
// Ціни фасованих олій тут НЕ дублюються — вони беруться з src/catalog.mjs (price / wholesale).
// Джерело: комерційні пропозиції ТОВ «ВІНОР» вих. № 07/12-1 та № 07/12-2 від 07.12.2026.

export const OFFER_DATE = { uk: '07.12.2026', en: '7 December 2026' };

// Експортні пропозиції. Щоб додати країну, товар чи валюту — додайте рядок сюди; сторінка /export/ збереться сама.
// Технічна олія НЕ входить до роздрібного каталогу, кошика та товарного фіда.
export const exportOffers = [
  {
    id: 'sunflower-technical-bulk',
    product: { uk: 'Олія соняшникова нерафінована технічна, наливом', en: 'Unrefined technical sunflower oil, in bulk' },
    shipment: { uk: 'Наливом', en: 'In bulk' },
    currency: 'USD',
    unit: { uk: 'за 1 метричну тонну', en: 'per metric ton' },
    unitShort: 'USD/MT',
    destinations: [
      { country: { uk: 'Румунія', en: 'Romania' }, price: 1300 },
      { country: { uk: 'Туреччина', en: 'Türkiye' }, price: 1360 },
    ],
  },
];

// Мови експортного розділу. Щоб додати румунську чи турецьку — додайте код сюди та переклади в src/ui.mjs і src/pages.mjs.
export const EXPORT_LANGS = ['uk', 'en'];

// PDF для публічного завантаження: ті самі комерційні пропозиції без зображення підпису та печатки.
export const offerDocs = {
  ukraine: { file: '/docs/VINOR_KP_olii_Ukraina_07-12-2026.pdf', ref: '07/12-1' },
  export: { file: '/docs/VINOR_KP_oliia_nalyvom_eksport_07-12-2026.pdf', ref: '07/12-2' },
};

// Типи запитів у B2B-формі (кнопки на сторінках підставляють потрібний тип).
export const requestKinds = [
  { id: 'offer', name: { uk: 'Комерційна пропозиція', en: 'Commercial offer' } },
  { id: 'wholesale', name: { uk: 'Оптова закупівля', en: 'Wholesale purchase' } },
  { id: 'partner', name: { uk: 'Партнерство / дистрибуція', en: 'Partnership / distribution' } },
  { id: 'private-label', name: { uk: 'Виробництво під власним брендом (Private Label)', en: 'Private label production' } },
  { id: 'export', name: { uk: 'Експортна поставка', en: 'Export supply' } },
];
