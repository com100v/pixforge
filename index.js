// Cloudflare Worker — PayPal order creation & capture
// Deploy with: wrangler deploy
// KV namespace binding required: PAYFORGE_KV

const CLIENT_ID = 'YOUR_PAYPAL_CLIENT_ID';      // from developer.paypal.com
const CLIENT_SECRET = 'YOUR_PAYPAL_CLIENT_SECRET';
const BASE = 'https://api-m.paypal.com';         // use sandbox: https://api-m.sandbox.paypal.com

async function getAccessToken() {
  const res = await fetch(`${BASE}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      'Authorization': 'Basic ' + btoa(`${CLIENT_ID}:${CLIENT_SECRET}`),
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: 'grant_type=client_credentials'
  });
  const data = await res.json();
  return data.access_token;
}

async function createOrder(amount, deviceId) {
  const token = await getAccessToken();
  const res = await fetch(`${BASE}/v2/checkout/orders`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      intent: 'CAPTURE',
      purchase_units: [{
        amount: { currency_code: 'USD', value: amount },
        custom_id: deviceId,
        description: 'PixForge credits'
      }],
      application_context: {
        brand_name: 'PixForge',
        user_action: 'PAY_NOW',
        return_url: 'https://your-site.com/success.html',
        cancel_url: 'https://your-site.com/cancel.html'
      }
    })
  });
  return res.json();
}

async function captureOrder(orderId, deviceId, credits) {
  const token = await getAccessToken();
  const res = await fetch(`${BASE}/v2/checkout/orders/${orderId}/capture`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' }
  });
  const data = await res.json();
  if (data.status === 'COMPLETED') {
    // Credit user in KV
    const current = parseInt(await PAYFORGE_KV.get(`credits:${deviceId}`) || '0');
    await PAYFORGE_KV.put(`credits:${deviceId}`, String(current + credits));
    return { ok: true, credits: current + credits };
  }
  return { ok: false, data };
}

addEventListener('fetch', event => {
  event.respondWith(handle(event.request));
});

async function handle(req) {
  const url = new URL(req.url);
  const cors = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type'
  };
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });

  if (url.pathname === '/create-order' && req.method === 'POST') {
    const { amount, deviceId, credits } = await req.json();
    const order = await createOrder(amount, deviceId);
    return new Response(JSON.stringify({ orderId: order.id, credits }), {
      headers: { ...cors, 'Content-Type': 'application/json' }
    });
  }

  if (url.pathname === '/capture-order' && req.method === 'POST') {
    const { orderId, deviceId, credits } = await req.json();
    const result = await captureOrder(orderId, deviceId, credits);
    return new Response(JSON.stringify(result), {
      headers: { ...cors, 'Content-Type': 'application/json' }
    });
  }

  if (url.pathname === '/credits' && req.method === 'GET') {
    const deviceId = url.searchParams.get('deviceId');
    const credits = parseInt(await PAYFORGE_KV.get(`credits:${deviceId}`) || '0');
    return new Response(JSON.stringify({ credits }), {
      headers: { ...cors, 'Content-Type': 'application/json' }
    });
  }

  return new Response('Not found', { status: 404, headers: cors });
}