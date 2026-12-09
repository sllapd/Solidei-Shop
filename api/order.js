const s = (v, max) => String(v ?? '').trim().slice(0, max);

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'method_not_allowed' });
  }

  let d = req.body;
  if (typeof d === 'string') {
    try {
      d = JSON.parse(d);
    } catch {
      return res.status(400).json({ ok: false, error: 'bad_json' });
    }
  }
  if (!d || typeof d !== 'object') {
    return res.status(400).json({ ok: false, error: 'bad_json' });
  }

  if (d.website) return res.status(200).json({ ok: true });

  const items = Array.isArray(d.items) ? d.items.slice(0, 20) : [];
  const name = s(d.name, 80);
  const phone = s(d.phone, 30);
  const city = s(d.city, 80);
  const np = s(d.np, 120);

  if (!items.length || !name || phone.replace(/\D/g, '').length < 10 || !city || !np) {
    return res.status(400).json({ ok: false, error: 'invalid' });
  }

  let calcTotal = 0;
  const lines = items.map(i => {
    const qty = Math.min(99, Math.max(1, +i.qty || 1));
    const price = Math.max(0, +i.price || 0);
    const sum = Math.round(price * qty);
    calcTotal += sum;
    return `• ${s(i.name, 100)} × ${qty} = ${sum} грн`;
  });

  const note = s(d.note, 500);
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
    note ? `Коментар: ${note}` : ''
  ].filter(Boolean).join('\n');

  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  if (!token || !chatId) {
    return res.status(500).json({ ok: false, error: 'missing_env' });
  }

  try {
    const tgRes = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text })
    });

    const data = await tgRes.json().catch(() => ({}));
    if (!tgRes.ok || !data.ok) {
      return res.status(502).json({ ok: false, error: data.description || 'telegram_error' });
    }

    return res.status(200).json({ ok: true });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || 'fetch_failed' });
  }
};
