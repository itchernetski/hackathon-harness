/**
 * Telegram-бот + маленький бэкенд на Cloudflare Worker.
 *
 *   POST /tg     вебхук Telegram
 *   POST /lead   приём заявок с сайта (пересылает в чат)
 *   GET  /       проверка, что Worker жив
 *
 * Секреты: npx wrangler secret put BOT_TOKEN
 * В код токен не писать никогда — репозиторий публичный.
 */

const api = (token, method) => `https://api.telegram.org/bot${token}/${method}`;

async function tg(env, method, payload) {
  const res = await fetch(api(env.BOT_TOKEN, method), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  // Telegram отвечает 200 даже на логические ошибки — смотреть надо на ok.
  if (!data.ok) console.error(method, 'failed:', data.description);
  return data;
}

const send = (env, chatId, text, extra = {}) =>
  tg(env, 'sendMessage', { chat_id: chatId, text, parse_mode: 'HTML', ...extra });

// ─────────────────────────────────────────────────────────
// ЗДЕСЬ ТВОЙ БОТ.
async function handleUpdate(update, env) {
  // Нажатие на inline-кнопку.
  if (update.callback_query) {
    const q = update.callback_query;
    // Ответить обязательно, иначе у человека висит часик на кнопке.
    await tg(env, 'answerCallbackQuery', { callback_query_id: q.id });
    await send(env, q.message.chat.id, `Нажали: <b>${q.data}</b>`);
    return;
  }

  const msg = update.message;
  if (!msg?.text) return;              // стикеры, фото и прочее пока игнорируем
  const chatId = msg.chat.id;
  const text = msg.text.trim();

  if (text.startsWith('/start')) {
    await send(env, chatId, 'Привет! Пришлите число, и я его удвою.', {
      reply_markup: {
        inline_keyboard: [[{ text: 'Как это работает', callback_data: 'how' }]],
      },
    });
    return;
  }

  const n = Number.parseFloat(text.replace(/\s/g, '').replace(',', '.'));
  if (Number.isFinite(n)) {
    await send(env, chatId, `Ответ: <b>${n * 2}</b>`);
    return;
  }

  await send(env, chatId, 'Не понял. Пришлите число или нажмите /start');
}
// ─────────────────────────────────────────────────────────

const cors = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'POST, OPTIONS',
  'access-control-allow-headers': 'content-type',
};

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...cors },
  });

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);

    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });

    // Вебхук Telegram.
    if (pathname === '/tg' && request.method === 'POST') {
      // Если при setWebhook передавали secret_token — проверяем его.
      // Без этого любой, кто узнает URL, может слать боту фальшивые апдейты.
      if (env.WEBHOOK_SECRET &&
          request.headers.get('x-telegram-bot-api-secret-token') !== env.WEBHOOK_SECRET) {
        return new Response('forbidden', { status: 403 });
      }
      try {
        await handleUpdate(await request.json(), env);
      } catch (err) {
        // Всегда 200: на 4xx/5xx Telegram будет ретраить один и тот же апдейт по кругу.
        console.error('handleUpdate:', err.stack || err);
      }
      return new Response('ok');
    }

    // Заявка с сайта: fetch('<worker>/lead', {method:'POST', body: JSON.stringify({...})})
    if (pathname === '/lead' && request.method === 'POST') {
      if (!env.OWNER_CHAT_ID) return json({ ok: false, error: 'OWNER_CHAT_ID not set' }, 500);
      let lead;
      try {
        lead = await request.json();
      } catch {
        return json({ ok: false, error: 'bad json' }, 400);
      }
      const lines = Object.entries(lead)
        .slice(0, 20)
        .map(([k, v]) => `<b>${escapeHtml(k)}:</b> ${escapeHtml(String(v)).slice(0, 500)}`);
      await send(env, env.OWNER_CHAT_ID, `🔔 Новая заявка\n\n${lines.join('\n')}`);
      return json({ ok: true });
    }

    if (pathname === '/') return new Response('worker is alive');
    return new Response('not found', { status: 404 });
  },
};

// Заявку присылает кто угодно из браузера — экранируем, иначе чужой HTML сломает сообщение.
function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
