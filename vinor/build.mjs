// Збірка статичного сайту VINOR: node build.mjs → dist/
// Без залежностей. Дані — src/catalog.mjs, src/site.mjs; сторінки — src/pages.mjs.
import { mkdirSync, writeFileSync, cpSync, rmSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { site } from './src/site.mjs';
import { WHOLESALE_MIN_ML, products, variantIndex, isPurchasable, publishedVariants, IMAGE_BG, imageFit } from './src/catalog.mjs';
import { ui } from './src/ui.mjs';
import { buildPages } from './src/pages.mjs';

import { applySettings } from './src/settings.mjs';

// Налаштування з адмінки (ціни, наявність, контакти тощо) читаються з бази перед збиранням сторінок.
// Якщо база налаштована, але недоступна — збірка зупиняється (на сайті лишається попередня версія),
// щоб ціни не відкотилися до значень із коду. Локально, без змінних середовища, беруться значення з коду.
let SETTINGS = {};
{
  const e = process.env;
  if (e.SUPABASE_URL && e.SUPABASE_KEY && e.VINOR_DB_SECRET) {
    const r = await fetch(`${e.SUPABASE_URL}/rest/v1/rpc/vinor_settings_get`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: e.SUPABASE_KEY, Authorization: `Bearer ${e.SUPABASE_KEY}` }, body: JSON.stringify({ p_secret: e.VINOR_DB_SECRET }), signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw new Error(`Cannot load admin settings: ${r.status}`);
    SETTINGS = (await r.json()) || {};
    console.log(`Admin settings: version ${SETTINGS.v || 0}`);
  } else console.log('Admin settings: database is not configured, using values from code');
  applySettings(SETTINGS);
}

const root = dirname(fileURLToPath(import.meta.url));
const out = join(root, 'dist');
const dims = JSON.parse(readFileSync(join(root, 'src/images.json'), 'utf8'));
const LANGS = ['uk', 'en'];

export const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function ctxFor(lang) {
  const t = ui[lang];
  const u = (p) => (lang === 'uk' ? p : '/en' + p);
  const L = (o) => (o && typeof o === 'object' && 'uk' in o ? o[lang] : o);
  const img = (name, alt, { cls = '', sizes = '(max-width: 900px) 100vw, 50vw', eager = false } = {}) => {
    const d = dims[name];
    if (!d) throw new Error('No image: ' + name);
    return `<img src="/img/${name}-sm.webp" srcset="/img/${name}-sm.webp 640w, /img/${name}.webp ${d[0]}w" sizes="${sizes}" width="${d[0]}" height="${d[1]}" alt="${esc(alt)}"${cls ? ` class="${cls}"` : ''}${eager ? ' fetchpriority="high"' : ' loading="lazy" decoding="async"'}>`;
  };
  const pimg = (name) => (name === 'sticks' ? `sticks-${lang}` : name);
  const moneyNum = (n, loc) => n.toLocaleString(loc, { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });
  const money = (n) => (lang === 'uk' ? `${moneyNum(n, 'uk-UA')} грн` : `UAH ${moneyNum(n, 'en-US')}`);
  const CUR = [['UAH', '₴', lang === 'uk' ? 'Гривня' : 'Hryvnia'], ['USD', '$', lang === 'uk' ? 'Долар США' : 'US dollar'], ['EUR', '€', lang === 'uk' ? 'Євро' : 'Euro']];
  const cur = (cls = 'curx') => `<div class="${cls}" role="group" aria-label="${t.a11y.currency}">${CUR.map(([x, sym, name]) => `<button type="button" data-cur="${x}" aria-pressed="${x === 'UAH'}" aria-label="${name}" title="${name}">${sym}</button>`).join('')}</div>`;
  // Логотипи платіжних систем — файли, надані замовником; показуються без зміни кольорів і пропорцій, на білій підкладці.
  const pays = (withPortmone = false) => `<p class="pays" aria-label="${t.footer.paysAria}"><span><img src="/img/pay-visa.png" width="527" height="211" alt="Visa" loading="lazy"></span><span><img src="/img/pay-mastercard.png" width="304" height="244" alt="Mastercard" loading="lazy"></span><span><img src="/img/pay-prostir.png" width="759" height="208" alt="${lang === 'uk' ? 'ПРОСТІР' : 'PROSTIR'}" loading="lazy"></span>${withPortmone ? '<span class="pays__pm"><img src="/img/pay-portmone.png" width="430" height="430" alt="Portmone" loading="lazy"></span>' : ''}</p>`;
  return { lang, t, u, L, img, pimg, money, esc, site, products, dims, cur, pays };
}

function layout(c, p) {
  const { lang, t, u, L } = c;
  const other = lang === 'uk' ? 'en' : 'uk';
  const pathUk = p.path, pathEn = '/en' + p.path;
  const self = site.origin + (lang === 'uk' ? pathUk : pathEn);
  const nav = [
    ['/', t.nav.home], ['/catalog/', t.nav.catalog], ['/wholesale/', t.nav.wholesale], ['/export/', t.nav.export],
    ['/offers/', t.nav.offers], ['/about/', t.nav.about], ['/delivery/', t.nav.deliveryPay], ['/contacts/', t.nav.contacts],
  ];
  const cur1 = (h) => (p.path === h || (h !== '/' && p.path.startsWith(h)) || (h === '/delivery/' && p.path === '/payment/') ? ' aria-current="page"' : '');
  // У мобільному меню додатково доступні розділи про виробництво.
  const drawerNav = [...nav.slice(0, 6), ['/production/', t.nav.production], ['/cold-pressed/', t.nav.cold], ['/seeds/', t.nav.seeds], ...nav.slice(6)].map(([h, n]) => `<a href="${u(h)}"${cur1(h)}>${n}</a>`).join('');
  const navHtml = nav.map(([h, n]) => `<a href="${u(h)}"${cur1(h)}>${n}</a>`).join('');
  const langSeg = `<div class="seg seg--lang" role="group" aria-label="${t.a11y.lang}"><a href="${pathUk}" hreflang="uk" data-lang="uk"${lang === 'uk' ? ' aria-current="true"' : ''}>UA</a><a href="${pathEn}" hreflang="en" data-lang="en"${lang === 'en' ? ' aria-current="true"' : ''}>EN</a></div>`;
  const curSeg = c.cur('seg seg--cur');
  const org = {
    '@context': 'https://schema.org', '@type': 'Organization', name: 'VINOR', legalName: L(site.companyFull), url: site.origin,
    email: site.email, sameAs: site.showInstagram ? [site.instagram] : undefined, telephone: [site.phoneHref, site.phone2Href], taxID: site.edrpou,
    address: { '@type': 'PostalAddress', streetAddress: lang === 'uk' ? 'вул. Перлинна, 21' : '21 Perlynna Street', addressLocality: lang === 'uk' ? 'Одеса' : 'Odesa', postalCode: '65000', addressCountry: 'UA' },
  };
  const ld = [org, ...(p.jsonld || [])].map((j) => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, '\\u003c')}</script>`).join('\n');
  const ogImg = site.origin + '/img/' + (p.og || `hero-final-${lang}`) + '.webp';
  return `<!DOCTYPE html>
<html lang="${lang}" class="no-js">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(p.title)}</title>
<meta name="description" content="${esc(p.desc)}">
${p.noindex ? '<meta name="robots" content="noindex, nofollow">' : `<link rel="canonical" href="${self}">
<link rel="alternate" hreflang="uk" href="${site.origin + pathUk}">
<link rel="alternate" hreflang="en" href="${site.origin + pathEn}">
<link rel="alternate" hreflang="x-default" href="${site.origin + pathUk}">`}
<meta property="og:type" content="${p.ogType || 'website'}">
<meta property="og:site_name" content="VINOR">
<meta property="og:title" content="${esc(p.title)}">
<meta property="og:description" content="${esc(p.desc)}">
<meta property="og:url" content="${self}">
<meta property="og:image" content="${ogImg}">
<meta property="og:locale" content="${lang === 'uk' ? 'uk_UA' : 'en_GB'}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#10110F">
${site.analytics.gsc ? `<meta name="google-site-verification" content="${esc(site.analytics.gsc)}">` : ''}
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500;600&family=Manrope:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/css/site.css?v=${BUILD}">
<script>document.documentElement.classList.remove('no-js')</script>
${ld}
</head>
<body data-page="${p.key}" data-lang="${lang}">
<a class="skip" href="#main">${t.a11y.skip}</a>
<div class="topbar${p.over ? ' topbar--over' : ''}"><div class="wrap topbar__in"><span class="topbar__c"><a href="tel:${site.phoneHref}">${site.phone}</a><a href="mailto:${site.email}" class="topbar__mail">${site.email}</a></span><span class="topbar__r">${langSeg}${curSeg}</span></div></div>
<header class="hdr${p.over ? ' hdr--over' : ''}" id="hdr">
  <div class="wrap hdr__in">
    <a class="logo" href="${u('/')}" aria-label="VINOR — ${t.nav.home}">VINOR</a>
    <nav class="nav" aria-label="${t.a11y.mainNav}">${navHtml}</nav>
    <div class="tools">
      <button class="icon-btn" type="button" data-search-open aria-label="${t.a11y.search}"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg></button>
      <a class="icon-btn" href="${u('/cart/')}" aria-label="${t.nav.cart}" id="cart-link"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l-1.2 11.5H6.2L5 8z"/><path d="M9 8V6.5a3 3 0 016 0V8"/></svg><span class="badge" data-cart-count hidden>0</span></a>
      <button class="icon-btn burger" type="button" data-menu-open aria-label="${t.a11y.menu}" aria-expanded="false" aria-controls="drawer"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h16M4 16h16"/></svg></button>
    </div>
  </div>
