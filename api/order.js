const s = (v, max) => String(v ?? '').trim().slice(0, max);
const json = (o, status = 200) =>
  new Response(JSON.stringify(o), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });

export async function onRequestPost({ request, env }) {
  let d;
  try {
    d = await request.json();
  } catch {
    return json({ ok: false, error: 'bad_json' }, 400);
  }
  if (d.website) return json({ ok: true });

  const items = Array.isArray(d.items) ? d.items.slice(0, 20) : [];
  const name = s(d.name, 80);
  const phone = s(d.phone, 30);
  const city = s(d.city, 80);
  const np = s(d.np, 120);

  if (!items.length || !name || phone.replace(/\D/g, '').length < 10 || !city || !np) {
    return json({ ok: false, error: 'invalid' }, 400);
  }

  let calcTotal = 0;
  const lines = items.map(i => {
    const qty = Math.min(99, Math.max(1, +i.qty || 1));
    const price = Math.max(0, +i.price || 0);
    const sum = Math.round(price * qty);
    calcTotal += sum;
    return `• ${s(i.name, 100)} × ${qty} = ${sum} грн`;
  });

  const text = [
    'Нове замовлення Solidei Shop',
    ...lines,
    `Разом: ${calcTotal} грн`,
    '',
    `Ім’я: ${name}`,
    `Телефон: ${phone}`,
    `Місто: ${city}`,
    `Нова Пошта: ${np}`,
    `Оплата: ${s(d.pay, 40) || 'Не вказано'}`,
    s(d.note, 500) && `Коментар: ${s(d.note, 500)}`
  ].filter(Boolean).join('\n');

  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) {
    return json({ ok: false, error: 'missing_env' }, 500);
  }

  const tgRes = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text })
  });

  return json({ ok: tgRes.ok }, tgRes.ok ? 200 : 502);
}
