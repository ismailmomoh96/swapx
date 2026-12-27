// netlify/functions/order-status-emails.js
// Scheduled watcher: sends Processing / Completed / Expired emails once per order.
// Runs every 5 minutes. Also safe to open manually in browser to test.
import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

export const config = { schedule: '*/5 * * * *' };

const supabase = (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY)
  ? createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY) : null;

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const up = (v) => String(v || '').toUpperCase();
const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || '').trim());

async function sendEmail({ to, orderId, type, stage, fromAmount, fromCurrency, toAmount, toCurrency, txHash }) {
  const titles = { processing: 'Deposit received - Processing', completed: 'Completed', expired: 'Expired' };
  const notes = {
    processing: 'We received your deposit and your order is now processing. You do not need to send anything again.',
    completed: 'Your order is completed. Thank you for using SwapX.',
    expired: 'This order expired before it was completed. Do not send funds to the old deposit address. Create a new order for a fresh rate. If you already sent funds, contact support with your Order ID.',
  };
  const html = `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;background:#0f172a;color:#fff;padding:24px;border-radius:12px">
    <h2 style="margin:0 0 8px">SwapX</h2>
    <p style="color:#94a3b8;margin:0 0 20px">Your order update</p>
    <p><strong>Order ID:</strong> ${esc(orderId)}</p>
    <p><strong>Type:</strong> ${esc(type)}</p>
    <p><strong>Status:</strong> ${esc(titles[stage])}</p>
    <p><strong>You send:</strong> ${esc(fromAmount ?? '-')} ${esc(up(fromCurrency))}</p>
    <p><strong>You receive:</strong> ${esc(toAmount ?? '-')} ${esc(up(toCurrency))}</p>
    ${txHash ? `<p><strong>Transaction hash:</strong><br/><span style="word-break:break-all">${esc(txHash)}</span></p>` : ''}
    <p style="margin-top:20px">${esc(notes[stage])}</p>
    <p>Track your order: <a href="https://swapx.pro/track" style="color:#38bdf8">swapx.pro/track</a><br/>Enter Order ID: <strong>${esc(orderId)}</strong></p>
    <p style="color:#94a3b8;font-size:12px;margin-top:24px">Support: support@swapx.pro</p></div>`;
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: process.env.EMAIL_FROM || 'SwapX <orders@swapx.pro>', to: [to], subject: `SwapX Order ${orderId} - ${titles[stage]}`, html }),
  });
  if (!r.ok) throw new Error(`Resend ${r.status}: ${await r.text()}`);
}

// Claim the email slot first so two runs can never send duplicates.
async function claimAndSend(table, idColumn, idValue, stage, emailArgs) {
  const col = `email_${stage}_sent_at`;
  const { data, error } = await supabase.from(table)
    .update({ [col]: new Date().toISOString() })
    .eq(idColumn, idValue).is(col, null).select(idColumn);
  if (error || !data?.length) return false;
  try { await sendEmail(emailArgs); return true; }
  catch (e) {
    await supabase.from(table).update({ [col]: null }).eq(idColumn, idValue);
    console.error('[order-emails] send failed', orderLog(emailArgs), e.message);
    return false;
  }
}
const orderLog = (a) => `${a.orderId} ${a.stage}`;

function stageFromStatus(raw, hasDeposit) {
  const s = String(raw || '').toLowerCase();
  if (['done','finished','completed','complete','success','settled'].includes(s)) return 'completed';
  if (['expired','failed','refunded','cancelled','canceled','rejected'].includes(s)) return 'expired';
  if (['confirming','exchanging','sending','processing','verifying','deposit_detected','confirming_deposit','payout'].includes(s)) return 'processing';
  if (hasDeposit && !['waiting','pending','new','initiated','awaiting_deposit','pending_payment'].includes(s)) return 'processing';
  if (hasDeposit) return 'processing';
  return null;
}