</header>
<div class="drawer" id="drawer" aria-hidden="true">
  <div class="drawer__top"><a class="logo" href="${u('/')}">VINOR</a><button class="icon-btn" type="button" data-menu-close aria-label="${t.a11y.close}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
  <nav aria-label="${t.a11y.mainNav}">${drawerNav}</nav>
  <p><a href="tel:${site.phoneHref}">${site.phone}</a><br><a href="tel:${site.phone2Href}">${site.phone2}</a><br><a href="mailto:${site.email}">${site.email}</a>${site.showInstagram ? `<br><a href="${site.instagram}" target="_blank" rel="noopener">Instagram ${site.instagramName}</a>` : ''}</p>
</div>
<div class="search" id="search" role="dialog" aria-modal="true" aria-label="${t.a11y.search}">
  <div class="search__box"><label class="sr" for="search-q">${t.a11y.search}</label><input id="search-q" type="search" placeholder="${t.search.ph}" autocomplete="off"><div class="search__res" id="search-res" aria-live="polite"></div></div>
</div>
<main id="main">
${p.body}
</main>
<footer class="ftr">
  <div class="wrap">
    <div class="ftr__grid">
      <div>
        <a class="logo" href="${u('/')}">VINOR</a>
        <p>${t.footer.tagline}</p>
        <div style="margin-top:18px">${c.pays(true)}</div>
      </div>
      <div>
        <h2>${t.footer.shop}</h2>
        <ul>${[['/catalog/', t.nav.catalog], ['/catalog/oil-sticks/', t.footer.sticks], ['/wholesale/', t.nav.wholesale], ['/export/', t.nav.export], ['/offers/', t.nav.offers], ['/production/', t.nav.production], ['/cold-pressed/', t.nav.cold], ['/seeds/', t.nav.seeds], ['/about/', t.nav.about]].map(([h, n]) => `<li><a href="${u(h)}">${n}</a></li>`).join('')}</ul>
      </div>
      <div>
        <h2>${t.footer.info}</h2>
        <ul>${[['/delivery/', t.nav.delivery], ['/payment/', t.nav.payment], ['/returns/', t.nav.returns], ['/offer/', t.nav.offer], ['/privacy/', t.nav.privacy], ['/contacts/', t.nav.contacts]].map(([h, n]) => `<li><a href="${u(h)}">${n}</a></li>`).join('')}</ul>
      </div>
      <div>
        <h2>${t.footer.legal}</h2>
        <ul>
          <li>${L(site.companyFull)}</li>
          <li>${t.req.edrpou}: ${site.edrpou}</li>
          <li>${t.req.addr}: ${L(site.address)}</li>
          <li><a href="tel:${site.phoneHref}">${site.phone}</a></li>
          <li><a href="tel:${site.phone2Href}">${site.phone2}</a></li>
          <li><a href="mailto:${site.email}">${site.email}</a></li>
          ${site.showInstagram ? `<li><a href="${site.instagram}" target="_blank" rel="noopener">Instagram ${site.instagramName}</a></li>` : ''}
        </ul>
      </div>
    </div>
    <div class="ftr__bot"><span>© 2026 ${L(site.company)}. ${t.footer.rights}</span><span>${t.footer.made}</span></div>
  </div>
