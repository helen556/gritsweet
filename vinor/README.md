# VINOR — інтернет-магазин (vinortrade.com)

Багатосторінковий двомовний (UA/EN) сайт українського виробника олій VINOR.

## Як це влаштовано

- **Збірка без залежностей:** `node build.mjs` → `dist/`. Vercel: Root Directory = `vinor`, решту бере з `vercel.json`.
- **Каталог — один файл:** `src/catalog.mjs` (товари, об'єми, артикули, ціни в UAH, наявність, публікація). З нього будуються сторінки, кошик і серверна перевірка цін.
- **Реквізити та ID аналітики:** `src/site.mjs`. **Тексти інтерфейсу:** `src/ui.mjs`. **Сторінки:** `src/pages.mjs`. **Енциклопедія насіння:** `src/seeds.mjs`.
- **Юридичні тексти** (оферта, конфіденційність, повернення): `src/legal/*.html` — вставляються без змін.
- **Статика:** `static/` (CSS, JS, фото WebP, відео).
- **Сервер:** `api/` — Vercel Functions: замовлення, статус, оптові запити, курс НБУ, «Нова пошта», Portmone.
- **База:** `db/schema.sql` (Supabase). Таблиці закриті RLS, доступ лише через функції із серверним секретом.

## Змінні середовища (Vercel → Settings → Environment Variables)

| Змінна | Для чого |
|---|---|
| `SUPABASE_URL`, `SUPABASE_KEY`, `VINOR_DB_SECRET` | збереження замовлень і запитів |
| `PORTMONE_PAYEE_ID`, `PORTMONE_LOGIN`, `PORTMONE_PASSWORD`, `PORTMONE_KEY` | оплата карткою через Portmone |
| `UPC_MODE` (`test` або `live`), `UPC_MERCHANT_ID`, `UPC_TERMINAL_ID`, `UPC_PRIVATE_KEY` (приватний ключ мерчанта, PEM або base64), `UPC_GATEWAY_CERT` (сертифікат сервера UPC для обраного режиму), необов’язково `UPC_WALLETS=1` (показувати Apple Pay і Google Pay — лише після підтвердження банком), `UPC_SIGN_ALGO` (`sha1`/`sha256`/`sha512`) | оплата карткою через OTP Bank / UPC eCommerce Connect. Без повного набору оплата карткою вимкнена. У кабінеті мерчанта: SUCCESS_URL `/api/upc-success`, FAILURE_URL `/api/upc-failure`, NOTIFY_URL `/api/upc-notify` |
| `NP_API_KEY` | підказки міст і відділень «Нової пошти» |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | сповіщення менеджеру про замовлення |
| `RESEND_API_KEY`, `MAIL_FROM` | лист-підтвердження покупцеві |

Без відповідних змінних функція чесно вимикається: оплата карткою недоступна, підказки не показуються тощо.

## Як змінити ціну чи додати товар

Відкрити `src/catalog.mjs`, змінити `price` / `available` / `published` або додати варіант. `price: null` означає «ціна уточнюється» — купити не можна.
