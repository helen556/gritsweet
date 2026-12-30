// ЄДИНЕ ДЖЕРЕЛО ДАНИХ КАТАЛОГУ VINOR.
// Звідси беруться сторінки каталогу, товарні картки, кошик і серверна перевірка цін (api/).
// Щоб змінити ціну, наявність, фото чи додати об'єм — правте лише цей файл.
//
// price: роздрібна ціна в гривнях (UAH) за одиницю тари або null — «ціна уточнюється», товар не продається.
// wholesale: оптова ціна за одиницю тари (діє, коли в кошику сумарно від WHOLESALE_MIN_ML) або null — опту немає.
// Джерело цін: комерційна пропозиція ТОВ «ВІНОР» вих. № 07/12-1 від 07.12.2026 (з ПДВ 20 %, без доставки).
// available: false — «немає в наявності», купити не можна.
// published: false — позиція збережена в даних, але на сайті не показується.

// Оптові ціни діють, коли сумарний об’єм замовлення — від 20 літрів (будь-який набір видів і фасувань).
export const WHOLESALE_MIN_ML = 20000;
export const PRICE_DATE = '07.12.2026';

export const TU = 'ТУ У 10.4-46365845-001:2026';

// Умови зберігання та строк придатності — за ТУ У 10.4-46365845-001:2026, пп. 8.2.1, 8.2.3.
const STORAGE = {
  uk: 'У сухому місці за температури від 8 до 20 °C і відносної вологості не вище 75 %, у пакованні виробника. Берегти від прямих сонячних променів.',
  en: 'In a dry place at 8–20 °C and relative humidity not above 75 %, in the producer’s packaging. Keep out of direct sunlight.',
};
const SHELF_BOTTLE = { uk: '1 рік (у пляшках)', en: '1 year (in bottles)' };
const LOOK = {
  uk: 'Прозора; допускається легке помутніння та незначний осад.',
  en: 'Clear; slight cloudiness and minor sediment are permitted.',
};
const PET = { uk: 'Пластикова пляшка', en: 'Plastic bottle' };
const CAN = { uk: 'Пластикова тара', en: 'Plastic container' };

const ml = (n) => ({ uk: `${n} мл`, en: `${n} ml` });
const l = (n) => ({ uk: `${n} л`, en: `${n} L` });

