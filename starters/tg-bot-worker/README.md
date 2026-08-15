# Стартер: Telegram-бот на Cloudflare Worker

Бот и маленький бэкенд без своего сервера. Бесплатно, деплой одной командой, секреты не утекают.

Это единственное место в харнессе, где вообще можно хранить ключи. GitHub Pages раздаёт статику — всё, что туда попало, публично.

## Запуск

```bash
npm install
npx wrangler login                    # откроется браузер
npx wrangler secret put BOT_TOKEN     # токен от @BotFather, вводится вслепую
npx wrangler deploy
```

В конце напечатается адрес вида `https://my-bot.<аккаунт>.workers.dev`.

Подписать бота на вебхук:

```bash
curl "https://api.telegram.org/bot<ТОКЕН>/setWebhook?url=https://my-bot.<аккаунт>.workers.dev/tg"
curl "https://api.telegram.org/bot<ТОКЕН>/getWebhookInfo"     # проверить last_error_message
```

Напиши боту `/start`. Ответ должен прийти за секунду.

## Маршруты

| Маршрут | Зачем |
|---|---|
| `POST /tg` | вебхук Telegram |
| `POST /lead` | заявка с сайта → сообщение тебе в чат |
| `GET /` | проверка, что Worker жив |

## Приём заявок с сайта

Для этого бот как продукт не нужен — Worker работает просто как бэкенд формы.

1. Узнай свой `chat_id`: напиши боту, открой `https://api.telegram.org/bot<ТОКЕН>/getUpdates`, возьми `message.chat.id`.
2. Впиши его в `wrangler.toml` → `OWNER_CHAT_ID`, снова `npx wrangler deploy`.
3. С сайта:

```js
await fetch('https://my-bot.<аккаунт>.workers.dev/lead', {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ email: 'a@b.ru', продукт: 'Тариф Про', цена: '990 ₽' }),
});
```

Всё, что передашь в объекте, придёт в чат отдельными строками.

## Где писать свой код

`src/worker.js`, функция `handleUpdate` между линиями-разделителями. Отправка сообщений, кнопки и разбор апдейтов уже готовы.

## Отладка

```bash
npx wrangler tail     # логи в реальном времени, пиши боту и смотри
```

Частые грабли — в скилле `tg-bot` (`.claude/skills/tg-bot/SKILL.md`), раздел «Что ломается».

## Состояние диалога

Worker живёт от запроса до запроса: глобальная переменная между сообщениями не переживает. Если очень нужно помнить состояние — KV. Но за день дешевле спроектировать так, чтобы память была не нужна: одна команда — один ответ.
