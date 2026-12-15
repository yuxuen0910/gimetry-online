// Vercel serverless function for the contact form at /contact.
// Frontend posts JSON: { name, email, company, budget, yourGoals }
//
// Delivery (first match wins):
// 1. Resend — RESEND_API_KEY (+ optional CONTACT_FROM_EMAIL)
// 2. Web3Forms — WEB3FORMS_ACCESS_KEY (free; key is safe to expose)
//
// Optional env:
//   CONTACT_TO_EMAIL      (default: yuxuen1993@gmail.com; used with Resend)
//   CONTACT_FROM_EMAIL    (Resend only; default: Gimetry Studio <onboarding@resend.dev>)
//   RESEND_API_KEY
//   WEB3FORMS_ACCESS_KEY

const BUDGETS = [
  'Below USD $500',
  'USD $500-$1,000',
  'USD $1,000-$2,500',
  'USD $2,500-$5,000',
  'USD $5,000+',
];

const DEFAULT_TO = 'yuxuen1993@gmail.com';

function json(res, status, body) {
  res.statusCode = status;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  res.end(JSON.stringify(body));
}

async function readBody(req) {
  if (req.body != null) {
    if (typeof req.body === 'object') return req.body;
    if (typeof req.body === 'string') {
      try { return JSON.parse(req.body || '{}'); } catch { return {}; }
    }
  }
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  try { return JSON.parse(raw); } catch { return null; }
}

function validate(data) {
  const errors = {};
  const name = String(data?.name ?? '').trim();
  const email = String(data?.email ?? '').trim();
  const company = String(data?.company ?? '').trim();
  const budget = String(data?.budget ?? '').trim();
  const yourGoals = String(data?.yourGoals ?? '').trim();

  if (!name) errors.name = ['Name is required'];
  if (!email) errors.email = ['Invalid email address'];
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = ['Invalid email address'];
  if (!budget) errors.budget = ['Budget is required'];
  else if (!BUDGETS.includes(budget)) errors.budget = ['Please select a valid budget range'];
  if (!yourGoals) errors.yourGoals = ['Please describe your goals'];

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: { name, email, company, budget, yourGoals } };
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildEmail({ name, email, company, budget, yourGoals }) {
  const subject = `New project inquiry from ${name}`;
  const text = [
    'New project inquiry from gimetry.online',
    '',
    `Name: ${name}`,
    `Email: ${email}`,
    `Company: ${company || '(not provided)'}`,
    `Budget: ${budget}`,
    '',
    'Goals:',
    yourGoals,
  ].join('\n');

  const html = `
    <h2>New project inquiry</h2>
    <p><strong>Name:</strong> ${escapeHtml(name)}</p>
    <p><strong>Email:</strong> ${escapeHtml(email)}</p>
    <p><strong>Company:</strong> ${escapeHtml(company || '(not provided)')}</p>
    <p><strong>Budget:</strong> ${escapeHtml(budget)}</p>
    <p><strong>Goals:</strong></p>
    <p>${escapeHtml(yourGoals).replace(/\n/g, '<br/>')}</p>
  `;

  return { subject, text, html };
}

async function fetchWithTimeout(url, options = {}, ms = 15000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...options, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function sendWithResend(to, from, payload, replyTo) {
  const res = await fetchWithTimeout('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [to],
      reply_to: replyTo,
      subject: payload.subject,
      text: payload.text,
      html: payload.html,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || data.error || `Resend failed (${res.status})`);
  }
  return data;
}

async function sendWithWeb3Forms(accessKey, fields, payload) {
  const res = await fetchWithTimeout('https://api.web3forms.com/submit', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      access_key: accessKey,
      subject: payload.subject,
      from_name: 'Gimetry Contact Form',
      name: fields.name,
      email: fields.email,
      company: fields.company || '(not provided)',
      budget: fields.budget,
      message: fields.yourGoals,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.success === false) {
    throw new Error(data.message || `Web3Forms failed (${res.status})`);
  }
  return data;
}

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.setHeader('access-control-allow-methods', 'POST, OPTIONS');
    res.setHeader('access-control-allow-headers', 'Content-Type');
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    json(res, 405, { message: 'Method not allowed' });
    return;
  }

  let body;
  try {
    body = await readBody(req);
  } catch {
    json(res, 400, { message: 'Invalid request body' });
    return;
  }
  if (body == null) {
    json(res, 400, { message: 'Invalid JSON body' });
    return;
  }

  const checked = validate(body);
  if (!checked.ok) {
    json(res, 400, { errors: checked.errors, message: 'Validation failed' });
    return;
  }

  const to = (process.env.CONTACT_TO_EMAIL || DEFAULT_TO).trim();
  const from = (process.env.CONTACT_FROM_EMAIL || 'Gimetry Studio <onboarding@resend.dev>').trim();
  const email = buildEmail(checked.value);
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const web3Key = process.env.WEB3FORMS_ACCESS_KEY?.trim();

  if (!resendKey && !web3Key) {
    json(res, 503, {
      message:
        'Contact form is not configured. Add WEB3FORMS_ACCESS_KEY or RESEND_API_KEY in Vercel project env.',
    });
    return;
  }

  try {
    if (resendKey) {
      await sendWithResend(to, from, email, checked.value.email);
    } else {
      await sendWithWeb3Forms(web3Key, checked.value, email);
    }
    json(res, 200, { ok: true, message: 'Inquiry sent' });
  } catch (err) {
    console.error('contact form send failed:', err);
    json(res, 500, { message: err?.message || 'Form submission failed' });
  }
}