export const products = [
  {
    id: 'sunflower-unrefined',
    slug: 'sunflower-unrefined',
    oil: 'sunflower',
    processing: 'unrefined',
    seed: 'sunflower',
    accent: '#C79D45',
    name: { uk: 'Соняшникова олія нерафінована', en: 'Unrefined Sunflower Oil' },
    feedTitle: 'Соняшникова олія нерафінована холодного віджиму VINOR',
    feedImage: 'feed-sunflower-unrefined',
    official: { uk: 'Соняшникова олія', en: 'Sunflower oil' }, look: LOOK, shelfLife: SHELF_BOTTLE,
    short: {
      uk: 'Холодний віджим із насіння соняшнику. Насичений аромат смаженого насіння, знайомий з дитинства.',
      en: 'Cold-pressed from sunflower seeds, with the deep, familiar aroma of the seed itself.',
    },
    desc: {
      uk: 'Олію отримують механічним віджимом насіння соняшнику без рафінації. Тому вона зберігає природний колір, густий аромат і виразний смак насіння. Це олія для готових страв — там, де її смак має бути помітним.',
      en: 'The oil is obtained by mechanically pressing sunflower seeds, with no refining. It keeps its natural colour, full aroma and the distinct taste of the seed. It is an oil for finished dishes, where its flavour is meant to be noticed.',
    },
    composition: { uk: 'Олія соняшникова нерафінована.', en: 'Unrefined sunflower oil.' },
    method: { uk: 'Холодне пресування насіння, без рафінації.', en: 'Cold pressing of the seed, no refining.' },
    taste: {
      uk: 'Яскравий смак і аромат соняшникового насіння, золотисто-бурштиновий колір. Природний осад допускається.',
      en: 'A bright taste and aroma of sunflower seed, golden-amber colour. Natural sediment may occur.',
    },
    uses: {
      uk: 'Салати зі свіжих овочів, вінегрет, квашена капуста, відварна картопля, оселедець, каші. Додавайте в готову страву.',
      en: 'Fresh vegetable salads, vinaigrette, sauerkraut, boiled potatoes, herring, porridge. Add to the finished dish.',
    },
    pairings: {
      uk: ['Помідори й цибуля', 'Молода картопля з кропом', 'Квашені овочі', 'Гречана каша'],
      en: ['Tomatoes and onion', 'New potatoes with dill', 'Fermented vegetables', 'Buckwheat'],
    },
    storage: STORAGE,
    images: ['bottle-sunflower-unrefined', 'seed-sunflower', 'oil-stream-gold'],
    imageNote: {
      uk: 'На фото пляшка 500 мл. Фото іншої тари готується.',
      en: 'The photo shows a 500 ml bottle. Photos of the other sizes are on the way.',
    },
    defaultVariant: 'sun-u-1l',
    variants: [
      { id: 'bsun02', sku: 'VN-SUN-U-0200', volMl: 200, label: ml(200), price: 15.6, wholesale: 14.4, available: true, published: true, container: PET },
      { id: 'bsun05', sku: 'VN-SUN-U-0500', volMl: 500, label: ml(500), price: 39.6, wholesale: 34.8, available: true, published: true, container: PET },
      { id: 'sun-u-1l', sku: 'VN-SUN-U-1000', volMl: 1000, label: l(1), price: 78, wholesale: 70.8, available: true, published: true, container: PET },
      { id: 'sun-u-5l', sku: 'VN-SUN-U-5000', volMl: 5000, label: l(5), price: 390, wholesale: 351.6, available: true, published: true, container: PET },
      { id: 'sun-u-10l', sku: 'VN-SUN-U-10000', volMl: 10000, label: l(10), price: null, wholesale: null, available: true, published: true, container: CAN },
      // Стара позиція чинного сайту (дубль 5 л зі старою ціною) — збережена, не опублікована.
      { id: 'bsun5', sku: 'VN-SUN-X-5000', volMl: 5000, label: l(5), price: 572, available: true, published: false, container: PET },
    ],
  },
  {
    id: 'sunflower-refined',
    slug: 'sunflower-refined',
    oil: 'sunflower',
    processing: 'refined',
    seed: 'sunflower',
    accent: '#D9A938',
    name: { uk: 'Соняшникова олія рафінована', en: 'Refined Sunflower Oil' },
    feedTitle: 'Соняшникова олія рафінована VINOR',
    official: { uk: 'Олія соняшникова рафінована', en: 'Refined sunflower oil' },
    short: {
      uk: 'Прозора олія з нейтральним смаком для щоденного приготування: смаження, запікання, випічка.',
      en: 'A clear, neutral-tasting oil for everyday cooking: frying, roasting and baking.',
    },
    desc: {
      uk: 'Рафінована соняшникова олія проходить очищення, після якого стає прозорою, майже без запаху та з нейтральним смаком. Вона не перебиває смак продуктів і підходить для приготування з нагріванням.',
      en: 'Refined sunflower oil is purified until it is clear, almost odourless and neutral in taste. It does not mask the flavour of food and suits cooking with heat.',
    },
    composition: { uk: 'Олія соняшникова рафінована.', en: 'Refined sunflower oil.' },
    method: { uk: 'Віджим із подальшою рафінацією.', en: 'Pressing followed by refining.' },
    taste: {
      uk: 'Нейтральний смак, без вираженого запаху, прозора, світло-жовта.',
      en: 'Neutral taste, no pronounced odour, clear and light yellow.',
    },
    uses: {
      uk: 'Смаження, тушкування, запікання, фритюр, випічка, домашній майонез і маринади.',
      en: 'Frying, stewing, roasting, deep-frying, baking, homemade mayonnaise and marinades.',
    },
    pairings: {
      uk: ['Смажена картопля', 'Овочі на грилі', 'Тісто й випічка', 'Маринади'],
      en: ['Fried potatoes', 'Grilled vegetables', 'Doughs and baking', 'Marinades'],
    },
    noTu: true, // чинні ТУ поширюються лише на нерафіновані олії холодного пресування
    storage: { uk: 'Зберігати в темному прохолодному місці.', en: 'Store in a cool, dark place.' },
    images: ['bottle-sunflower-refined', 'seed-sunflower-kernels'],
    imageNote: {
      uk: 'На фото пляшки 200 і 500 мл. Фото тари 1, 5 та 10 л готується.',
      en: 'The photo shows 200 and 500 ml bottles. Photos of the 1, 5 and 10 L containers are on the way.',
    },
    variants: [
      { id: 'sun-r-1l', sku: 'VN-SUN-R-1000', volMl: 1000, label: l(1), price: null, available: true, published: true, container: PET },
      { id: 'sun-r-5l', sku: 'VN-SUN-R-5000', volMl: 5000, label: l(5), price: null, available: true, published: true, container: PET },
      { id: 'sun-r-10l', sku: 'VN-SUN-R-10000', volMl: 10000, label: l(10), price: null, available: true, published: true, container: CAN },
    ],
  },
  {
    id: 'flaxseed',
    slug: 'flaxseed-oil',
    oil: 'flax',
    processing: 'unrefined',
    seed: 'flax',
    accent: '#B98A3E',
    name: { uk: 'Лляна олія нерафінована', en: 'Unrefined Flaxseed Oil' },
    feedTitle: 'Лляна олія нерафінована холодного віджиму VINOR',
    official: { uk: 'Лляна олія', en: 'Flaxseed oil' }, look: LOOK,
    short: {
      uk: 'Холодний віджим насіння льону. Трав’янистий, злегка горіховий смак та альфа-ліноленова кислота (Омега-3) у складі.',
      en: 'Cold-pressed flaxseed. A grassy, slightly nutty taste, naturally containing alpha-linolenic acid (omega-3).',
    },
    desc: {
      uk: 'Лляна олія — одна з найделікатніших. Її віджимають холодним способом і не рафінують, тому вона чутлива до світла, тепла й повітря — зберігайте її за умов, зазначених на етикетці.',
      en: 'Flaxseed oil is one of the most delicate. It is cold-pressed and never refined, so it is sensitive to light, heat and air — store it as stated on the label.',
    },
    composition: { uk: 'Олія лляна нерафінована.', en: 'Unrefined flaxseed oil.' },
    method: { uk: 'Холодне пресування насіння, без рафінації.', en: 'Cold pressing of the seed, no refining.' },
    taste: {
      uk: 'Трав’янистий, злегка горіховий смак; золотисто-жовтий колір.',
      en: 'Grassy and slightly nutty; golden-yellow colour.',
    },
    uses: {
      uk: 'Лише холодні страви: салати, каші, кисломолочний сир, йогурт, смузі. Не нагрівайте й не смажте на ній.',
      en: 'Cold dishes only: salads, porridge, cottage cheese, yoghurt, smoothies. Do not heat it or fry with it.',
    },
    pairings: {
      uk: ['Кисломолочний сир із зеленню', 'Вівсяна каша', 'Відварна картопля', 'Салат із буряка'],
      en: ['Cottage cheese with herbs', 'Oat porridge', 'Boiled potatoes', 'Beetroot salad'],
    },
    storage: STORAGE,
    // Строк придатності лляної олії — 62 доби, як на етикетці (підтверджено замовником 02.12.2026); решта олій — 1 рік за ТУ.
    shelfLife: { uk: '62 доби', en: '62 days' },
    images: ['bottle-flax-500', 'seed-flax', 'oil-stream-gold'],
    imageNote: { uk: 'На фото пляшки 200 і 500 мл. Фото тари 1 і 5 л готується.', en: 'The photos show 200 and 500 ml bottles. Photos of the 1 and 5 L sizes are on the way.' },
    defaultVariant: 'flax-500',
    variants: [
      { id: 'flax-200', img: 'bottle-flax-200', sku: 'VN-FLX-U-0200', volMl: 200, label: ml(200), price: 80, wholesale: null, available: true, published: true, container: PET },
      { id: 'flax-500', img: 'bottle-flax-500', sku: 'VN-FLX-U-0500', volMl: 500, label: ml(500), price: 198, wholesale: 178.8, available: true, published: true, container: PET },
      { id: 'bflax1', sku: 'VN-FLX-U-1000', volMl: 1000, label: l(1), price: 396, wholesale: 356.4, available: true, published: true, container: PET },
      { id: 'bflax5', sku: 'VN-FLX-U-5000', volMl: 5000, label: l(5), price: 1980, wholesale: 1782, available: true, published: true, container: PET },
    ],
  },
  {
    id: 'pumpkin',
    slug: 'pumpkin-seed-oil',
    oil: 'pumpkin',
    processing: 'unrefined',
    seed: 'pumpkin',
    accent: '#5E7A3A',
    name: { uk: 'Гарбузова олія нерафінована', en: 'Unrefined Pumpkin Seed Oil' },
    feedTitle: 'Гарбузова олія нерафінована холодного віджиму VINOR',
    official: { uk: 'Гарбузова олія', en: 'Pumpkin seed oil' }, look: LOOK, shelfLife: SHELF_BOTTLE,
    short: {
      uk: 'Холодний віджим гарбузового насіння. Густа, темна, з глибоким горіховим смаком.',
      en: 'Cold-pressed pumpkin seeds. Thick and dark, with a deep nutty taste.',
    },
    desc: {
      uk: 'Гарбузову олію впізнають одразу: темний зеленувато-коричневий колір і щільний горіховий смак. Кількох крапель досить, щоб змінити характер страви — від крем-супу до ванільного морозива.',
      en: 'Pumpkin seed oil is unmistakable: a dark green-brown colour and a dense nutty taste. A few drops are enough to change the character of a dish, from cream soup to vanilla ice cream.',
    },
    composition: { uk: 'Олія гарбузова нерафінована.', en: 'Unrefined pumpkin seed oil.' },
    method: { uk: 'Холодне пресування насіння, без рафінації.', en: 'Cold pressing of the seed, no refining.' },
    taste: {
      uk: 'Насичений горіховий смак і аромат гарбузового насіння; колір від темно-зеленого до коричневого.',
      en: 'A rich nutty taste and the aroma of pumpkin seeds; colour from dark green to brown.',
    },
    uses: {
      uk: 'Заправка для салатів, крем-супів, пасти, різото, запечених овочів, десертів. Додавайте в готову страву.',
      en: 'A dressing for salads, cream soups, pasta, risotto, roasted vegetables and desserts. Add to the finished dish.',
    },
    pairings: {
      uk: ['Гарбузовий крем-суп', 'Салат із квасолі', 'Запечений буряк із сиром', 'Ванільне морозиво'],
      en: ['Pumpkin cream soup', 'Bean salad', 'Roasted beetroot with cheese', 'Vanilla ice cream'],
    },
    storage: STORAGE,
    images: ['bottle-pumpkin-500', 'seed-pumpkin', 'pumpkin-cut'],
    imageNote: { uk: 'На фото пляшки 200 і 500 мл. Фото тари 1 і 5 л готується.', en: 'The photos show 200 and 500 ml bottles. Photos of the 1 and 5 L sizes are on the way.' },
    defaultVariant: 'pumpkin-500',
    variants: [
      { id: 'pumpkin-200', img: 'bottle-pumpkin-200', sku: 'VN-PMP-U-0200', volMl: 200, label: ml(200), price: null, wholesale: null, available: true, published: true, container: PET },
      { id: 'pumpkin-500', img: 'bottle-pumpkin-500', sku: 'VN-PMP-U-0500', volMl: 500, label: ml(500), price: 360, wholesale: 324, available: true, published: true, container: PET },
      { id: 'bpumpkin1', sku: 'VN-PMP-U-1000', volMl: 1000, label: l(1), price: 720, wholesale: 648, available: true, published: true, container: PET },
      { id: 'bpumpkin5', sku: 'VN-PMP-U-5000', volMl: 5000, label: l(5), price: 3600, wholesale: 3240, available: true, published: true, container: PET },
    ],
  },
  {
    id: 'sesame',
    slug: 'sesame-oil',
    oil: 'sesame',
    processing: 'unrefined',
    seed: 'sesame',
    accent: '#C8A56A',
    name: { uk: 'Кунжутна олія нерафінована', en: 'Unrefined Sesame Oil' },
    feedTitle: 'Кунжутна олія нерафінована холодного віджиму VINOR',
    official: { uk: 'Кунжутна олія', en: 'Sesame oil' }, look: LOOK, shelfLife: SHELF_BOTTLE,
    short: {
      uk: 'Холодний віджим насіння кунжуту. М’який горіховий аромат для салатів, локшини та соусів.',
      en: 'Cold-pressed sesame seeds. A soft nutty aroma for salads, noodles and sauces.',
    },
    desc: {
      uk: 'Кунжутна олія холодного віджиму світліша й делікатніша за олію зі смаженого кунжуту. Вона додає страві теплу горіхову ноту й добре поєднується з соєвим соусом, імбиром і часником.',
      en: 'Cold-pressed sesame oil is lighter and more delicate than oil from toasted sesame. It adds a warm nutty note and pairs well with soy sauce, ginger and garlic.',
    },
    composition: { uk: 'Олія кунжутна нерафінована.', en: 'Unrefined sesame oil.' },
    method: { uk: 'Холодне пресування насіння, без рафінації.', en: 'Cold pressing of the seed, no refining.' },
    taste: {
      uk: 'М’який горіховий смак і аромат кунжуту; світло-золотистий колір.',
      en: 'A soft nutty taste and sesame aroma; light golden colour.',
    },
    uses: {
      uk: 'Салати, локшина, рис, овочі, маринади та соуси. Найкраще розкривається в готових стравах.',
      en: 'Salads, noodles, rice, vegetables, marinades and sauces. It is at its best in finished dishes.',
    },
    pairings: {
      uk: ['Салат з огірків', 'Рисова локшина', 'Хумус', 'Запечений баклажан'],
      en: ['Cucumber salad', 'Rice noodles', 'Hummus', 'Roasted aubergine'],
    },
    storage: STORAGE,
    images: ['seed-sesame', 'oil-stream-gold'],
    defaultVariant: 'sesame-500',
    variants: [
      { id: 'sesame-200', sku: 'VN-SES-U-0200', volMl: 200, label: ml(200), price: 180, wholesale: null, available: true, published: true, container: PET },
      { id: 'sesame-500', sku: 'VN-SES-U-0500', volMl: 500, label: ml(500), price: 450, wholesale: 405.6, available: true, published: true, container: PET },
      { id: 'bsesame1', sku: 'VN-SES-U-1000', volMl: 1000, label: l(1), price: 900, wholesale: 810, available: true, published: true, container: PET },
      { id: 'bsesame5', sku: 'VN-SES-U-5000', volMl: 5000, label: l(5), price: 4500, wholesale: 4050, available: true, published: true, container: PET },
    ],
  },
  {
    id: 'black-cumin',
    slug: 'black-cumin-oil',
    oil: 'cumin',
    processing: 'unrefined',
    seed: 'cumin',
    accent: '#8C6B3A',
    name: { uk: 'Олія з насіння чорного кмину', en: 'Black Cumin Seed Oil' },
    feedTitle: 'Олія з насіння чорного кмину нерафінована холодного віджиму VINOR',
    official: { uk: 'Олія з насіння чорного кмину', en: 'Black cumin seed oil' }, look: LOOK, shelfLife: SHELF_BOTTLE,
    short: {
      uk: 'Холодний віджим насіння чорного кмину. Пряна, терпка, з виразним характером — її додають краплями.',
      en: 'Cold-pressed black cumin seeds. Spicy and tart, with a strong character — it is added drop by drop.',
    },
    desc: {
      uk: 'Олія чорного кмину (Nigella sativa) має найвиразніший смак у лінійці: пряний і терпкий. Її використовують як приправу — зовсім небагато, щоб підкреслити страву.',
      en: 'Black cumin (Nigella sativa) oil has the most pronounced taste in the range: spicy and tart. It is used like a seasoning — just a little, to lift a dish.',
    },
    composition: { uk: 'Олія чорного кмину нерафінована.', en: 'Unrefined black cumin oil.' },
    method: { uk: 'Холодне пресування насіння, без рафінації.', en: 'Cold pressing of the seed, no refining.' },
    taste: {
      uk: 'Пряний, терпкий смак із перцевою нотою; темний бурштиновий колір.',
      en: 'A spicy, tart taste with a peppery note; dark amber colour.',
    },
    uses: {
      uk: 'Кілька крапель у салат, хумус, йогуртовий соус, до сиру чи хліба. Не нагрівайте.',
      en: 'A few drops in a salad, hummus or yoghurt sauce, on cheese or bread. Do not heat.',
    },
    pairings: {
      uk: ['Хумус', 'Йогуртовий соус', 'М’який сир', 'Мед і хліб'],
      en: ['Hummus', 'Yoghurt sauce', 'Soft cheese', 'Honey and bread'],
    },
    storage: STORAGE,
    images: ['bottle-cumin-500', 'seed-cumin', 'oil-stream-gold'],
    imageNote: { uk: 'На фото пляшки 200 і 500 мл. Фото тари 1 і 5 л готується.', en: 'The photos show 200 and 500 ml bottles. Photos of the 1 and 5 L sizes are on the way.' },
    defaultVariant: 'cumin-500',
    variants: [
      { id: 'cumin-200', sku: 'VN-BCM-U-0200', volMl: 200, label: ml(200), price: 290, wholesale: null, available: true, published: true, container: PET },
      { id: 'cumin-500', img: 'bottle-cumin-500', sku: 'VN-BCM-U-0500', volMl: 500, label: ml(500), price: 720, wholesale: 648, available: true, published: true, container: PET },
      { id: 'bcumin1', sku: 'VN-BCM-U-1000', volMl: 1000, label: l(1), price: 1440, wholesale: 1296, available: true, published: true, container: PET },
      { id: 'bcumin5', sku: 'VN-BCM-U-5000', volMl: 5000, label: l(5), price: 7200, wholesale: 6480, available: true, published: true, container: PET },
    ],
  },
  {
    id: 'sticks',
    slug: 'oil-sticks',
    oil: 'sticks',
    processing: 'unrefined',
    seed: null,
    isSticks: true,
    accent: '#C79D45',
    name: { uk: 'Олії у стіках, 10 мл', en: 'Oil Sachets, 10 ml' },
    official: { uk: 'Олії нерафіновані у стіках по 10 мл', en: 'Unrefined oils in 10 ml single-serve sachets' },
    short: {
      uk: 'Одна порція — один стік. Лляна, гарбузова, кунжутна та олія чорного кмину в компактному форматі.',
      en: 'One serving, one sachet. Flaxseed, pumpkin seed, sesame and black cumin oil in a compact format.',
    },
    desc: {
      uk: 'Стік — це 10 мл олії в герметичній порційній упаковці. Його зручно брати на роботу, у дорогу чи в подорож, а олія в невідкритому стіку не контактує з повітрям до моменту використання.',
      en: 'A sachet holds 10 ml of oil in sealed single-serve packaging. It is easy to take to work or on a trip, and the oil in an unopened sachet has no contact with air until you use it.',
    },
    composition: { uk: 'Олія відповідного виду, нерафінована.', en: 'Unrefined oil of the respective kind.' },
    method: { uk: 'Механічний холодний віджим, порційне фасування по 10 мл.', en: 'Mechanical cold pressing, packed in 10 ml single servings.' },
    uses: {
      uk: 'Одна порція для салату, каші чи супу. Зручно для сніданків, обідів поза домом і подорожей.',
      en: 'One serving for a salad, porridge or soup. Handy for breakfasts, lunches away from home and travel.',
    },
    benefits: {
      uk: ['Компактний — поміщається в кишеню чи ланчбокс', 'Точна порція 10 мл без ложок і мірних склянок', 'Зручно брати із собою', 'Кожна порція запакована окремо'],
      en: ['Compact — fits a pocket or lunchbox', 'A precise 10 ml serving, no spoons or measuring', 'Easy to carry', 'Each serving is sealed individually'],
    },
    storage: STORAGE,
    images: ['sticks'],
    variants: [
      { id: 'flax', feedTitle: 'Лляна олія холодного віджиму VINOR у стіку, 10 мл', sku: 'VN-STK-FLX-10', volMl: 10, label: { uk: 'Лляна, 1 стік', en: 'Flaxseed, 1 sachet' }, price: 20, available: true, published: true, container: { uk: 'Стік 10 мл', en: '10 ml sachet' } },
      { id: 'pumpkin', feedTitle: 'Гарбузова олія холодного віджиму VINOR у стіку, 10 мл', sku: 'VN-STK-PMP-10', volMl: 10, label: { uk: 'Гарбузова, 1 стік', en: 'Pumpkin seed, 1 sachet' }, price: 30, available: true, published: true, container: { uk: 'Стік 10 мл', en: '10 ml sachet' } },
      { id: 'sesame', feedTitle: 'Кунжутна олія холодного віджиму VINOR у стіку, 10 мл', sku: 'VN-STK-SES-10', volMl: 10, label: { uk: 'Кунжутна, 1 стік', en: 'Sesame, 1 sachet' }, price: 25, available: true, published: true, container: { uk: 'Стік 10 мл', en: '10 ml sachet' } },
      { id: 'cumin', feedTitle: 'Олія з насіння чорного кмину холодного віджиму VINOR у стіку, 10 мл', sku: 'VN-STK-BCM-10', volMl: 10, label: { uk: 'Чорний кмин, 1 стік', en: 'Black cumin, 1 sachet' }, price: 50, available: true, published: true, container: { uk: 'Стік 10 мл', en: '10 ml sachet' } },
      { id: 'set', feedTitle: 'Набір олій холодного віджиму VINOR у стіках: лляна, гарбузова, кунжутна, чорного кмину, 4 × 10 мл', sku: 'VN-STK-SET-4', volMl: 40, label: { uk: 'Набір «4 олії», 4 стіки', en: '“4 Oils” set, 4 sachets' }, price: 130, available: true, published: true, container: { uk: '4 стіки по 10 мл', en: '4 sachets, 10 ml each' } },
    ],
    // Оптові рівні цін чинного сайту (від 200 / 500 / 1000 стіків) — збережені, на сайті не застосовуються.
    legacyTiers: { thresholds: [200, 500, 1000], flax: [12, 11, 10], cumin: [27, 25, 24], pumpkin: [18, 17, 16], sesame: [16, 15, 14] },
  },
];

