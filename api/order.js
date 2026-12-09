const s = (v, max) => String(v ?? '').trim().slice(0, max);

function makeOrderNumber() {
  const now = new Date();
  const y = String(now.getFullYear()).slice(-2);
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const rnd = Math.floor(1000 + Math.random() * 9000);
  return `ORD-${y}${m}${day}-${rnd}`;
}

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

  const rawOrderNum = s(d.orderNumber, 32);
  const orderNumber = /^[A-Za-z0-9_-]{4,32}$/.test(rawOrderNum)
    ? rawOrderNum
    : makeOrderNumber();

  let calcTotal = 0;
  const lines = items.map(i => {
    const qty = Math.min(99, Math.max(1, +i.qty || 1));
    const price = Math.max(0, +i.price || 0);
    const sum = Math.round(price * qty);
    calcTotal += sum;
    return `• ${s(i.name, 100)} × ${qty} = ${sum} грн`;
  });

  const carrier = s(d.carrier, 40) || 'Нова Пошта';
  const note = s(d.note, 500);
  const text = [
    `Нове замовлення ${orderNumber} — Solidei Shop`,
    ...lines,
    `Разом: ${calcTotal} грн`,
    '',
    `Номер замовлення: ${orderNumber}`,
    `Ім’я: ${name}`,
    `Телефон: ${phone}`,
    `Місто: ${city}`,
    `${carrier}: ${np}`,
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

    return res.status(200).json({ ok: true, orderNumber });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || 'fetch_failed' });
  }
};