async function ffOrder(id, token) {
  const body = { id, token };
  const sign = crypto.createHmac('sha256', process.env.FIXEDFLOAT_API_SECRET || '').update(JSON.stringify(body)).digest('hex');
  const r = await fetch('https://ff.io/api/v2/order', { method: 'POST', headers: { 'X-API-KEY': process.env.FIXEDFLOAT_API_KEY, 'X-API-SIGN': sign, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const d = await r.json(); return d?.code === 0 ? d.data : null;
}
async function cnOrder(id) {
  const r = await fetch(`https://api.changenow.io/v2/exchange/by-id?id=${encodeURIComponent(id)}`, { headers: { 'x-changenow-api-key': process.env.CHANGENOW_API_KEY } });
  const d = await r.json(); return d?.data || d;
}
async function rampOrder(ref, side) {
  const path = side === 'sell' ? 'off_ramp_transaction' : 'on_ramp_transaction';
  const headers = { accept: 'application/json', 'x-private-key': (process.env.QUIDAX_RAMP_SECRET_KEY || '').trim() };
  const pub = (process.env.QUIDAX_RAMP_PUBLIC_KEY || '').trim();
  if (pub) headers['x-public-key'] = pub;
  const r = await fetch(`https://ramp-be.quidax.io/api/v1/merchants/${path}/${encodeURIComponent(ref)}`, { headers });
  if (!r.ok) return null;
  const d = await r.json(); return d?.data || d;
}

export default async () => {
  if (!supabase || !process.env.RESEND_API_KEY) return new Response('Missing env', { status: 500 });
  const since = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString();
  let sent = 0, checked = 0;

  // --- SWAPS (both providers, names never shown to user) ---
  const { data: swaps } = await supabase.from('SwapOrder')
    .select('id,order_id,token,from_currency,to_currency,from_amount,to_amount,status,expires_at,from_tx_hash,created_date,created_by,email_processing_sent_at,email_completed_sent_at,email_expired_sent_at')
    .gte('created_date', since).order('created_date', { ascending: false }).limit(100);
  for (const o of swaps || []) {
    if (!isEmail(o.created_by) || o.email_completed_sent_at || o.email_expired_sent_at) continue;
    checked++;
    try {
      const live = o.token ? await ffOrder(o.order_id, o.token) : await cnOrder(o.order_id);
      const raw = live?.status || o.status;
      const depositTx = live?.from?.txid || live?.payinHash || live?.payin_hash || o.from_tx_hash;
      const payoutTx = live?.to?.txid || live?.payoutHash || live?.payout_hash || null;
      let stage = stageFromStatus(raw, !!depositTx);
      if (!stage && !depositTx) {
        const exp = o.expires_at ? new Date(o.expires_at).getTime() : (o.created_date ? new Date(o.created_date).getTime() + 24*60*60*1000 : 0);
        if (exp && Date.now() > exp) stage = 'expired';
      }
      if (!stage) continue;
      if (stage === 'processing' && o.email_processing_sent_at) continue;
      const ok = await claimAndSend('SwapOrder', 'id', o.id, stage, {
        to: o.created_by, orderId: o.order_id, type: 'SWAP', stage,
        fromAmount: live?.from?.amount ?? live?.fromAmount ?? o.from_amount, fromCurrency: o.from_currency,
        toAmount: live?.to?.amount ?? live?.toAmount ?? o.to_amount, toCurrency: o.to_currency,
        txHash: stage === 'completed' ? payoutTx : depositTx,
      });
      if (ok) sent++;
      await supabase.from('SwapOrder').update({ status: stage === 'completed' ? 'COMPLETED' : stage === 'expired' ? 'EXPIRED' : 'PROCESSING' }).eq('id', o.id);
    } catch (e) { console.error('[order-emails] swap', o.order_id, e.message); }
  }

  // --- BUY / SELL ---
  const { data: ramps } = await supabase.from('QuidaxRampOrder')
    .select('id,merchant_reference,side,status,ramp_status,fiat_currency,crypto_currency,fiat_amount,crypto_amount,tx_hash,created_date,customer_email,email_processing_sent_at,email_completed_sent_at,email_expired_sent_at')
    .gte('created_date', since).order('created_date', { ascending: false }).limit(100);
  for (const o of ramps || []) {
    if (!isEmail(o.customer_email) || o.email_completed_sent_at || o.email_expired_sent_at) continue;
    checked++;
    try {
      const isSell = String(o.side || '').toLowerCase() === 'sell';
      const live = await rampOrder(o.merchant_reference, isSell ? 'sell' : 'buy');
      const raw = live?.status || live?.state || o.ramp_status || o.status;
      let stage = stageFromStatus(raw, false);
      const s = String(raw || '').toLowerCase();
      if (!stage && /process|verif|confirm|execut|payout|send|detect/.test(s)) stage = 'processing';
      if (!stage) continue;
      if (stage === 'processing' && o.email_processing_sent_at) continue;
      const ok = await claimAndSend('QuidaxRampOrder', 'id', o.id, stage, {
        to: o.customer_email, orderId: o.merchant_reference, type: isSell ? 'SELL' : 'BUY', stage,
        fromAmount: isSell ? o.crypto_amount : o.fiat_amount, fromCurrency: isSell ? o.crypto_currency : o.fiat_currency,
        toAmount: isSell ? o.fiat_amount : o.crypto_amount, toCurrency: isSell ? o.fiat_currency : o.crypto_currency,
        txHash: live?.tx_hash || live?.transaction_hash || o.tx_hash,
      });
      if (ok) sent++;
      await supabase.from('QuidaxRampOrder').update({ status: stage, ramp_status: raw || null }).eq('id', o.id);
    } catch (e) { console.error('[order-emails] ramp', o.merchant_reference, e.message); }
  }

  return new Response(JSON.stringify({ ok: true, checked, sent }), { status: 200, headers: { 'Content-Type': 'application/json' } });
}