</footer>
<div class="toast" id="toast" role="status" aria-live="polite"></div>
<div class="ripples" id="ripples" aria-hidden="true"></div>
<dialog class="lightbox" id="lightbox"><form method="dialog"><button aria-label="${t.a11y.close}">×</button></form><img alt=""><p></p></dialog>
<script src="/js/catalog.${lang}.js?v=${BUILD}" defer></script>
<script src="/js/app.js?v=${BUILD}" defer></script>
</body>
</html>`;
}

const BUILD = Date.now().toString(36);
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(join(root, 'static'), out, { recursive: true });

const urls = [];
for (const lang of LANGS) {
  const c = ctxFor(lang);
  for (const p of buildPages(c)) {
    const rel = (lang === 'uk' ? '' : '/en') + p.path;
    const file = join(out, rel, 'index.html');
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, layout(c, p));
    if (!p.noindex) urls.push({ lang, path: p.path });
  }
  // Дані каталогу й тексти для клієнтського JS
  const idx = variantIndex();
  const variants = {};
  for (const [id, v] of Object.entries(idx)) {
    if (!v.published) continue;
    variants[id] = {
      n: c.L(v.productName), l: c.L(v.label), p: v.price, w: typeof v.wholesale === 'number' ? v.wholesale : null, ok: isPurchasable(v), av: v.available, sku: v.sku,
      img: '/img/' + c.pimg(v.image) + '-sm.webp', url: c.u('/catalog/' + v.slug + '/'), pid: v.productId, vol: v.volMl, big: v.img ? c.pimg(v.img) : '', bg: v.img ? IMAGE_BG[v.img] || '' : '', fit: v.img ? imageFit(v.img) : '',
    };
  }
  const search = products.map((p) => ({ n: c.L(p.name), s: c.L(p.short), url: c.u('/catalog/' + p.slug + '/'), from: Math.min(...publishedVariants(p).filter((v) => v.price).map((v) => v.price), Infinity) }));
  const VN = { lang, base: lang === 'uk' ? '' : '/en', wsMl: WHOLESALE_MIN_ML, variants, search, t: ui[lang].js, analytics: site.analytics, email: site.email, phone: site.phone };
  mkdirSync(join(out, 'js'), { recursive: true });
  writeFileSync(join(out, 'js', `catalog.${lang}.js`), 'window.VN=' + JSON.stringify(VN) + ';');
}

// Товарний фід Google Merchant Center: будується з каталогу під час кожної збірки.
// У фід потрапляють лише опубліковані позиції з ціною. GTIN додається, щойно його вписано в каталог (поле gtin варіанта).
{
  const c = ctxFor('uk');
  const x = (v) => String(v ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[ch]));
  const idx = variantIndex();
  const measure = (ml) => (ml >= 1000 ? `${ml / 1000} l` : `${ml} ml`);
  const items = [];
  for (const p of products) {
    for (const pv of publishedVariants(p)) {
      const v = idx[pv.id];
      if (typeof v.price !== 'number') continue;
      const desc = [c.L(p.desc), p.uses && c.L(p.uses), `Склад: ${c.L(p.composition)}`, `Спосіб виробництва: ${c.L(p.method)}`, `Об’єм: ${c.L(v.label)}. Тара: ${c.L(v.container)}.`, `Виробник: ${c.L(site.company)}, Україна.`].filter(Boolean).join(' ');
      const image = c.pimg(v.feedImage);
      const extra = [...new Set(p.images.map(c.pimg))].filter((i) => i !== image).slice(0, 5);
      items.push(`<item>