// Фон під фото пляшок (щоб фото вписувалося в рамку без обрізання).
export const IMAGE_BG = { 'bottle-sunflower-refined': '#fdfdfd', 'bottle-sunflower-unrefined': '#121213', 'sticks-uk': '#f8f4ec', 'sticks-en': '#f8f4ec' };
// Студійні фото на темному фоні заповнюють рамку повністю.
export const isStudio = (n) => /^(bottle-(pumpkin|flax|cumin|sesame|sunflower-[a-z]+)-\d+)$/.test(n);
export const imageFit = (n) => (isStudio(n) ? 'studio' : n in IMAGE_BG ? 'contain' : '');

export const categories = [
  { id: 'all', name: { uk: 'Усі товари', en: 'All products' } },
  { id: 'unrefined', name: { uk: 'Нерафіновані олії', en: 'Unrefined oils' } },
  { id: 'refined', name: { uk: 'Рафіновані олії', en: 'Refined oils' } },
  { id: 'sticks', name: { uk: 'Олії у стіках', en: 'Oil Sachets' } },
  { id: 'large', name: { uk: 'Великі об’єми', en: 'Large volumes' } },
];

export const oilNames = {
  sunflower: { uk: 'Соняшникова', en: 'Sunflower' },
  flax: { uk: 'Лляна', en: 'Flaxseed' },
  pumpkin: { uk: 'Гарбузова', en: 'Pumpkin seed' },
  sesame: { uk: 'Кунжутна', en: 'Sesame' },
  cumin: { uk: 'Чорного кмину', en: 'Black cumin' },
  sticks: { uk: 'У стіках', en: 'Sachets' },
};

