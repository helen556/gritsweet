// Сторінки сайту VINOR. Кожна функція повертає { key, path, title, desc, body, ... }.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { products, categories, oilNames, processingNames, publishedVariants, productCategories, isPurchasable, TU, IMAGE_BG, imageFit } from './catalog.mjs';
import { seeds } from './seeds.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const legal = (name, lang) => readFileSync(join(here, 'legal', `${name}.${lang}.html`), 'utf8');

export function buildPages(c) {
  const { lang, t, u, L, img, pimg, money, esc, site, cur, pays } = c;
  const T = (uk, en) => (lang === 'uk' ? uk : en);

  const crumbs = (items) => `<nav aria-label="${t.a11y.crumbs}"><ol class="crumbs"><li><a href="${u('/')}">${t.nav.home}</a></li>${items.map(([n, h]) => `<li>${h ? `<a href="${u(h)}">${n}</a>` : `<span aria-current="page">${n}</span>`}</li>`).join('')}</ol></nav>`;
  const head = (title, lead, items, eyebrow) => `<div class="wrap">${crumbs(items)}<header class="page-head">${eyebrow ? `<p class="eyebrow">${eyebrow}</p>` : ''}<h1 class="h1">${title}</h1>${lead ? `<p class="lead">${lead}</p>` : ''}</header></div>`;
  const banner = (image, alt, title, lead, items, eyebrow) => `<section class="banner">${img(image, alt, { sizes: '100vw', eager: true })}<div class="wrap">${crumbs(items)}${eyebrow ? `<p class="eyebrow">${eyebrow}</p>` : ''}<h1 class="h1">${title}</h1>${lead ? `<p class="lead">${lead}</p>` : ''}</div></section>`;
  const breadcrumbLd = (items) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [[t.nav.home, '/'], ...items].map(([n, h], i) => ({ '@type': 'ListItem', position: i + 1, name: n, ...(h ? { item: site.origin + u(h) } : {}) })) });

  const priceHtml = (v) => (typeof v.price === 'number' ? `<span class="price" data-uah="${v.price}">${money(v.price)}</span>` : `<span class="price price--ask">${t.c.askPrice}</span>`);
  const stockHtml = (v) => (typeof v.price !== 'number' ? '' : v.available ? `<span class="stock">${t.c.inStock}</span>` : `<span class="stock stock--no">${t.c.outStock}</span>`);
  const defVariant = (p) => publishedVariants(p).find(isPurchasable) || publishedVariants(p)[0];
  const BOTTLE_BG = IMAGE_BG;
  const isBottleShot = (n) => n in BOTTLE_BG;
  const bgAttr = (n) => (isBottleShot(n) ? ` style="background:${BOTTLE_BG[n]}"` : '');

  const card = (p) => {
    const vs = publishedVariants(p);
    const d = defVariant(p);
    const min = Math.min(...vs.filter(isPurchasable).map((v) => v.price), Infinity);
    const image = pimg(d.img || p.images[0]);
    return `<article class="card rv" data-card data-cats="${productCategories(p).join(' ')}" data-oil="${p.oil}" data-min="${isFinite(min) ? min : ''}" data-vols="${vs.map((v) => v.volMl).join(' ')}" data-buyable="${vs.some(isPurchasable)}">
  <a class="card__img" href="${u('/catalog/' + p.slug + '/')}" tabindex="-1" aria-hidden="true"${bgAttr(image)}>${img(image, '', { cls: imageFit(image), sizes: '(max-width: 560px) 100vw, (max-width: 980px) 50vw, 33vw' })}<span class="card__tag${p.processing === 'refined' ? ' card__tag--ref' : ''}">${p.isSticks ? T('Стік 10 мл', '10 ml sachet') : p.processing === 'refined' ? T('Рафінована', 'Refined') : T('Холодний віджим', 'Cold-pressed')}</span></a>
  <div class="card__body">
    <h3><a href="${u('/catalog/' + p.slug + '/')}">${L(p.name)}</a></h3>
    <p>${L(p.short)}</p>
    <div class="vols" role="group" aria-label="${p.isSticks ? t.c.choose : t.c.volume}">${vs.map((v) => `<button type="button" class="vol" data-v="${v.id}" aria-pressed="${v.id === d.id}">${p.isSticks ? L(v.label).split(',')[0] : L(v.label)}</button>`).join('')}</div>
    <div class="card__foot">
      <div><div data-price-slot>${priceHtml(d)}</div><div data-stock-slot style="margin-top:8px">${stockHtml(d)}</div></div>
      <button type="button" class="btn btn--sm" data-add="${d.id}"${isPurchasable(d) ? '' : ' disabled'}>${t.c.buy}</button>
    </div>
  </div>
</article>`;
  };

  const pages = [];

  /* ───────── Головна ───────── */
  pages.push({
    key: 'home', path: '/', over: true,
    title: T('VINOR — олії холодного віджиму від українського виробника', 'VINOR — cold-pressed oils from a Ukrainian producer'),
    desc: T('VINOR: соняшникова, лляна, гарбузова, кунжутна олії та олія чорного кмину власного виробництва в Одесі. Сила українського врожаю у чистому вигляді.', 'VINOR: sunflower, flaxseed, pumpkin seed, sesame and black cumin oils produced in Odesa, Ukraine. The power of Ukraine’s harvest in its purest form.'),
    body: `
<section class="hero" id="hero" data-final-at="8.9">
  <h1 class="sr">VINOR — ${t.slogan}. ${t.sub}</h1>
  <div class="hero__stage">
    <video class="hero__d" muted playsinline preload="metadata" poster="/img/hero-first.webp" data-final="/img/hero-final-${lang}.webp" aria-hidden="true">
      <source data-src="/video/hero-${lang}.webm" type="video/webm">
      <source data-src="/video/hero-${lang}.mp4" type="video/mp4">
    </video>
    <div class="hero__cta">
      <a class="btn btn--gold" href="${u('/catalog/')}">${t.c.toCatalog}</a>
      <a class="btn btn--ghost" href="${u('/production/')}">${t.c.toProduction}</a>
    </div>
    <span class="hero__scroll" aria-hidden="true"></span>
  </div>
  <div class="hero__m"><div class="hero__btns"><a class="btn btn--gold" href="${u('/catalog/')}">${t.c.toCatalog}</a><a class="btn btn--ghost" href="${u('/production/')}">${t.c.toProduction}</a></div></div>
</section>

<section class="sec">
  <div class="wrap split">
    <div class="a rv"><div class="frame frame--tall offset" data-parallax="0.06">${img('oil-stream-gold', T('Струмінь свіжовіджатої олії', 'A stream of freshly pressed oil'))}</div></div>
    <div class="b stack rv" style="--gap:24px;--d:.12s">
      <p class="eyebrow">${T('Від насінини до краплі', 'From seed to drop')}</p>
      <h2 class="h2">${T('Олія, у якій чути насіння', 'Oil in which you can taste the seed')}</h2>
      <p class="lead">${T('Ми віджимаємо насіння механічно, без високих температур і розчинників. Так у нерафінованій олії лишається те, заради чого її обирають: смак, аромат і колір самої культури.', 'We press the seed mechanically, without high temperatures or solvents. That is how unrefined oil keeps what people choose it for: the taste, aroma and colour of the crop itself.')}</p>
      <p>${T('У лінійці VINOR — п’ять культур: соняшник, льон, гарбуз, кунжут і чорний кмин. Для щоденного приготування є й рафінована соняшникова олія з нейтральним смаком.', 'The VINOR range covers five crops: sunflower, flax, pumpkin, sesame and black cumin. For everyday cooking there is also refined sunflower oil with a neutral taste.')}</p>
      <p><a class="link" href="${u('/cold-pressed/')}">${T('Що таке холодний віджим', 'What cold pressing means')}</a></p>
    </div>
  </div>
</section>

<section class="sec white">
  <div class="wrap">
    <div class="sec-head"><div><p class="eyebrow">${t.nav.catalog}</p><h2 class="h2">${T('Наші олії', 'Our oils')}</h2></div><a class="link" href="${u('/catalog/')}">${T('Увесь каталог', 'Full catalogue')}</a></div>
    <div class="cards">${['sunflower-unrefined', 'flaxseed', 'pumpkin'].map((id) => card(products.find((p) => p.id === id))).join('')}</div>
  </div>
</section>

<section class="sec dark grain">
  <div class="wrap split split--rev">
    <div class="a stack rv" style="--gap:24px">
      <p class="eyebrow">${t.nav.production}</p>
      <h2 class="h2">${T('Справжнє виробництво, а не красива картинка', 'A real production site, not a pretty picture')}</h2>
      <p class="lead">${T('Приймання сировини, очищення насіння, віджим і фасування — на власній виробничій площадці в Одесі. Показуємо цех таким, яким він є.', 'Raw material intake, seed cleaning, pressing and packing all happen at our own site in Odesa. We show the workshop as it is.')}</p>
      <p><a class="btn btn--ghost" href="${u('/production/')}">${T('Зазирнути в цех', 'Look inside')}</a></p>
    </div>
    <div class="b rv" style="--d:.12s"><div class="frame frame--wide">${img('prod-hall', T('Виробничий цех VINOR: лінія очищення насіння', 'VINOR production hall: seed cleaning line'), { sizes: '(max-width: 900px) 100vw, 60vw' })}</div></div>
  </div>
</section>

${ukraineBlock()}

<section class="sec">
  <div class="wrap">
    <div class="sec-head"><div><p class="eyebrow">${t.nav.seeds}</p><h2 class="h2">${T('П’ять культур — п’ять характерів', 'Five crops, five characters')}</h2></div><a class="link" href="${u('/seeds/')}">${T('Відкрити енциклопедію', 'Open the encyclopedia')}</a></div>
    <div class="grid4" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr))">
      ${seeds.map((s, i) => `<a class="rv" style="--d:${i * 0.07}s;text-decoration:none" href="${u('/seeds/')}#${s.id}">${s.image ? `<div class="frame frame--tall">${img(s.image, '', { sizes: '(max-width: 620px) 100vw, 20vw' })}</div>` : `<div class="seedmono" style="--acc:${s.accent};border-color:var(--line)">${L(s.name)[0]}</div>`}<h3 class="h3" style="margin-top:14px">${L(s.name)}</h3><p class="cap">${L(s.accentText)}</p></a>`).join('')}
    </div>
  </div>
</section>

<section class="sec sandbg">
  <div class="wrap split">
    <div class="a rv"><div class="frame frame--sq">${img(`sticks-${lang}`, T('Олії VINOR у стіках по 10 мл', 'VINOR oils in 10 ml sachets'))}</div></div>
    <div class="b stack rv" style="--gap:22px;--d:.12s">
      <p class="eyebrow">${T('Олії у стіках', 'Oil Sachets')}</p>
      <h2 class="h2">${T('Одна порція — один стік', 'One serving, one sachet')}</h2>
      <p class="lead">${T('10 мл олії в герметичній порційній упаковці: зручно взяти із собою, легко дозувати.', '10 ml of oil in sealed single-serve packaging: easy to carry, easy to dose.')}</p>
      <p><a class="btn" href="${u('/catalog/oil-sticks/')}">${T('Обрати стіки', 'Choose sachets')}</a></p>
    </div>
  </div>
</section>

<section class="sec olive">
  <div class="wrap split">
    <div class="a stack rv" style="--gap:20px"><p class="eyebrow">${t.nav.wholesale}</p><h2 class="h2">${T('Працюємо з магазинами, мережами та HoReCa', 'We work with shops, chains and HoReCa')}</h2></div>
    <div class="b stack rv" style="--gap:24px;--d:.12s"><p class="lead">${T('Надішліть запит — менеджер підготує комерційну пропозицію під ваш обсяг і формат тари.', 'Send a request and a manager will prepare a commercial offer for your volume and packaging format.')}</p><p><a class="btn btn--gold" href="${u('/wholesale/')}">${T('Надіслати запит', 'Send a request')}</a></p></div>
  </div>
</section>`,
  });

  function ukraineBlock() {
    return `<section class="sec olive grain">
  <div class="wrap split split--top">
    <div class="a rv"><div class="frame frame--tall" data-parallax="0.05">${img('seed-sunflower', T('Насіння соняшнику', 'Sunflower seeds'))}</div></div>
    <div class="b stack rv" style="--gap:22px;--d:.12s">
      <p class="eyebrow">${T('Українське виробництво', 'Made in Ukraine')}</p>
      <h2 class="h2 caps">${T('Вирощено українською землею. Створено українськими руками.', 'Grown in Ukrainian soil. Made by Ukrainian hands.')}</h2>
      <hr class="rule">
      <p class="lead">${T('Попри всі складнощі, з якими сьогодні стикається Україна, люди продовжують працювати. Засівати поля, вирощувати врожай, збирати його та створювати якісну продукцію.', 'Despite everything Ukraine is facing today, people keep working. They sow the fields, grow the harvest, gather it and make quality products.')}</p>
      <p>${T('За кожною краплею олії стоїть праця людей, які не зупиняються навіть у найскладніші часи.', 'Behind every drop of oil is the work of people who do not stop, even in the hardest times.')}</p>
      <p>${T('VINOR — це українське виробництво, повага до праці людей та віра в майбутнє нашої країни.', 'VINOR stands for Ukrainian production, respect for people’s work and faith in the future of our country.')}</p>
      <p>${T('Обираючи продукцію українського виробника, ви підтримуєте українські підприємства, робочі місця та економіку.', 'By choosing products from a Ukrainian producer, you support Ukrainian businesses, jobs and the economy.')}</p>
      <p class="h3">${T('Підтримувати українське — означає допомагати своєму розвиватися.', 'Supporting what is Ukrainian means helping your own to grow.')}</p>
    </div>
  </div>
</section>`;
  }

  /* ───────── Каталог ───────── */
  const oilsInCatalog = [...new Set(products.map((p) => p.oil))];
  pages.push({
    key: 'catalog', path: '/catalog/',
    title: T('Каталог олій VINOR — нерафіновані, рафіновані, у стіках', 'VINOR oil catalogue — unrefined, refined and sachets'),
    desc: T('Каталог VINOR: соняшникова рафінована й нерафінована, лляна, гарбузова, кунжутна олії та олія чорного кмину. Пляшки від 200 мл до 10 л і стіки по 10 мл.', 'VINOR catalogue: refined and unrefined sunflower, flaxseed, pumpkin seed, sesame and black cumin oils. Bottles from 200 ml to 10 L and 10 ml sachets.'),
    jsonld: [breadcrumbLd([[t.nav.catalog, '/catalog/']])],
    body: `${head(t.nav.catalog, T('Оберіть олію та об’єм. Ціни вказано в гривні; для зручності їх можна переглянути в доларах чи євро за курсом НБУ.', 'Choose an oil and a volume. Prices are in UAH; for convenience you can view them in USD or EUR at the NBU rate.'), [[t.nav.catalog]])}
<section class="sec--tight white" style="padding-top:0">
  <div class="wrap">
    <div class="filters">
      <div class="chips" role="group" aria-label="${T('Категорії', 'Categories')}">${categories.map((k, i) => `<button type="button" class="chip" data-cat="${k.id}" aria-pressed="${i === 0}">${L(k.name)}</button>`).join('')}</div>
      <div class="filters__r">
        <label><span class="sr">${t.c.oilType}</span><select class="sel" data-f-oil><option value="">${t.c.oilType}: ${t.c.all.toLowerCase()}</option>${oilsInCatalog.map((o) => `<option value="${o}">${L(oilNames[o])}</option>`).join('')}</select></label>
        <label><span class="sr">${t.c.volFilter}</span><select class="sel" data-f-vol><option value="">${t.c.volFilter}: ${t.c.anyVol.toLowerCase()}</option><option value="stick">${t.c.vStick}</option><option value="small">${t.c.vSmall}</option><option value="mid">${t.c.vMid}</option><option value="large">${t.c.vLarge}</option></select></label>
        <label><span class="sr">${t.c.sort}</span><select class="sel" data-f-sort><option value="">${t.c.sort}: ${t.c.sortDef.toLowerCase()}</option><option value="asc">${t.c.sortAsc}</option><option value="desc">${t.c.sortDesc}</option></select></label>
        <label class="check"><input type="checkbox" data-f-stock> ${t.c.onlyStock}</label>
        ${cur()}
      </div>
    </div>
    <div class="cards" id="cards">${products.map(card).join('')}</div>
    <p class="alert alert--info" id="cards-empty" hidden style="margin-top:24px">${t.c.nothing}</p>
    <p class="note" style="margin-top:40px">${T('Позиції з позначкою «Ціна уточнюється» можна замовити через менеджера: зателефонуйте або напишіть нам.', 'Items marked “Price on request” can be ordered through a manager: call or write to us.')} <a href="${u('/contacts/')}">${t.nav.contacts}</a></p>
  </div>
</section>`,
  });

  /* ───────── Товарні сторінки ───────── */
  for (const p of products) {
    const vs = publishedVariants(p);
    const d = defVariant(p);
    const path = `/catalog/${p.slug}/`;
    const imgs = [...new Set([d.img, ...vs.map((v) => v.img), ...p.images].filter(Boolean))].map(pimg);
    const rows = [
      [t.spec.official, L(p.official)],
      [t.spec.processing, p.isSticks ? T('Нерафіновані олії холодного віджиму', 'Unrefined cold-pressed oils') : L(processingNames[p.processing])],
      [t.spec.composition, L(p.composition)],
      [t.spec.method, L(p.method)],
      p.taste && [t.spec.taste, L(p.taste)],
      p.look && [T('Прозорість', 'Clarity'), L(p.look)],
      [t.spec.storage, L(p.storage)],
      p.shelfLife && [t.spec.shelf, L(p.shelfLife)],
      [t.spec.volumes, vs.map((v) => L(v.label)).join(' · ')],
      [t.spec.container, [...new Set(vs.map((v) => L(v.container)))].join(', ')],
      !p.noTu && [t.spec.tu, TU],
      [t.spec.maker, `${L(site.company)}, ${L(site.address)}`],
    ].filter(Boolean);
    const related = products.filter((x) => x.id !== p.id).slice(0, 3);
    // Schema.org: група товарів із варіантами (об'єм / вид), кожен зі своєю пропозицією.
    const variantsLd = vs.map((v) => ({
      '@type': 'Product', sku: v.sku, name: `${L(p.name)}, ${L(v.label)}`, size: L(v.label),
      image: `${site.origin}/img/${pimg(v.img || p.images[0])}.webp`, brand: { '@type': 'Brand', name: 'VINOR' },
      ...(v.gtin ? { gtin: v.gtin } : {}),
      ...(typeof v.price === 'number' ? { offers: { '@type': 'Offer', url: `${site.origin}${u(path)}?v=${v.id}`, price: v.price.toFixed(2), priceCurrency: 'UAH', itemCondition: 'https://schema.org/NewCondition', availability: v.available ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock', seller: { '@type': 'Organization', name: L(site.company) } } } : {}),
    }));
    const productLd = { '@context': 'https://schema.org', '@type': 'ProductGroup', productGroupID: 'VN-' + p.id.toUpperCase(), name: L(p.name), description: L(p.desc), url: site.origin + u(path), image: imgs.map((i) => `${site.origin}/img/${i}.webp`), brand: { '@type': 'Brand', name: 'VINOR' }, manufacturer: { '@type': 'Organization', name: L(site.company) }, variesBy: ['https://schema.org/size'], hasVariant: variantsLd };
    pages.push({
      key: 'product', path, og: imgs[0], ogType: 'product',
      title: `${L(p.name)} VINOR — ${T('купити в Україні', 'buy online')}`,
      desc: L(p.short),
      jsonld: [breadcrumbLd([[t.nav.catalog, '/catalog/'], [L(p.name)]]), productLd],
      body: `<div class="wrap">${crumbs([[t.nav.catalog, '/catalog/'], [L(p.name)]])}</div>
<section class="sec--tight">
  <div class="wrap pd" data-product="${p.id}">
    <div class="gal">
      <div class="gal__main"${bgAttr(imgs[0])}>${img(imgs[0], L(p.name), { cls: imageFit(imgs[0]), eager: true })}</div>
      ${imgs.length > 1 ? `<div class="gal__thumbs">${imgs.map((i, n) => `<button type="button" data-thumb="${i}" data-fit="${imageFit(i)}" data-bg="${BOTTLE_BG[i] || ''}" aria-pressed="${n === 0}" aria-label="${T('Фото', 'Photo')} ${n + 1}"><img src="/img/${i}-sm.webp" alt="" loading="lazy"></button>`).join('')}</div>` : ''}
      ${p.imageNote ? `<p class="cap">${L(p.imageNote)}</p>` : ''}
    </div>
    <div class="pd__info">
      <p class="eyebrow">${p.isSticks ? T('Порційний формат', 'Single-serve format') : L(processingNames[p.processing])}</p>
      <h1 class="h2">${L(p.name)}</h1>
      <p class="lead">${L(p.desc)}</p>
      <div>
        <p class="meta" style="margin-bottom:8px">${p.isSticks ? t.c.choose : t.c.volume}</p>
        <div class="vols" role="group" aria-label="${p.isSticks ? t.c.choose : t.c.volume}">${vs.map((v) => `<button type="button" class="vol" data-v="${v.id}" aria-pressed="${v.id === d.id}">${L(v.label)}</button>`).join('')}</div>
      </div>
      <div class="pd__price"><div data-price-slot>${priceHtml(d)}</div>${cur()}<div data-stock-slot>${stockHtml(d)}</div></div>
      <p class="meta">${t.c.sku}: <span data-sku-slot>${d.sku}</span></p>
      <div class="buyrow">
        <div class="qty"><button type="button" data-q="-1" aria-label="${t.js.less}">−</button><input type="number" min="1" max="999" value="1" inputmode="numeric" aria-label="${t.c.qty}" data-qty><button type="button" data-q="1" aria-label="${t.js.more}">+</button></div>
        <button type="button" class="btn" data-add="${d.id}" data-with-qty${isPurchasable(d) ? '' : ' disabled'}>${t.c.buy}</button>
      </div>
      <p class="note" data-ask-slot${isPurchasable(d) ? ' hidden' : ''}>${t.c.askHint} <a href="tel:${site.phoneHref}">${site.phone}</a> · <a href="mailto:${site.email}">${site.email}</a></p>
      <p class="meta">${T('Доставка оплачується окремо за тарифами перевізника.', 'Delivery is paid separately at the carrier’s rates.')} <a href="${u('/delivery/')}">${t.nav.delivery}</a> · <a href="${u('/payment/')}">${t.nav.payment}</a></p>
    </div>
  </div>
</section>
<section class="sec white">
  <div class="wrap split split--top">
    <div class="a stack" style="--gap:28px">
      ${p.uses ? `<div class="stack rv" style="--gap:12px"><h2 class="h3">${T('Як використовувати', 'How to use it')}</h2><p>${L(p.uses)}</p></div>` : ''}
      ${p.pairings ? `<div class="stack rv" style="--gap:12px"><h2 class="h3">${T('З чим поєднується', 'Goes well with')}</h2><ul class="tags">${L(p.pairings).map((x) => `<li>${x}</li>`).join('')}</ul></div>` : ''}
      ${p.benefits ? `<div class="stack rv" style="--gap:12px"><h2 class="h3">${T('Чому порційний формат', 'Why single-serve')}</h2><div class="prose"><ul>${L(p.benefits).map((x) => `<li>${x}</li>`).join('')}</ul></div></div>` : ''}
      ${p.seed ? `<p class="rv"><a class="link" href="${u('/seeds/')}#${p.seed}">${T('Про насіння в енциклопедії', 'About the seed in the encyclopedia')}</a></p>` : ''}
    </div>
    <div class="b rv"><h2 class="h3" style="margin-bottom:20px">${T('Характеристики', 'Specifications')}</h2><dl class="spec">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl></div>
  </div>
</section>
<section class="sec">
  <div class="wrap"><div class="sec-head"><h2 class="h2">${t.c.related}</h2></div><div class="cards">${related.map(card).join('')}</div></div>
</section>`,
    });
  }

  /* ───────── Про компанію ───────── */
  pages.push({
    key: 'about', path: '/about/',
    title: T('Про компанію VINOR — український виробник олій', 'About VINOR — a Ukrainian oil producer'),
    desc: T('ТОВ «ВІНОР» — виробник рослинних олій з Одеси. Власні технічні умови, реальне виробництво, повага до сировини та праці людей.', 'VINOR LLC is a vegetable oil producer from Odesa, Ukraine: its own technical specifications, a real production site, and respect for raw material and people’s work.'),
    jsonld: [breadcrumbLd([[t.nav.about]])],
    body: `${banner('seed-sunflower-kernels', T('Очищені ядра соняшнику', 'Hulled sunflower kernels'), T('Сила українського врожаю у чистому вигляді', 'The power of Ukraine’s harvest in its purest form'), T('VINOR — український виробник, який створює олії з повагою до природної сировини, якості та праці людей.', 'VINOR is a Ukrainian producer that makes oils with respect for natural raw material, quality and people’s work.'), [[t.nav.about]], 'VINOR')}
<section class="sec">
  <div class="wrap split split--top">
    <div class="a stack rv" style="--gap:20px"><p class="eyebrow">${T('Хто ми', 'Who we are')}</p><h2 class="h2">${T('Виробник, а не посередник', 'A producer, not a reseller')}</h2></div>
    <div class="b prose rv" style="--d:.1s">
      <p class="lead">${T('ТОВ «ВІНОР» виготовляє рослинні олії на власній виробничій площадці в Одесі. Нерафіновані олії холодного пресування випускаємо за власними технічними умовами', 'VINOR LLC makes vegetable oils at its own production site in Odesa. Our unrefined cold-pressed oils are made to our own technical specification')} ${TU} ${T('«Олії рослинні».', '“Vegetable Oils”.')}</p>
      <p>${T('Основа лінійки — нерафіновані олії холодного віджиму: соняшникова, лляна, гарбузова, кунжутна та олія чорного кмину. Для щоденного приготування пропонуємо рафіновану соняшникову олію.', 'The core of the range is unrefined cold-pressed oils: sunflower, flaxseed, pumpkin seed, sesame and black cumin. For everyday cooking we offer refined sunflower oil.')}</p>
      <p>${T('Ми працюємо з роздрібними покупцями через цей сайт, а також із магазинами, торговельними мережами, закладами харчування та іншими оптовими покупцями.', 'We serve retail customers through this website and also work with shops, retail chains, food-service businesses and other wholesale buyers.')}</p>
    </div>
  </div>
</section>
<section class="sec white">
  <div class="wrap">
    <div class="sec-head"><div><p class="eyebrow">${T('Принципи', 'Principles')}</p><h2 class="h2">${T('На чому ми стоїмо', 'What we stand on')}</h2></div></div>
    <div class="grid3">
      ${[
        [T('Сировина', 'Raw material'), T('Олія не може бути кращою за насіння. Тому робота починається з приймання й очищення сировини.', 'Oil cannot be better than the seed. That is why the work starts with intake and cleaning of the raw material.')],
        [T('Чесна технологія', 'Honest technology'), T('Нерафіновані олії отримуємо механічним віджимом. Рафіновану називаємо рафінованою — без підміни понять.', 'Unrefined oils are obtained by mechanical pressing. Refined oil is called refined — no blurring of terms.')],
        [T('Люди', 'People'), T('За продуктом стоять конкретні люди та їхня щоденна праця. Ми це цінуємо й показуємо.', 'Behind the product are real people and their daily work. We value that and show it.')],
      ].map(([h, p], i) => `<div class="step rv" style="--d:${i * 0.08}s"><span class="num">0${i + 1}</span><h3>${h}</h3><p>${p}</p></div>`).join('')}
    </div>
  </div>
</section>
${ukraineBlock()}
<section class="sec">
  <div class="wrap split">
    <div class="a stack rv" style="--gap:18px"><h2 class="h2">${T('Побачити, як це зроблено', 'See how it is made')}</h2><p class="lead">${T('Фото з цеху та складу — без декорацій.', 'Photos from the workshop and warehouse, with no staging.')}</p><p><a class="btn" href="${u('/production/')}">${t.nav.production}</a></p></div>
    <div class="b rv" style="--d:.1s"><div class="frame frame--wide">${img('prod-hall', T('Виробничий цех VINOR', 'VINOR production hall'), { sizes: '(max-width: 900px) 100vw, 60vw' })}</div></div>
  </div>
</section>`,
  });

  /* ───────── Виробництво ───────── */
  const steps = [
    [T('Приймання сировини', 'Raw material intake'), T('Насіння надходить на площадку й потрапляє до приймального бункера. Звідси починається шлях кожної партії.', 'Seed arrives at the site and goes into the intake pit. This is where every batch begins its journey.'), 'prod-intake'],
    [T('Очищення насіння', 'Seed cleaning'), T('Лінія очищення відділяє домішки, пил і лушпиння. Чисте насіння — перша умова чистого смаку.', 'The cleaning line removes impurities, dust and husk. Clean seed is the first condition for a clean taste.'), 'prod-line'],
    [T('Механічний віджим', 'Mechanical pressing'), T('Олію відтискають механічно. Для нерафінованих олій на цьому обробка по суті завершується — тому вони зберігають смак і аромат насіння.', 'The oil is pressed out mechanically. For unrefined oils, processing essentially ends here — which is why they keep the taste and aroma of the seed.'), 'oil-stream-green'],
    [T('Рафінація — лише для рафінованої олії', 'Refining — for refined oil only'), T('Рафінована соняшникова олія проходить додаткове очищення й стає прозорою, з нейтральним смаком.', 'Refined sunflower oil goes through additional purification and becomes clear, with a neutral taste.'), null],
    [T('Фасування', 'Packing'), T('Готову олію фасуємо в пластикові пляшки та порційні стіки по 10 мл і маркуємо.', 'The finished oil is packed into plastic bottles and 10 ml single-serve sachets and labelled.'), null],
    [T('Зберігання та відправлення', 'Storage and dispatch'), T('Сировину й готову продукцію зберігаємо на складі на піддонах, а замовлення готуємо до відправлення перевізником.', 'Raw material and finished goods are stored in the warehouse on pallets, and orders are prepared for dispatch by carrier.'), 'prod-warehouse'],
  ];
  const galleryItems = [
    ['prod-hall', T('Цех: лінія очищення насіння', 'Workshop: seed cleaning line')],
    ['prod-line', T('Обладнання лінії очищення', 'Cleaning line equipment')],
    ['prod-intake', T('Приймання сировини', 'Raw material intake')],
    ['oil-stream-gold', T('Свіжовіджата олія', 'Freshly pressed oil')],
    ['prod-bigbags', T('Сировина в біг-бегах', 'Raw material in big bags')],
    ['prod-warehouse', T('Склад', 'Warehouse')],
    ['oil-stream-green', T('Олія після віджиму', 'Oil straight from the press')],
    ['seed-sunflower-kernels', T('Очищені ядра соняшнику', 'Hulled sunflower kernels')],
  ];
  pages.push({
    key: 'production', path: '/production/', og: 'prod-hall',
    title: T('Виробництво VINOR — від сировини до готової олії', 'VINOR production — from raw material to finished oil'),
    desc: T('Реальне виробництво VINOR в Одесі: приймання та очищення насіння, механічний віджим, фасування і склад. Фотогалерея цеху.', 'The real VINOR production site in Odesa: seed intake and cleaning, mechanical pressing, packing and warehouse. Workshop photo gallery.'),
    jsonld: [breadcrumbLd([[t.nav.production]])],
    body: `${banner('prod-hall', T('Виробничий цех VINOR', 'VINOR production hall'), T('Від насінини до краплі', 'From seed to drop'), T('Реальне виробництво VINOR в Одесі. Жодних стокових заводів — лише наш цех, склад і обладнання.', 'The real VINOR production site in Odesa. No stock-photo factories — only our workshop, warehouse and equipment.'), [[t.nav.production]], t.nav.production)}
<section class="sec">
  <div class="wrap">
    <div class="sec-head"><div><p class="eyebrow">${T('Шлях продукту', 'The path of the product')}</p><h2 class="h2">${T('Шість кроків до пляшки', 'Six steps to the bottle')}</h2></div></div>
    <div class="stack" style="--gap:clamp(48px,7vw,96px)">
      ${steps.map(([h, p, im], i) => im ? `<div class="split${i % 2 ? ' split--rev' : ''}"><div class="a rv"><div class="frame frame--tall">${img(im, h)}</div></div><div class="b stack rv" style="--gap:16px;--d:.1s"><span class="num">0${i + 1}</span><h3 class="h2">${h}</h3><p class="lead">${p}</p></div></div>` : `<div class="split"><div class="a rv"><span class="num">0${i + 1}</span></div><div class="b stack rv" style="--gap:16px;--d:.1s"><h3 class="h2">${h}</h3><p class="lead">${p}</p></div></div>`).join('')}
    </div>
  </div>
</section>
<section class="sec dark">
  <div class="wrap">
    <div class="sec-head"><div><p class="eyebrow">${T('Галерея', 'Gallery')}</p><h2 class="h2">${T('Цех, склад, сировина', 'Workshop, warehouse, raw material')}</h2></div><p class="cap">${T('Натисніть на фото, щоб збільшити.', 'Click a photo to enlarge.')}</p></div>
    <div class="gallery">${galleryItems.map(([n, cap]) => `<button type="button" class="rv" data-zoom="/img/${n}.webp" data-cap="${esc(cap)}">${img(n, cap, { sizes: '(max-width: 520px) 100vw, (max-width: 900px) 50vw, 33vw' })}</button>`).join('')}</div>
  </div>
</section>
<section class="sec">
  <div class="wrap split">
    <div class="a stack rv" style="--gap:18px"><p class="eyebrow">${T('Нормативна база', 'Standards')}</p><h2 class="h2">${T('Працюємо за власними ТУ', 'Made to our own specification')}</h2></div>
    <div class="b prose rv" style="--d:.1s"><p class="lead">${T('Нерафіновані олії холодного пресування VINOR виготовляємо за технічними умовами', 'VINOR unrefined cold-pressed oils are made to the technical specification')} ${TU} ${T('«Олії рослинні».', '“Vegetable Oils”.')}</p><p>${T('Умови зберігання та строк придатності кожного продукту зазначено на етикетці й у картці товару.', 'Storage conditions and shelf life for each product are stated on the label and on the product page.')}</p><p><a class="link" href="${u('/catalog/')}">${t.c.toCatalog}</a></p></div>
  </div>
</section>`,
  });

  /* ───────── Культура холодного віджиму ───────── */
  const cmpRows = [
    [T('Обробка', 'Processing'), T('Механічний віджим, без рафінації', 'Mechanical pressing, no refining'), T('Віджим і подальше очищення (рафінація)', 'Pressing followed by purification (refining)')],
    [T('Смак', 'Taste'), T('Виразний, характерний для культури', 'Distinct, typical of the crop'), T('Нейтральний', 'Neutral')],
    [T('Аромат', 'Aroma'), T('Насичений аромат насіння', 'A full aroma of the seed'), T('Майже без запаху', 'Almost odourless')],
    [T('Колір і вигляд', 'Colour and look'), T('Насичений колір, можливий природний осад', 'Deep colour, natural sediment possible'), T('Прозора, світла', 'Clear and light')],
    [T('Природні супутні речовини', 'Natural minor components'), T('Зберігається більша частина: токофероли, фітостероли, пігменти', 'Most are retained: tocopherols, phytosterols, pigments'), T('Частину видаляє очищення', 'Some are removed by purification')],
    [T('Нагрівання', 'Heating'), T('Краще додавати в готові страви', 'Best added to finished dishes'), T('Підходить для смаження й запікання', 'Suitable for frying and roasting')],
    [T('Найкраще для', 'Best for'), T('Салати, каші, соуси, заправки', 'Salads, porridge, sauces, dressings'), T('Смаження, фритюр, випічка', 'Frying, deep-frying, baking')],
    [T('Зберігання', 'Storage'), T('Чутлива до світла й тепла, коротший строк', 'Sensitive to light and heat, shorter shelf life'), T('Стабільніша, зберігається довше', 'More stable, keeps longer')],
  ];
  pages.push({
    key: 'cold', path: '/cold-pressed/', og: 'oil-stream-green',
    title: T('Культура холодного віджиму — чим нерафінована олія відрізняється від рафінованої', 'Cold-pressing culture — how unrefined oil differs from refined'),
    desc: T('Що таке холодний віджим, чим відрізняються віджим, екстракція та рафінація, що таке Омега-3, -6, -9, токофероли й фітостероли та як зберігати й використовувати олії.', 'What cold pressing is, how pressing, extraction and refining differ, what omega-3, -6 and -9, tocopherols and phytosterols are, and how to store and use oils.'),
    jsonld: [breadcrumbLd([[t.nav.cold]])],
    body: `${banner('oil-stream-green', T('Олія стікає з преса', 'Oil flowing from the press'), t.nav.cold, T('Чому одна олія пахне насінням, а інша — нічим. І чому обидві потрібні на кухні.', 'Why one oil smells of seed and another of nothing at all — and why a kitchen needs both.'), [[t.nav.cold]], T('Знання', 'Knowledge'))}
<section class="sec">
  <div class="wrap split split--top">
    <div class="a stack rv" style="--gap:18px"><p class="eyebrow">01</p><h2 class="h2">${T('Що таке холодний віджим', 'What cold pressing is')}</h2></div>
    <div class="b prose rv" style="--d:.1s">
      <p class="lead">${T('Холодний віджим — це механічний спосіб отримати олію: насіння стискають у пресі, і олія витікає під тиском. Насіння спеціально не нагрівають і не обробляють розчинниками.', 'Cold pressing is a mechanical way of obtaining oil: the seed is squeezed in a press and the oil runs out under pressure. The seed is not deliberately heated or treated with solvents.')}</p>
      <p>${T('Після віджиму олію відстоюють або фільтрують, щоб відділити частинки насіння. Усе інше — колір, аромат, смак — лишається таким, яким його дала культура.', 'After pressing, the oil is settled or filtered to separate seed particles. Everything else — colour, aroma, taste — stays as the crop gave it.')}</p>
    </div>
  </div>
</section>
<section class="sec white">
  <div class="wrap">
    <div class="sec-head"><div><p class="eyebrow">02</p><h2 class="h2">${T('Віджим, екстракція, рафінація', 'Pressing, extraction, refining')}</h2></div></div>
    <div class="grid3">
      ${[
        [T('Віджим', 'Pressing'), T('Олію відтискають механічно. Вихід менший, зате продукт зберігає характер насіння.', 'The oil is pressed out mechanically. The yield is lower, but the product keeps the character of the seed.')],
        [T('Екстракція', 'Extraction'), T('Олію вилучають із сировини розчинником, який потім видаляють. Спосіб дає більший вихід; таку олію зазвичай рафінують.', 'The oil is drawn out of the raw material with a solvent that is later removed. The yield is higher; such oil is usually refined.')],
        [T('Рафінація', 'Refining'), T('Низка етапів очищення: з олії прибирають речовини, що дають смак, запах, колір та осад. Результат — нейтральна прозора олія.', 'A series of purification steps that remove the substances giving taste, odour, colour and sediment. The result is a neutral, clear oil.')],
      ].map(([h, p], i) => `<div class="step rv" style="--d:${i * 0.08}s"><h3>${h}</h3><p>${p}</p></div>`).join('')}
    </div>
  </div>
</section>
<section class="sec">
  <div class="wrap">
    <div class="sec-head"><div><p class="eyebrow">03</p><h2 class="h2">${T('Нерафінована і рафінована: порівняння', 'Unrefined and refined: a comparison')}</h2><p class="lead">${T('Це не «хороша» і «погана» олії, а два інструменти для різних завдань.', 'These are not a “good” and a “bad” oil but two tools for different jobs.')}</p></div></div>
    <div class="tblwrap rv"><table class="cmp"><thead><tr><th scope="col"><span class="sr">${T('Показник', 'Aspect')}</span></th><th scope="col">${T('Нерафінована', 'Unrefined')}</th><th scope="col">${T('Рафінована', 'Refined')}</th></tr></thead><tbody>${cmpRows.map(([a, b, d]) => `<tr><th scope="row">${a}</th><td>${b}</td><td>${d}</td></tr>`).join('')}</tbody></table></div>
  </div>
</section>
<section class="sec olive grain">
  <div class="wrap">
    <div class="sec-head"><div><p class="eyebrow">04</p><h2 class="h2">${T('Що всередині олії', 'What is inside an oil')}</h2></div></div>
    <div class="grid3">
      ${[
        [T('Ненасичені жирні кислоти', 'Unsaturated fatty acids'), T('Основа рослинних олій. На відміну від насичених, мають подвійні зв’язки в молекулі, тому за кімнатної температури олія рідка.', 'The basis of vegetable oils. Unlike saturated fats, they have double bonds in the molecule, which is why oil is liquid at room temperature.')],
        ['Омега-3', T('Поліненасичені кислоти. У рослинних оліях це альфа-ліноленова кислота; найбільше її в лляній олії. Організм сам її не синтезує.', 'Polyunsaturated acids. In plant oils this is alpha-linolenic acid, most abundant in flaxseed oil. The body cannot make it itself.')],
        ['Омега-6', T('Поліненасичені кислоти, передусім лінолева. Переважає в соняшниковій, гарбузовій олії та олії чорного кмину. Теж незамінна.', 'Polyunsaturated acids, chiefly linoleic. It dominates in sunflower, pumpkin seed and black cumin oil. Also essential.')],
        ['Омега-9', T('Мононенасичена олеїнова кислота. Її чимало в кунжутній і соняшниковій оліях; вона стійкіша до окиснення.', 'Monounsaturated oleic acid. There is a good deal of it in sesame and sunflower oils; it is more resistant to oxidation.')],
        [T('Токофероли', 'Tocopherols'), T('Група сполук вітаміну Е — природні антиоксиданти насіння, які захищають олію від окиснення. Насіння соняшнику особливо багате на них.', 'The vitamin E group of compounds — the seed’s natural antioxidants that protect the oil from oxidation. Sunflower seed is particularly rich in them.')],
        [T('Фітостероли й інші сполуки', 'Phytosterols and other compounds'), T('Рослинні стероли, пігменти, лігнани кунжуту, ефірна фракція чорного кмину. Вони формують смак, колір і стійкість олії.', 'Plant sterols, pigments, sesame lignans, the essential fraction of black cumin. They shape the taste, colour and stability of the oil.')],
      ].map(([h, p], i) => `<div class="step rv" style="--d:${(i % 3) * 0.08}s"><h3>${h}</h3><p>${p}</p></div>`).join('')}
    </div>
    <p class="cap" style="margin-top:32px;max-width:80ch">${T('Вміст цих речовин залежить від сировини, врожаю та способу обробки. Ми не наводимо цифр, яких не підтверджено лабораторними дослідженнями нашої продукції. Матеріал має пізнавальний характер і не є медичною рекомендацією.', 'The content of these substances depends on the raw material, the harvest and the processing. We do not quote figures that have not been confirmed by laboratory tests of our products. This material is educational and is not medical advice.')}</p>
  </div>
</section>
<section class="sec">
  <div class="wrap grid2">
    <div class="stack rv" style="--gap:18px"><p class="eyebrow">05</p><h2 class="h2">${T('Нагрівання', 'Heating')}</h2><div class="prose"><p>${T('Що більше в олії поліненасичених кислот, то легше вона окиснюється при нагріванні. Тому лляну олію та олію чорного кмину не нагрівають узагалі, а гарбузову, кунжутну й нерафіновану соняшникову додають у готові страви.', 'The more polyunsaturated acids an oil contains, the more easily it oxidises when heated. So flaxseed and black cumin oil are not heated at all, while pumpkin seed, sesame and unrefined sunflower oil are added to finished dishes.')}</p><p>${T('Для смаження, запікання й фритюру беріть рафіновану олію: вона стабільніша й не дає стороннього присмаку.', 'For frying, roasting and deep-frying use refined oil: it is more stable and gives no off-taste.')}</p></div></div>
    <div class="stack rv" style="--gap:18px;--d:.1s"><p class="eyebrow">06</p><h2 class="h2">${T('Зберігання', 'Storage')}</h2><div class="prose"><ul><li>${T('Тримайте олію в темному прохолодному місці, подалі від плити й сонця.', 'Keep oil in a cool, dark place, away from the hob and sunlight.')}</li><li>${T('Щільно закривайте пляшку: кисень — головний ворог нерафінованої олії.', 'Close the bottle tightly: oxygen is the main enemy of unrefined oil.')}</li><li>${T('Лляну олію після відкриття зберігайте в холодильнику.', 'Keep flaxseed oil in the fridge after opening.')}</li><li>${T('Купуйте об’єм, який використаєте за розумний час. Для рідкого вживання зручні стіки.', 'Buy a volume you will use within a reasonable time. For occasional use, sachets are handy.')}</li><li>${T('Осад у нерафінованій олії — природне явище, а не ознака псування.', 'Sediment in unrefined oil is natural, not a sign of spoilage.')}</li></ul></div></div>
  </div>
</section>
<section class="sec sandbg">
  <div class="wrap split">
    <div class="a stack rv" style="--gap:16px"><h2 class="h2">${T('Яку олію для чого', 'Which oil for what')}</h2></div>
    <div class="b rv" style="--d:.1s"><dl class="spec">${[
      [T('Салати й заправки', 'Salads and dressings'), T('Нерафінована соняшникова, гарбузова, кунжутна, лляна', 'Unrefined sunflower, pumpkin seed, sesame, flaxseed')],
      [T('Каші, сир, йогурт', 'Porridge, cottage cheese, yoghurt'), T('Лляна, гарбузова', 'Flaxseed, pumpkin seed')],
      [T('Супи й гарячі страви (в тарілку)', 'Soups and hot dishes (in the bowl)'), T('Гарбузова, кунжутна', 'Pumpkin seed, sesame')],
      [T('Як приправа, краплями', 'As a seasoning, by the drop'), T('Чорного кмину', 'Black cumin')],
      [T('Смаження, запікання, випічка', 'Frying, roasting, baking'), T('Рафінована соняшникова', 'Refined sunflower')],
    ].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl><p style="margin-top:28px"><a class="btn" href="${u('/catalog/')}">${t.c.toCatalog}</a></p></div>
  </div>
</section>`,
  });

  /* ───────── Енциклопедія насіння ───────── */
  const prodBySeed = (id) => products.filter((p) => p.seed === id);
  pages.push({
    key: 'seeds', path: '/seeds/', og: 'seed-pumpkin',
    title: T('Енциклопедія насіння — соняшник, льон, гарбуз, кунжут, чорний кмин', 'Seed encyclopedia — sunflower, flax, pumpkin, sesame, black cumin'),
    desc: T('Інтерактивна енциклопедія насіння VINOR: походження, жирні кислоти, смак і аромат олії, кулінарні поєднання та зберігання.', 'The VINOR interactive seed encyclopedia: origin, fatty acids, the taste and aroma of the oil, culinary pairings and storage.'),
    jsonld: [breadcrumbLd([[t.nav.seeds]])],
    body: `<section class="sec dark seedx" id="seedx" style="padding-top:calc(var(--hdr) - 30px)">
  <div class="wrap">
    ${crumbs([[t.nav.seeds]])}
    <header class="page-head"><p class="eyebrow">${T('Від насінини до краплі', 'From seed to drop')}</p><h1 class="h1">${t.nav.seeds}</h1><p class="lead">${T('П’ять культур, з яких ми робимо олію. Оберіть насіння — і дізнайтеся, звідки воно, що в ньому особливого та з чим смакує його олія.', 'The five crops we make oil from. Pick a seed to learn where it comes from, what makes it special and what its oil goes well with.')}</p></header>
    <div class="seedtabs" role="tablist" aria-label="${t.nav.seeds}">${seeds.map((s, i) => `<button type="button" class="seedtab" role="tab" id="tab-${s.id}" aria-controls="${s.id}" aria-selected="${i === 0}" data-accent="${s.accent}"${i ? ' tabindex="-1"' : ''}>${L(s.name)}</button>`).join('')}</div>
    ${seeds.map((s, i) => `<article class="seedpanel${i === 0 ? ' in' : ''}" id="${s.id}" role="tabpanel" aria-labelledby="tab-${s.id}" style="--acc:${s.accent}"${i ? ' hidden' : ''}>
      <div>${s.image ? `<div class="frame frame--tall">${img(s.image, L(s.alt), { eager: i === 0 })}</div>` : `<div class="seedmono">${L(s.name)}</div>`}</div>
      <div class="seedpanel__txt">
        <p class="eyebrow" style="color:var(--acc)">${L(s.latin)}</p>
        <h2 class="h2">${L(s.name)}</h2>
        <p class="lead">${L(s.origin)}</p>
        <div class="facts">
          ${[[T('Природний склад насіння', 'What the seed contains'), s.seedComp], [T('Основні жирні кислоти олії', 'Main fatty acids of the oil'), s.acids], [T('Характерні сполуки', 'Characteristic compounds'), s.bio], [T('Особливості олії', 'About the oil'), s.oil], [T('Смак', 'Taste'), s.taste], [T('Аромат', 'Aroma'), s.aroma], [T('З чим поєднується', 'Pairs with'), s.pair], [T('Як використовувати', 'How to use'), s.use], [T('Зберігання', 'Storage'), s.store]].map(([k, v]) => `<div><h4>${k}</h4><p>${L(v)}</p></div>`).join('')}
        </div>
        <p>${prodBySeed(s.id).map((p) => `<a class="btn btn--gold btn--sm" style="margin:0 8px 8px 0" href="${u('/catalog/' + p.slug + '/')}">${L(p.name)}</a>`).join('')}</p>
      </div>
    </article>`).join('')}
    <p class="cap" style="margin-top:48px;max-width:80ch">${T('Властивості цільного насіння та олії різняться: клітковина, білок і більшість мінералів лишаються в макусі, а не переходять в олію. Матеріал має пізнавальний характер і не є медичною рекомендацією.', 'The properties of whole seed and of oil differ: fibre, protein and most minerals stay in the press cake rather than passing into the oil. This material is educational and is not medical advice.')}</p>
  </div>
</section>`,
  });

  /* ───────── Оптовим покупцям ───────── */
  pages.push({
    key: 'wholesale', path: '/wholesale/', og: 'prod-warehouse',
    title: T('Оптовим покупцям — олії VINOR для магазинів, мереж і HoReCa', 'Wholesale — VINOR oils for shops, chains and HoReCa'),
    desc: T('Співпраця з VINOR для дистриб’юторів, торговельних мереж, магазинів і закладів харчування. Надішліть комерційний запит — підготуємо пропозицію.', 'Working with VINOR for distributors, retail chains, shops and food-service businesses. Send a commercial request and we will prepare an offer.'),
    jsonld: [breadcrumbLd([[t.nav.wholesale]])],
    body: `${banner('prod-warehouse', T('Склад VINOR', 'VINOR warehouse'), t.nav.wholesale, T('Постачаємо олії власного виробництва бізнесу. Умови погоджуємо індивідуально — під ваш обсяг, тару та логістику.', 'We supply oils of our own production to businesses. Terms are agreed individually — for your volume, packaging and logistics.'), [[t.nav.wholesale]], 'B2B')}
<section class="sec">
  <div class="wrap">
    <div class="sec-head"><div><p class="eyebrow">${T('З ким працюємо', 'Who we work with')}</p><h2 class="h2">${T('Формат під ваш бізнес', 'A format for your business')}</h2></div></div>
    <div class="grid3">
      ${[
        [T('Дистриб’ютори', 'Distributors'), T('Лінійка олій у споживчій тарі та великих об’ємах.', 'A range of oils in consumer packaging and large volumes.')],
        [T('Торговельні мережі', 'Retail chains'), T('Продукція з маркуванням і штриховими кодами GS1 (у процесі присвоєння).', 'Labelled products with GS1 barcodes (assignment in progress).')],
        [T('Магазини', 'Shops'), T('Пляшки 200 мл – 1 л і стіки для прикасової зони.', '200 ml – 1 L bottles and sachets for the checkout area.')],
        [T('Заклади харчування', 'Food service'), T('Тара 5 і 10 л для кухні, порційні стіки для гостей.', '5 and 10 L containers for the kitchen, single-serve sachets for guests.')],
        [T('Міжнародні партнери', 'International partners'), T('Розглядаємо запити з-за кордону — напишіть, що вас цікавить.', 'We consider enquiries from abroad — tell us what you are interested in.')],
        [T('Інші оптові покупці', 'Other wholesale buyers'), T('Корпоративні подарунки, кейтеринг, власні проєкти — обговоримо.', 'Corporate gifts, catering, your own projects — let’s talk.')],
      ].map(([h, p], i) => `<div class="step rv" style="--d:${(i % 3) * 0.08}s"><h3>${h}</h3><p>${p}</p></div>`).join('')}
    </div>
  </div>
</section>
<section class="sec white" id="request">
  <div class="wrap split split--top">
    <div class="a stack rv" style="--gap:18px"><p class="eyebrow">${T('Комерційний запит', 'Commercial request')}</p><h2 class="h2">${T('Розкажіть, що вам потрібно', 'Tell us what you need')}</h2><p class="lead">${T('Ціни, мінімальні обсяги та умови постачання менеджер повідомить у відповідь на запит.', 'A manager will reply with prices, minimum volumes and supply terms.')}</p><p>${site.phone}<br>${site.phone2}<br><a href="mailto:${site.email}">${site.email}</a></p></div>
    <div class="b rv" style="--d:.1s">
      <form class="form" id="ws-form" novalidate>
        <div class="field"><label for="ws-company">${T('Назва компанії', 'Company name')} *</label><input id="ws-company" name="company" required autocomplete="organization" maxlength="160"></div>
        <div class="field"><label for="ws-name">${T('Контактна особа', 'Contact person')} *</label><input id="ws-name" name="name" required autocomplete="name" maxlength="120"></div>
        <div class="field"><label for="ws-phone">${t.req.phone} *</label><input id="ws-phone" name="phone" type="tel" required autocomplete="tel" maxlength="32"></div>
        <div class="field"><label for="ws-email">${t.req.email} *</label><input id="ws-email" name="email" type="email" required autocomplete="email" maxlength="160"></div>
        <div class="field"><label for="ws-country">${T('Країна', 'Country')}</label><input id="ws-country" name="country" autocomplete="country-name" maxlength="80" value="${T('Україна', '')}"></div>
        <div class="field"><label for="ws-product">${T('Вид продукції', 'Product')}</label><select id="ws-product" name="product"><option value="">${T('Оберіть', 'Select')}</option>${products.map((p) => `<option>${L(p.name)}</option>`).join('')}<option>${T('Кілька позицій', 'Several items')}</option></select></div>
        <div class="field"><label for="ws-volume">${T('Бажаний об’єм тари', 'Preferred container size')}</label><input id="ws-volume" name="volume" maxlength="80" placeholder="${T('напр. 5 л', 'e.g. 5 L')}"></div>
        <div class="field"><label for="ws-qty">${T('Необхідна кількість', 'Quantity needed')}</label><input id="ws-qty" name="quantity" maxlength="80"></div>
        <div class="field full"><label for="ws-comment">${T('Коментар', 'Comment')}</label><textarea id="ws-comment" name="comment" maxlength="2000"></textarea></div>
        <div class="hp" aria-hidden="true"><label>Website<input name="website" tabindex="-1" autocomplete="off"></label></div>
        <label class="check full"><input type="checkbox" name="agree" required> <span>${T('Погоджуюся з', 'I accept the')} <a href="${u('/privacy/')}" target="_blank" rel="noopener">${T('політикою конфіденційності', 'privacy policy')}</a></span></label>
        <p class="alert full" id="ws-err" role="alert" hidden></p>
        <p class="alert alert--ok full" id="ws-ok" role="status" hidden></p>
        <div class="full"><button class="btn" type="submit">${T('Надіслати запит', 'Send request')}</button></div>
      </form>
    </div>
  </div>
</section>`,
  });

  /* ───────── Контакти ───────── */
  const reqRows = [
    [t.req.name, L(site.companyFull)], [t.req.edrpou, site.edrpou], [t.req.addr, L(site.address)],
    [t.req.phone, `<a href="tel:${site.phoneHref}">${site.phone}</a><br><a href="tel:${site.phone2Href}">${site.phone2}</a>`], [t.req.email, `<a href="mailto:${site.email}">${site.email}</a>`],
    site.hours && [T('Графік роботи', 'Working hours'), L(site.hours)],
    [t.req.iban, site.iban], [t.req.bank, L(site.bank)],
  ].filter(Boolean);
  const reqTable = `<dl class="spec">${reqRows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
  pages.push({
    key: 'contacts', path: '/contacts/',
    title: T('Контакти VINOR — телефон, адреса, реквізити', 'VINOR contacts — phone, address, company details'),
    desc: T('Контакти ТОВ «ВІНОР»: телефон, електронна пошта, юридична та фактична адреса в Одесі, код ЄДРПОУ, банківські реквізити.', 'Contacts of VINOR LLC: phone, e-mail, registered and actual address in Odesa, EDRPOU code and bank details.'),
    jsonld: [breadcrumbLd([[t.nav.contacts]])],
    body: `${head(t.nav.contacts, T('Зателефонуйте або напишіть — відповімо на запитання про продукцію, замовлення та співпрацю.', 'Call or write to us — we will answer questions about products, orders and cooperation.'), [[t.nav.contacts]])}
<section class="sec--tight" style="padding-top:0">
  <div class="wrap split split--top">
    <div class="a stack rv" style="--gap:26px">
      <div><p class="eyebrow">${t.req.phone}</p><p class="h3" style="margin-top:8px"><a href="tel:${site.phoneHref}" style="text-decoration:none">${site.phone}</a></p><p class="h3" style="margin-top:6px"><a href="tel:${site.phone2Href}" style="text-decoration:none">${site.phone2}</a></p></div>
      <div><p class="eyebrow">${t.req.email}</p><p class="h3" style="margin-top:8px"><a href="mailto:${site.email}" style="text-decoration:none">${site.email}</a></p></div>
${site.showInstagram ? `<div><p class="eyebrow">Instagram</p><p class="h3" style="margin-top:8px"><a href="${site.instagram}" target="_blank" rel="noopener" style="text-decoration:none">${site.instagramName}</a></p></div>` : ''}
      <div><p class="eyebrow">${T('Адреса', 'Address')}</p><p style="margin-top:8px">${L(site.address)}</p></div>
      <p><a class="btn" href="${u('/wholesale/')}#request">${T('Оптовий запит', 'Wholesale request')}</a></p>
    </div>
    <div class="b rv" style="--d:.1s"><h2 class="h3" style="margin-bottom:20px">${T('Реквізити продавця', 'Seller details')}</h2>${reqTable}</div>
  </div>
</section>`,
  });

  /* ───────── Доставка ───────── */
  pages.push({
    key: 'delivery', path: '/delivery/',
    title: T('Доставка — VINOR', 'Delivery — VINOR'),
    desc: T('Умови доставки замовлень VINOR по Україні: способи, вартість за тарифами перевізника, строки відправлення та отримання.', 'Delivery terms for VINOR orders within Ukraine: methods, cost at the carrier’s rates, dispatch and collection.'),
    jsonld: [breadcrumbLd([[t.nav.delivery]])],
    body: `${head(t.nav.delivery, T('Доставляємо замовлення по Україні службою доставки.', 'We deliver orders within Ukraine by delivery service.'), [[t.nav.delivery]])}
<section class="sec--tight white"><div class="wrap prose">
  <h2>${T('Способи доставки', 'Delivery methods')}</h2>
  <ul><li>${T('«Нова пошта» — до відділення;', 'Nova Poshta — to a branch;')}</li><li>${T('«Нова пошта» — до поштомата;', 'Nova Poshta — to a parcel locker;')}</li><li>${T('«Нова пошта» — кур’єром за адресою;', 'Nova Poshta — by courier to an address;')}</li><li>${T('інший спосіб — за погодженням із менеджером.', 'another method — by agreement with a manager.')}</li></ul>
  <h2>${T('Вартість доставки', 'Delivery cost')}</h2>
  <p><strong>${T('Доставка не входить у вартість замовлення на сайті. Її оплачує покупець окремо, безпосередньо перевізнику під час отримання, за чинними тарифами перевізника.', 'Delivery is not included in the order total on the website. The buyer pays it separately, directly to the carrier on collection, at the carrier’s current rates.')}</strong></p>
  <p>${T('Вартість залежить від ваги, габаритів, оголошеної цінності та відстані. Розрахувати її можна на сайті перевізника. Для великих обсягів умови доставки обговорюємо індивідуально.', 'The cost depends on weight, dimensions, declared value and distance. You can calculate it on the carrier’s website. For large volumes, delivery terms are discussed individually.')}</p>
  <h2>${T('Строки', 'Timing')}</h2>
  <p>${T('Після підтвердження замовлення та оплати менеджер повідомляє дату відправлення й номер накладної. Строк доставки визначає перевізник.', 'Once the order and payment are confirmed, a manager tells you the dispatch date and the consignment number. The delivery time is set by the carrier.')}</p>
  <h2>${T('Отримання', 'Collection')}</h2>
  <ul><li>${T('Перевірте цілісність пакування й тари у присутності працівника перевізника.', 'Check that the packaging and containers are intact in the presence of the carrier’s staff.')}</li><li>${T('Якщо товар пошкоджено — складіть акт і одразу зв’яжіться з нами.', 'If the goods are damaged, draw up a report and contact us at once.')}</li></ul>
  <p>${T('Питання щодо повернення описано на сторінці', 'Returns are covered on the page')} <a href="${u('/returns/')}">${t.nav.returns}</a>.</p>
</div></section>`,
  });

  /* ───────── Оплата ───────── */
  pages.push({
    key: 'payment', path: '/payment/',
    title: T('Оплата — VINOR', 'Payment — VINOR'),
    desc: T('Способи оплати замовлень VINOR: банківською карткою онлайн через OTP Bank або Portmone та безготівково за рахунком. Оплата в гривні.', 'Payment methods for VINOR orders: bank card online via OTP Bank or Portmone and bank transfer by invoice. Payment is made in UAH.'),
    jsonld: [breadcrumbLd([[t.nav.payment]])],
    body: `${head(t.nav.payment, T('Усі ціни та розрахунки на сайті — в українській гривні (UAH).', 'All prices and settlements on the website are in Ukrainian hryvnia (UAH).'), [[t.nav.payment]])}
<section class="sec--tight white"><div class="wrap prose">
  <h2>${T('Банківською карткою онлайн', 'Bank card online')}</h2>
  <p>${T('Оплата карткою Visa, Mastercard або НПС «ПРОСТІР» на захищеній платіжній сторінці OTP Bank або Portmone — на ваш вибір під час оформлення. Після оформлення замовлення ви переходите на сторінку платіжного сервісу, вводите дані картки там і повертаєтеся на сайт із результатом оплати.', 'Payment by Visa, Mastercard or PROSTIR card on the secure OTP Bank or Portmone payment page — you choose when checking out. After placing the order you are taken to the payment service page, enter your card details there and return to the website with the payment result.')}</p>
  ${pays(true)}
  <ul><li>${T('Дані картки вводяться лише на стороні платіжного сервісу. Сайт VINOR їх не отримує й не зберігає.', 'Card details are entered only on the payment service side. The VINOR website neither receives nor stores them.')}</li><li>${T('Замовлення вважається оплаченим після підтвердження платежу платіжною системою.', 'An order is considered paid once the payment system has confirmed the payment.')}</li></ul>
  <p class="note" data-card-note>${T('Онлайн-оплата карткою стане доступною після завершення підключення еквайрингу. До того часу діє оплата за рахунком.', 'Online card payment will become available once the acquiring connection is completed. Until then, payment by invoice applies.')}</p>
  <h2>${T('Безготівково за рахунком', 'Bank transfer by invoice')}</h2>
  <p>${T('Для фізичних і юридичних осіб. Після оформлення замовлення менеджер надсилає рахунок на електронну пошту. Оплата — на поточний рахунок ТОВ «ВІНОР».', 'For individuals and legal entities. After you place an order, a manager e-mails the invoice. Payment is made to the current account of VINOR LLC.')}</p>
  <dl class="spec">${[[t.req.name, L(site.companyFull)], [t.req.edrpou, site.edrpou], [t.req.iban, site.iban], [t.req.bank, L(site.bank)]].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
  <h2>${T('Валюта', 'Currency')}</h2>
  <p>${T('Ціни в доларах США та євро, які можна ввімкнути перемикачем валюти, є орієнтовними й розраховані за офіційним курсом НБУ. Платіж завжди здійснюється в гривні; якщо ваша картка в іншій валюті, фактична сума списання залежить від курсу й комісій вашого банку.', 'Prices in US dollars and euros, which you can switch on with the currency selector, are approximate and calculated at the official NBU rate. Payment is always made in UAH; if your card is in another currency, the amount actually charged depends on your bank’s rate and fees.')}</p>
  <h2>${T('Доставка', 'Delivery')}</h2>
  <p>${T('Вартість доставки не входить у суму замовлення й оплачується окремо перевізнику.', 'The delivery cost is not included in the order total and is paid separately to the carrier.')} <a href="${u('/delivery/')}">${t.nav.delivery}</a></p>
  <h2>${T('Повернення коштів', 'Refunds')}</h2>
  <p>${T('Кошти повертаються тим самим способом, яким було здійснено оплату. Докладно —', 'Money is refunded by the same method used for payment. Details:')} <a href="${u('/returns/')}">${t.nav.returns}</a>.</p>
</div></section>`,
  });

  /* ───────── Юридичні сторінки (затверджені тексти без змін) ───────── */
  for (const [name, navKey] of [['returns', 'returns'], ['offer', 'offer'], ['privacy', 'privacy']]) {
    pages.push({
      key: 'legal', path: `/${name}/`,
      title: `${t.nav[navKey]} — VINOR`,
      desc: `${t.nav[navKey]} — ${L(site.company)}.`,
      jsonld: [breadcrumbLd([[t.nav[navKey]]])],
      body: `<div class="wrap">${crumbs([[t.nav[navKey]]])}</div><section class="sec--tight"><div class="wrap prose legal">${legal(name, lang)}</div></section>`,
    });
  }

  /* ───────── Кошик ───────── */
  pages.push({
    key: 'cart', path: '/cart/', noindex: true,
    title: `${t.nav.cart} — VINOR`, desc: t.nav.cart,
    body: `${head(t.nav.cart, '', [[t.nav.cart]])}
<section class="sec--tight" style="padding-top:0"><div class="wrap co">
  <div id="cart-lines" aria-live="polite"></div>
  <aside class="sum" id="cart-sum" hidden>
    <div class="sum__h"><h2>${T('Разом', 'Summary')}</h2>${cur()}</div>
    <dl><div><dt>${t.js.items}</dt><dd data-sum-items></dd></div><div><dt>${t.js.delivery}</dt><dd>${t.js.deliveryVal}</dd></div><div class="total"><dt>${t.js.total}</dt><dd data-sum-total></dd></div></dl>
    <small data-sum-cur></small>
    <small>${T('Доставка оплачується окремо перевізнику під час отримання.', 'Delivery is paid separately to the carrier on collection.')}</small>
    <a class="btn btn--gold" href="${u('/checkout/')}" data-to-checkout>${T('Оформити замовлення', 'Checkout')}</a>
    <a class="btn btn--ghost" href="${u('/catalog/')}">${T('Продовжити покупки', 'Continue shopping')}</a>
  </aside>
</div></section>`,
  });

  /* ───────── Оформлення замовлення ───────── */
  pages.push({
    key: 'checkout', path: '/checkout/', noindex: true,
    title: `${t.nav.checkout} — VINOR`, desc: t.nav.checkout,
    body: `${head(t.nav.checkout, T('Реєстрація не потрібна. Поля із зірочкою обов’язкові.', 'No account needed. Fields marked with an asterisk are required.'), [[t.nav.cart, '/cart/'], [t.nav.checkout]])}
<section class="sec--tight" style="padding-top:0"><div class="wrap co">
  <form id="co-form" class="stack" style="--gap:40px" novalidate>
    <fieldset class="stack" style="--gap:18px"><legend class="h3">1. ${T('Покупець', 'Customer')}</legend>
      <div class="opts" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr))"><label class="opt"><input type="radio" name="ctype" value="person" checked><div><b>${T('Фізична особа', 'Individual')}</b></div></label><label class="opt"><input type="radio" name="ctype" value="company"><div><b>${T('Юридична особа / ФОП', 'Legal entity')}</b><span>${T('оплата за рахунком', 'payment by invoice')}</span></div></label></div>
      <div class="form">
        <div class="field"><label for="f-first">${T('Ім’я', 'First name')} *</label><input id="f-first" name="firstName" required autocomplete="given-name" maxlength="80"></div>
        <div class="field"><label for="f-last">${T('Прізвище', 'Last name')} *</label><input id="f-last" name="lastName" required autocomplete="family-name" maxlength="80"></div>
        <div class="field"><label for="f-phone">${t.req.phone} *</label><input id="f-phone" name="phone" type="tel" required autocomplete="tel" maxlength="32" placeholder="+380"></div>
        <div class="field"><label for="f-email">${t.req.email} *</label><input id="f-email" name="email" type="email" required autocomplete="email" maxlength="160"></div>
        <div class="field" data-company hidden><label for="f-company">${T('Назва компанії', 'Company name')} *</label><input id="f-company" name="company" autocomplete="organization" maxlength="160"></div>
        <div class="field" data-company hidden><label for="f-edrpou">${T('Код ЄДРПОУ / РНОКПП', 'EDRPOU / tax code')} *</label><input id="f-edrpou" name="companyCode" inputmode="numeric" maxlength="12"></div>
      </div>
    </fieldset>
    <fieldset class="stack" style="--gap:18px"><legend class="h3">2. ${t.nav.delivery}</legend>
      <div class="opts">
        <label class="opt"><input type="radio" name="delivery" value="np_branch" checked><div><b>${T('«Нова пошта» — відділення', 'Nova Poshta — branch')}</b></div></label>
        <label class="opt"><input type="radio" name="delivery" value="np_locker"><div><b>${T('«Нова пошта» — поштомат', 'Nova Poshta — parcel locker')}</b></div></label>
        <label class="opt"><input type="radio" name="delivery" value="np_courier"><div><b>${T('«Нова пошта» — кур’єр за адресою', 'Nova Poshta — courier to address')}</b></div></label>
        <label class="opt"><input type="radio" name="delivery" value="other"><div><b>${T('Інший спосіб', 'Another method')}</b><span>${T('погодимо з менеджером', 'to be agreed with a manager')}</span></div></label>
      </div>
      <div class="form">
        <div class="field full"><label for="f-city">${T('Населений пункт', 'Town / city')} *</label><input id="f-city" name="city" required autocomplete="off" maxlength="160"><div class="suggest" id="city-sug" hidden></div></div>
        <div class="field full"><label for="f-point" data-point-label>${T('Відділення, поштомат або адреса', 'Branch, parcel locker or address')} *</label><input id="f-point" name="point" required autocomplete="off" maxlength="240"><div class="suggest" id="point-sug" hidden></div></div>
      </div>
      <p class="note">${T('Доставка оплачується окремо перевізнику під час отримання, за тарифами перевізника. У суму платежу на сайті вона не входить.', 'Delivery is paid separately to the carrier on collection, at the carrier’s rates. It is not included in the amount paid on the website.')}</p>
    </fieldset>
    <fieldset class="stack" style="--gap:18px"><legend class="h3">3. ${t.nav.payment}</legend>
      <div class="opts">
        <label class="opt" data-prov="upc"><input type="radio" name="payment" value="card-upc" disabled><div><b data-card-title>${t.js.st.card}</b><span data-card-hint>${T('Visa, Mastercard, ПРОСТІР. Стане доступною після підключення еквайрингу.', 'Visa, Mastercard, PROSTIR. Available once acquiring is connected.')}</span>${pays()}</div></label>
        <label class="opt" data-prov="portmone" hidden><input type="radio" name="payment" value="card-portmone" disabled><div><b data-card-title>${t.js.st.card}</b><span data-card-hint></span>${pays()}</div></label>
        <label class="opt"><input type="radio" name="payment" value="invoice" checked><div><b>${t.js.st.invoice}</b><span>${T('менеджер надішле рахунок на електронну пошту', 'a manager will e-mail you the invoice')}</span></div></label>
      </div>
    </fieldset>
    <fieldset class="stack" style="--gap:18px"><legend class="h3">4. ${T('Коментар', 'Comment')}</legend>
      <div class="field"><label for="f-comment" class="sr">${T('Коментар', 'Comment')}</label><textarea id="f-comment" name="comment" maxlength="1000" placeholder="${T('Побажання до замовлення (необов’язково)', 'Notes for your order (optional)')}"></textarea></div>
      <div class="hp" aria-hidden="true"><label>Website<input name="website" tabindex="-1" autocomplete="off"></label></div>
      <label class="check"><input type="checkbox" name="agree" id="f-agree" required> <span>${T('Я ознайомився(-лась) і погоджуюся з', 'I have read and accept the')} <a href="${u('/offer/')}" target="_blank" rel="noopener">${T('публічною офертою', 'public offer')}</a> ${T('та', 'and the')} <a href="${u('/privacy/')}" target="_blank" rel="noopener">${T('політикою конфіденційності', 'privacy policy')}</a>${T(' і даю згоду на обробку персональних даних для виконання замовлення.', ' and consent to the processing of my personal data to fulfil the order.')}</span></label>
    </fieldset>
    <p class="alert" id="co-err" role="alert" hidden></p>
  </form>
  <aside class="sum" id="co-sum">
    <div class="sum__h"><h2>${T('Ваше замовлення', 'Your order')}</h2>${cur()}</div>
    <ul class="mini" id="co-items"></ul>
    <dl><div><dt>${t.js.items}</dt><dd data-sum-items></dd></div><div><dt>${t.js.delivery}</dt><dd>${t.js.deliveryVal}</dd></div><div><dt>${t.js.st.method}</dt><dd data-sum-method></dd></div><div class="total"><dt>${t.js.totalUah}</dt><dd data-sum-total-uah></dd></div></dl>
    <small data-sum-cur></small>
    <small>${T('Оплата здійснюється в гривні (UAH). Якщо ваша картка в іншій валюті, сума списання залежить від курсу вашого банку.', 'Payment is made in UAH. If your card is in another currency, the amount charged depends on your bank’s rate.')}</small>
    <dl class="mini" id="co-recipient" hidden></dl>
    <button class="btn btn--gold" type="submit" form="co-form" id="co-submit">${t.js.submit}</button>
    <a class="btn btn--ghost" href="${u('/cart/')}">${T('Повернутися до кошика', 'Back to cart')}</a>
  </aside>
</div></section>`,
  });

  /* ───────── Результат замовлення та оплати ───────── */
  const statusShell = (key, path, title) => ({
    key, path, noindex: true, title: `${title} — VINOR`, desc: title,
    body: `<section class="sec"><div class="wrap"><div class="status" id="status" aria-live="polite"><div class="status__ico" data-st-ico>…</div><h1 class="h2" data-st-title>${t.js.st.loading}</h1><p class="lead" data-st-text style="margin-left:auto;margin-right:auto"></p><div class="sum" data-st-box hidden><p class="eyebrow" data-st-num></p><ul class="mini" data-st-items></ul><dl><div><dt>${t.js.delivery}</dt><dd>${t.js.deliveryVal}</dd></div><div><dt>${t.js.st.method}</dt><dd data-st-method></dd></div><div class="total"><dt>${t.js.totalUah}</dt><dd data-st-total></dd></div></dl><small data-st-note></small></div><p data-st-actions><a class="btn btn--ghost" href="${u('/')}">${t.js.st.home}</a></p><p class="cap">${site.phone} · <a href="mailto:${site.email}">${site.email}</a></p></div></div></section>`,
  });
  pages.push(statusShell('order', '/order/', T('Замовлення оформлено', 'Order placed')));
  pages.push(statusShell('payres', '/payment/result/', T('Результат оплати', 'Payment result')));

  return pages;
}