<g:id>${x(v.sku)}</g:id>
<g:item_group_id>${x('VN-' + p.id.toUpperCase())}</g:item_group_id>
<g:title>${x(v.feedTitle.slice(0, 150))}</g:title>
<g:description>${x(desc.slice(0, 5000))}</g:description>
<g:link>${x(site.origin + '/catalog/' + p.slug + '/?v=' + encodeURIComponent(v.id))}</g:link>
<g:image_link>${x(site.origin + '/img/' + image + '.webp')}</g:image_link>
${extra.map((i) => `<g:additional_image_link>${x(site.origin + '/img/' + i + '.webp')}</g:additional_image_link>`).join('\n')}
<g:availability>${v.available ? 'in_stock' : 'out_of_stock'}</g:availability>
<g:price>${v.price.toFixed(2)} UAH</g:price>
<g:brand>VINOR</g:brand>
${v.gtin ? `<g:gtin>${x(v.gtin)}</g:gtin>` : '<g:identifier_exists>no</g:identifier_exists>'}
<g:condition>new</g:condition>
<g:google_product_category>Food, Beverages &amp; Tobacco &gt; Food Items &gt; Cooking &amp; Baking Ingredients &gt; Cooking Oils</g:google_product_category>
<g:product_type>${x(p.isSticks ? 'Олії > Олії у стіках' : p.processing === 'refined' ? 'Олії > Рафіновані олії' : 'Олії > Нерафіновані олії холодного віджиму')}</g:product_type>
<g:size>${x(c.L(v.label))}</g:size>
${v.id === 'set' ? '' : `<g:unit_pricing_measure>${measure(v.volMl)}</g:unit_pricing_measure>\n<g:unit_pricing_base_measure>${v.volMl >= 1000 ? '1 l' : '100 ml'}</g:unit_pricing_base_measure>`}
</item>`.replace(/\n{2,}/g, '\n'));
    }
  }
  mkdirSync(join(out, 'feed'), { recursive: true });
  writeFileSync(join(out, 'feed', 'google.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
<channel>
<title>VINOR — олії власного виробництва</title>
<link>${site.origin}/</link>
<description>Товарний фід VINOR для Google Merchant Center. Країна: Україна, мова: українська, валюта: UAH.</description>
${items.join('\n')}
</channel>
</rss>
`);
  console.log(`Merchant feed: ${items.length} items`);
}

// Версія налаштувань, з якою зібрано сайт: адмінка звіряє її, щоб показати, чи зміни вже на сайті.
writeFileSync(join(out, 'version.json'), JSON.stringify({ v: SETTINGS.v || 0, built: new Date().toISOString() }));

// sitemap.xml і robots.txt
const paths = [...new Set(urls.map((x) => x.path))];
const sm = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${paths.flatMap((p) => ['', '/en'].map((pre) => `<url><loc>${site.origin}${pre}${p}</loc><xhtml:link rel="alternate" hreflang="uk" href="${site.origin}${p}"/><xhtml:link rel="alternate" hreflang="en" href="${site.origin}/en${p}"/></url>`)).join('\n')}
</urlset>`;
writeFileSync(join(out, 'sitemap.xml'), sm);
writeFileSync(join(out, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /admin/\nDisallow: /cart/\nDisallow: /checkout/\nDisallow: /order/\nDisallow: /payment/result/\nDisallow: /en/cart/\nDisallow: /en/checkout/\nDisallow: /en/order/\nDisallow: /en/payment/result/\n\nSitemap: ${site.origin}/sitemap.xml\n`);
console.log(`VINOR build: ${urls.length} indexable pages, ${paths.length} paths × 2 languages → dist/`);