export const processingNames = {
  unrefined: { uk: 'Нерафінована, холодний віджим', en: 'Unrefined, cold-pressed' },
  refined: { uk: 'Рафінована', en: 'Refined' },
};

export function publishedVariants(p) {
  return p.variants.filter((v) => v.published);
}

export function productCategories(p) {
  const c = ['all'];
  if (p.isSticks) c.push('sticks');
  else c.push(p.processing);
  if (publishedVariants(p).some((v) => v.volMl >= 5000)) c.push('large');
  return c;
}

// Плоска мапа id варіанта → дані для кошика й серверної перевірки.
export function variantIndex() {
  const idx = {};
  for (const p of products) {
    for (const v of p.variants) {
      idx[v.id] = { ...v, productId: p.id, slug: p.slug, productName: p.name, image: v.img || p.images[0], feedImage: v.img || p.feedImage || p.images[0], feedTitle: v.feedTitle || (p.feedTitle ? `${p.feedTitle}, ${v.label.uk}` : `${p.name.uk} VINOR, ${v.label.uk}`), gtin: v.gtin || '', isSticks: !!p.isSticks, oil: p.oil, processing: p.processing };
    }
  }
  return idx;
}

export function isPurchasable(v) {
  return !!(v && v.published && v.available && typeof v.price === 'number' && v.price > 0);
}

// Єдина формула ціни кошика — для сервера (api/) і для перевірок. Клієнт (static/js/app.js) рахує так само.
// lines: [{ v: <варіант з variantIndex>, qty }]. Повертає ціни за одиницю, суми, загальний об’єм і ознаку опту.
export function priceCart(lines) {
  const r2 = (n) => Math.round(n * 100) / 100;
  const ml = lines.reduce((a, x) => a + x.v.volMl * x.qty, 0);
  const wholesale = ml >= WHOLESALE_MIN_ML;
  let total = 0, retailTotal = 0;
  const items = lines.map(({ v, qty }) => {
    const unit = wholesale && typeof v.wholesale === 'number' ? v.wholesale : v.price;
    const sum = r2(unit * qty), retail = r2(v.price * qty);
    total = r2(total + sum); retailTotal = r2(retailTotal + retail);
    return { v, qty, unit, sum, retailUnit: v.price, isWholesale: unit !== v.price };
  });
  return { items, total, retailTotal, saving: r2(retailTotal - total), ml, wholesale };
}
