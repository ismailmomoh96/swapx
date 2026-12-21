import { createClient } from '@supabase/supabase-js';

const HEADERS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Content-Type': 'application/json' };
const RAMP_BASE_URL = 'https://ramp-be.quidax.io/api/v1';
const VALID_SIDES = ['on_ramp', 'off_ramp'];
const VALID_CURRENCIES = ['ngn', 'ghs'];
const VALID_TOKENS = ['usdt', 'usdc', 'xaut'];
// SwapX markup: 1% on Buy and Sell, NGN and GHS.
// Sent on quote + order creation. Test order will show if Quidax accepts it:
// amount should drop ~1% vs no-markup quote.
const MARKUP_PERCENT = 0.5;
const MARKUP_FIELDS = {
  markup_percentage: MARKUP_PERCENT,
  markup_percent: MARKUP_PERCENT,
  merchant_markup_percentage: MARKUP_PERCENT,
  platform_fee_percentage: MARKUP_PERCENT,
  markup: MARKUP_PERCENT,
};

let supabase = null;
try {
  if (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
  }
} catch (_) {}

function getSecretKey() { return (process.env.QUIDAX_RAMP_SECRET_KEY || '').trim(); }
function getPublicKey() { return (process.env.QUIDAX_RAMP_PUBLIC_KEY || '').trim(); }

function genReference() {
  return `SWX-RAMP-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function normalizeStatus(raw) {
  const s = String(raw || '').toLowerCase();
  if (/success|complete|done|settled/.test(s)) return 'completed';
  if (/fail|reject|error/.test(s)) return 'failed';
  if (/expire|timeout/.test(s)) return 'expired';
  if (/process|verif|confirm|execut|payout|send/.test(s)) return 'processing';
  if (/pending|await|wait/.test(s)) return 'pending_payment';
  return 'initiated';
}

function normalizeOffRampStatus(raw) {
  const s = String(raw || '').toLowerCase();
  if (/success|complete|done|settled/.test(s)) return 'completed';
  if (/fail|reject|error|cancel/.test(s)) return 'failed';
  if (/expire|timeout/.test(s)) return 'expired';
  if (/payout|send/.test(s)) return 'sending';
  if (/confirm/.test(s)) return 'confirming';
  if (/detect/.test(s)) return 'deposit_detected';
  if (/process|execut|progress|in_progress/.test(s)) return 'confirming';
  if (/pending|await|wait/.test(s)) return 'awaiting_deposit';
  return 'awaiting_deposit';
}

function extractTxn(apiData, side) {
  const d = apiData?.data || apiData || {};
  const isSell = side === 'sell';
  const depositObj = typeof d.deposit_address === 'object' ? d.deposit_address : null;
  const depositAddress = (depositObj?.address) || (typeof d.deposit_address === 'string' ? d.deposit_address : '') || d.wallet_address?.address || d.address || d.payment_address;
  return {
    reference: d.reference || d.merchant_reference || d.id,
    rampStatus: d.status || d.state,
    status: isSell ? normalizeOffRampStatus(d.status || d.state) : normalizeStatus(d.status || d.state),
    depositAddress,
    memo: depositObj?.memo || d.memo || d.tag || d.destination_tag || null,
    paymentUrl: d.payment_url || d.authorization_url || d.url,
    txHash: d.tx_hash || d.transaction_hash || d.hash,
    fiatAmount: isSell ? (d.to_amount || d.fiat_amount) : (d.fiat_amount || d.from_amount),
    cryptoAmount: isSell ? (d.from_amount || d.token_amount || d.crypto_amount) : (d.crypto_amount || d.to_amount || d.token_amount),
    fiatCurrency: isSell ? (d.to_currency || d.fiat_currency) : (d.fiat_currency || d.from_currency),
    cryptoCurrency: isSell ? (d.from_currency || d.token || d.crypto_currency) : (d.crypto_currency || d.to_currency || d.token),
    network: d.network || d.token_network,
    accountName: d.account_name,
    accountNumber: d.account_number,
    bankName: d.bank_name,
    amount: d.amount,
    amountExpected: d.amount_expected,
    processorFee: d.processor_fee,
    vat: d.vat,
    fee: d.fee || d.blockchain_fee,
    createdAt: d.created_at || null,
  };
}

function extractQuidaxMessage(data) {
  if (data == null) return '';
  if (typeof data === 'string') return data;
  const direct = data.message || data.error || data.description || data.msg;
  if (typeof direct === 'string' && direct.trim()) return direct.trim();
  if (Array.isArray(data.errors) && data.errors.length) {
    const first = data.errors[0];
    if (typeof first === 'string') return first;
    if (first && typeof first === 'object') return first.message || first.error || first.description || JSON.stringify(first);
  }
  try { return JSON.stringify(data); } catch { return String(data); }
}

function _toList(v) {
  if (!v) return [];
  if (Array.isArray(v)) return v;
  if (Array.isArray(v.data)) return v.data;
  if (Array.isArray(v.items)) return v.items;
  if (v.data && typeof v.data === 'object') return Object.values(v.data);
  return [];
}
function extractPaymentMethods(v) {
  return _toList(v).map(x => ({
    id: x.id || x.code || x.public_id || x.slug || '',
    name: x.name || x.label || x.title || '',
    type: x.type || x.channel || x.kind || '',
  })).filter(x => x.id || x.name);
}
function extractBanks(v) {
  const raw = v?.data?.banks || v?.banks || v;
  return _toList(raw).map(x => ({
    code: x.code || x.bank_code || x.public_id || x.id || '',
    public_id: x.public_id || x.code || x.bank_code || x.id || '',
    name: x.name || x.bank_name || x.label || x.title || '',
  })).filter(x => x.code || x.name);
}


// ---- Bank account name confirmation (Nigeria, via Dojah Resolve NUBAN) ----
const DOJAH_BASE_URL = 'https://api.dojah.io';
const bankNameCache = new Map(); // hashed key -> { expires, result }
const bankNameRate = new Map(); // ip -> [timestamps]

function hashBankKey(s) {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return String(h);
}

function normalizeBankName(name) {
  const raw = String(name || '').toLowerCase();
  if (raw.includes('paycom') || raw.includes('opay')) return 'opay';
  if (raw.includes('palmpay')) return 'palmpay';
  if (raw.includes('moniepoint')) return 'moniepoint';
  if (raw.includes('kuda')) return 'kuda';
  if (raw.includes('gtbank') || raw.includes('guaranty')) return 'gtbank';
  if (raw.includes('united bank for africa') || /\buba\b/.test(raw)) return 'uba';
  if (raw.includes('fcmb') || raw.includes('first city')) return 'fcmb';
  if (raw.includes('stanbic')) return 'stanbic';
  if (raw.includes('standard chartered')) return 'standardchartered';
  if (raw.includes('firstbank') || raw.includes('first bank')) return 'firstbank';
  if (raw.includes('first national')) return 'firstnational';
  if (raw.includes('ghana commercial') || /\bgcb\b/.test(raw)) return 'gcb';
  if (raw.includes('agricultural development') || /\badb\b/.test(raw)) return 'adb';
  if (raw.includes('national investment') || /\bnib\b/.test(raw)) return 'nib';
  if (raw.includes('societe') || raw.includes('soci')) return 'societegenerale';
  if (raw.includes('calbank') || raw.includes('cal bank')) return 'calbank';
  if (raw.includes('absa')) return 'absa';
  if (raw.includes('ecobank')) return 'ecobank';
  if (raw.includes('citibank') || raw.includes('citi')) return 'citibank';
  const stop = new Set(['bank', 'microfinance', 'mfb', 'plc', 'limited', 'ltd', 'nigeria', 'ng', 'digital', 'services', 'service', 'finance', 'company', 'co', 'the', 'of', 'ghana', 'gh']);
  return raw.replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(w => w && !stop.has(w)).join('');
}

async function dojahResolve(accountNumber, bankCode, appId, secret) {
  const url = `${DOJAH_BASE_URL}/api/v1/general/account?account_number=${encodeURIComponent(accountNumber)}&bank_code=${encodeURIComponent(bankCode)}`;
  const res = await fetchWithTimeout(url, { headers: { Authorization: secret, AppId: appId, Accept: 'application/json' } }, 10000);
  let data = null;
  try { data = await res.json(); } catch {}
  const entity = data?.entity || data?.data || data || {};
  const accountName = entity.account_name || entity.accountName || entity.name || '';
  console.log(`[BankName] Dojah resolve bankCode=${bankCode} status=${res.status} found=${!!accountName}`);
  return { status: res.status, data, accountName: String(accountName || '').trim() };
}

async function verifyNigeriaBankName({ bankCode, bankName, accountNumber, event }) {
  const digits = String(accountNumber || '').replace(/\D/g, '');
  const code = String(bankCode || '').trim();
  if (!code) return { ok: false, error: 'Select your bank', code: 'no_bank' };
  if (!/^\d{10}$/.test(digits)) return { ok: false, error: 'Enter your 10-digit account number', code: 'bad_account' };

  const appId = (process.env.DOJAH_APP_ID || '').trim();
  const secret = (process.env.DOJAH_SECRET_KEY || '').trim();
  if (!appId || !secret) return { ok: false, error: 'Bank name check is not configured', code: 'not_configured' };

  const cacheKey = hashBankKey(`${code}:${digits}`);
  const cached = bankNameCache.get(cacheKey);
  if (cached && cached.expires > Date.now()) return cached.result;

  // Simple per-IP rate limit so the public lookup cannot be abused.
  const ip = getClientIp(event) || 'unknown';
  const now = Date.now();
  const hits = (bankNameRate.get(ip) || []).filter(t => now - t < 60000);
  if (hits.length >= 20) return { ok: false, error: 'Too many checks. Wait a minute and try again.', code: 'rate_limited' };
  hits.push(now);
  bankNameRate.set(ip, hits);

  let result = null;
  try {
    // 1) Try the bank code from the payout bank list directly.
    let attempt = await dojahResolve(digits, code, appId, secret);
    if (attempt.accountName) {
      result = { ok: true, accountName: attempt.accountName, accountNumber: digits, bankName: bankName || '' };
    } else if (bankName) {
      // 2) Code may differ between lists. Match the bank by name in Dojah's
      //    bank list and retry with Dojah's code.
      try {
        const banksRes = await fetchWithTimeout(`${DOJAH_BASE_URL}/api/v1/general/banks`, {
          headers: { Authorization: secret, AppId: appId, Accept: 'application/json' },
        }, 6000);
        const banksData = await banksRes.json().catch(() => null);
        const list = banksData?.entity || banksData?.data || [];
        const wanted = normalizeBankName(bankName);
        const match = Array.isArray(list) ? list.find(b => {
          const n = normalizeBankName(b.name || b.bank_name || '');
          return n && wanted && (n === wanted || n.includes(wanted) || wanted.includes(n));
        }) : null;
        const dojahCode = match ? String(match.code || match.bank_code || '').trim() : '';
        console.log(`[BankName] Dojah bank match for "${bankName}": ${match ? (match.name || '') : 'none'} code=${dojahCode || '-'}`);
        if (dojahCode && dojahCode !== code) {
          attempt = await dojahResolve(digits, dojahCode, appId, secret);
          if (attempt.accountName) {
            result = { ok: true, accountName: attempt.accountName, accountNumber: digits, bankName: bankName || '' };
          }
        }
      } catch (e) {
        console.error('[BankName] Dojah banks lookup failed:', e?.message || e);
      }
    }
    if (!result) {
      result = { ok: false, error: 'Could not confirm this account name. Check the bank and account number.', code: 'not_found', dojahStatus: attempt?.status || null };
    }
  } catch (e) {
    console.error('[BankName] Dojah resolve failed:', e?.message || e);
    result = { ok: false, error: 'Could not confirm this account name right now.', code: 'provider_error' };
  }

  bankNameCache.set(cacheKey, { expires: now + (result.ok ? 10 * 60000 : 2 * 60000), result });
  return result;
}


// ---- Ghana account name confirmation (bank + mobile money, via Flutterwave) ----
// Flutterwave resolve can hang / return 503 slowly, so every call has a
// timeout and we stop after a provider error instead of trying more codes.
function fetchWithTimeout(url, options = {}, timeoutMs = 10000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(url, { ...options, signal: controller.signal }).finally(() => clearTimeout(timer));
}

async function flutterwaveResolve(accountNumber, accountBank, secret, timeoutMs = 12000) {
  try {
    const res = await fetchWithTimeout('https://api.flutterwave.com/v3/accounts/resolve', {
      method: 'POST',
      headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ account_number: accountNumber, account_bank: accountBank, country: 'GH' }),
    }, timeoutMs);
    let data = null;
    try { data = await res.json(); } catch {}
    const accountName = data?.data?.account_name || data?.data?.accountName || '';
    const flwMsg = String(data?.message || '').slice(0, 120);
    console.log(`[BankName] Flutterwave resolve bank=${accountBank} status=${res.status} found=${!!accountName} msg="${flwMsg}"`);
    return { status: res.status, data, accountName: String(accountName || '').trim() };
  } catch (e) {
    const timedOut = e?.name === 'AbortError';
    console.log(`[BankName] Flutterwave resolve bank=${accountBank} status=0 found=false msg="${timedOut ? 'timeout' : 'network error'}"`);
    return { status: 0, timeout: timedOut, data: null, accountName: '' };
  }
}

function ghanaMomoCodes(bankName) {
  const n = String(bankName || '').toUpperCase();
  if (n.includes('MTN')) return ['MTN'];
  if (n.includes('VODAFONE') || n.includes('TELECEL')) return ['VODAFONE', 'TELECEL', 'VOD'];
  if (n.includes('TIGO')) return ['TIGO', 'AIRTELTIGO', 'ATL'];
  if (n.includes('AIRTEL')) return ['AIRTEL', 'AIRTELTIGO', 'ATL'];
  return null;
}


// Strict match: "Bank of Ghana" must NOT match "First National Bank Ghana".
function matchFlutterwaveBank(list, bankName) {
  const wanted = normalizeBankName(bankName);
  if (!wanted || !Array.isArray(list)) return null;
  const candidates = list
    .map(b => ({ bank: b, n: normalizeBankName(b.name || '') }))
    .filter(x => x.n);
  const exact = candidates.find(x => x.n === wanted);
  if (exact) return exact.bank;
  if (wanted.length < 4) return null;
  let best = null;
  for (const x of candidates) {
    if (x.n.length < 4) continue;
    if (!x.n.includes(wanted) && !wanted.includes(x.n)) continue;
    const score = Math.min(x.n.length, wanted.length) / Math.max(x.n.length, wanted.length);
    if (score < 0.6) continue;
    if (!best || score > best.score) best = { bank: x.bank, score };
  }
  return best ? best.bank : null;
}

let ghanaBanksCache = { expires: 0, list: [] };
async function getFlutterwaveGhanaBanks(secret) {
  if (ghanaBanksCache.list.length && ghanaBanksCache.expires > Date.now()) return ghanaBanksCache.list;
  try {
    const banksRes = await fetchWithTimeout('https://api.flutterwave.com/v3/banks/GH', {
      headers: { Authorization: `Bearer ${secret}`, Accept: 'application/json' },
    }, 6000);
    const banksData = await banksRes.json().catch(() => null);
    const list = Array.isArray(banksData?.data) ? banksData.data : [];
    console.log(`[BankName] Flutterwave banks/GH status=${banksRes.status} count=${list.length}`);
    if (list.length) ghanaBanksCache = { expires: Date.now() + 60 * 60000, list };
    return list;
  } catch (e) {
    console.error('[BankName] Flutterwave banks lookup failed:', e?.name === 'AbortError' ? 'timeout' : (e?.message || e));
    return ghanaBanksCache.list || [];
  }
}

async function verifyGhanaBankName({ bankCode, bankName, accountNumber, event }) {
  const digits = String(accountNumber || '').replace(/\D/g, '');
  const code = String(bankCode || '').trim();
  if (!code && !bankName) return { ok: false, error: 'Select your bank or mobile money provider', code: 'no_bank' };

  const momoCodes = ghanaMomoCodes(bankName);
  const isMomo = !!momoCodes;
  if (isMomo && !(/^\d{10}$/.test(digits) || /^233\d{9}$/.test(digits))) {
    return { ok: false, error: 'Enter your 10-digit mobile money number', code: 'bad_account' };
  }
  if (!isMomo && !/^\d{10,16}$/.test(digits)) {
    return { ok: false, error: 'Enter your full account number', code: 'bad_account' };
  }

  const secret = (process.env.FLUTTERWAVE_SECRET_KEY || '').trim();
  if (!secret) return { ok: false, error: 'Ghana bank name check is not configured', code: 'not_configured' };

  const cacheKey = hashBankKey(`GH:${code}:${bankName}:${digits}`);
  const cached = bankNameCache.get(cacheKey);
  if (cached && cached.expires > Date.now()) return cached.result;

  const ip = getClientIp(event) || 'unknown';
  const now = Date.now();
  const hits = (bankNameRate.get(ip) || []).filter(t => now - t < 60000);
  if (hits.length >= 20) return { ok: false, error: 'Too many checks. Wait a minute and try again.', code: 'rate_limited' };
  hits.push(now);
  bankNameRate.set(ip, hits);

  // Correct Flutterwave code first (from its Ghana bank list, matched by
  // name). GH<sort code> is only a fallback if Flutterwave clearly rejects
  // the first code. Never try the bare sort code: that attempt hung.
  const attempts = [];
  if (isMomo) {
    const intl = digits.startsWith('233') ? digits : `233${digits.slice(1)}`;
    for (const c of momoCodes) attempts.push([intl, c]);
    attempts.push([digits, momoCodes[0]]);
  } else {
    const list = bankName ? await getFlutterwaveGhanaBanks(secret) : [];
    const match = matchFlutterwaveBank(list, bankName);
    const flwCode = match ? String(match.code || '').trim() : '';
    console.log(`[BankName] Flutterwave bank match for "${bankName}": ${match ? (match.name || '') : 'none'} code=${flwCode || '-'}`);
    if (flwCode) attempts.push([digits, flwCode]);
    if (code && !attempts.some(([, b]) => b === `GH${code}`)) attempts.push([digits, `GH${code}`]);
  }

  let result = null;
  let lastStatus = null;
  for (let i = 0; i < attempts.length; i++) {
    const [acct, bank] = attempts[i];
    const attempt = await flutterwaveResolve(acct, bank, secret, i === 0 ? 12000 : 8000);
    lastStatus = attempt.status;
    if (attempt.accountName) {
      result = { ok: true, accountName: attempt.accountName, accountNumber: digits, bankName: bankName || '' };
      break;
    }
    // Provider/auth problem: more tries only hang. Stop here.
    if (attempt.status === 503 || attempt.status === 0 || attempt.status === 401 || attempt.status === 403) break;
  }

  if (!result) {
    result = (lastStatus === 503 || lastStatus === 0)
      ? { ok: false, error: 'Bank name check timed out at the provider. Check the bank/provider and account number carefully before continuing.', code: 'provider_error', providerStatus: lastStatus }
      : { ok: false, error: 'Could not confirm this account name. Check the bank/provider and account number.', code: 'not_found', providerStatus: lastStatus };
  }

  const cacheMs = result.ok ? 10 * 60000 : (result.code === 'provider_error' ? 15000 : 2 * 60000);
  bankNameCache.set(cacheKey, { expires: Date.now() + cacheMs, result });
  return result;
}

// Normalize network names: BSC -> bep20, ETH -> erc20, TRX -> trc20, etc.
// Ramp expects lowercase: bep20, erc20, trc20, solana, celo
function normNetwork(raw) {
  let n = String(raw || '').trim().toLowerCase();
  if (!n) return '';
  n = n.replace(/^\(|\)$/g, '');
  if (['bsc', 'bnb', 'bep20', 'bep-20'].includes(n)) return 'bep20';
  if (['eth', 'ethereum', 'erc20', 'erc-20'].includes(n)) return 'erc20';
  if (['trx', 'tron', 'trc20', 'trc-20'].includes(n)) return 'trc20';
  if (['sol', 'solana'].includes(n)) return 'solana';
  if (['celo'].includes(n)) return 'celo';
  if (['arbitrum', 'arb'].includes(n)) return 'arbitrum';
  if (['avax', 'avalanche', 'c-chain'].includes(n)) return 'avax';
  if (['polygon', 'matic'].includes(n)) return 'polygon';
  return n;
}

function parseCoinLabel(raw) {
  const s = String(raw || '').trim();
  // "USDT (BSC)" -> coin usdt, network bep20. "NGN" -> coin ngn, no network.
  const m = s.match(/\(([^)]+)\)/);
  const coin = s.split(' ')[0].split('(')[0].split('-')[0].toLowerCase();
  return { coin, network: normNetwork(m ? m[1] : '') };
}

// All columns below now exist in QuidaxRampOrder (you added them with SQL).
// country = NG / GH the user picked. ip_* = where the user actually was
// (from their IP) — for Admin. raw_response / last_synced = for debugging.
async function saveRampOrder(row) {
  if (!supabase) return;
  try {
    const { error } = await supabase.from('QuidaxRampOrder').insert([row]);
    if (error) {
      console.error('[QuidaxRamp] Save failed:', error.message, '| details:', error.details, '| hint:', error.hint);
    }
  } catch (e) {
    console.error('[QuidaxRamp] Save threw:', e?.message || e);
  }
}

function toNum(v) {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : null;
}

// Get real user IP from Netlify headers
function getClientIp(event) {
  const h = event.headers || {};
  const xff = h['x-forwarded-for'] || h['x-nf-client-connection-ip'] || h['client-ip'] || h['x-real-ip'] || '';
  const ip = String(xff).split(',')[0].trim();
  return ip || null;
}

// Look up city / state / zip from IP. Best-effort only — if it fails,
// we still save the order with IP + country, just no city/state/zip.
async function lookupIpGeo(ip) {
  if (!ip || ip === '127.0.0.1' || ip === '::1' || ip.startsWith('192.168.') || ip.startsWith('10.') || ip.startsWith('172.')) return {};
  try {
    const r = await fetch(`https://ipapi.co/${encodeURIComponent(ip)}/json/`);
    if (!r.ok) return {};
    const d = await r.json();
    if (d?.error) return {};
    return {
      ip_country: d.country_name || d.country || null,
      ip_state: d.region || null,
      ip_city: d.city || null,
      ip_zip: d.postal || null,
    };
  } catch { return {}; }
}

// Build the IP + location part of a Ramp order row.
// Frontend can also send ip_* if it already knows them — body wins if present.
async function buildIpFields(event, body) {
  const clientIp = getClientIp(event);
  const geo = await lookupIpGeo(clientIp);
  return {
    ip_address: body.ip_address || body.ip || clientIp || null,
    ip_country: body.ip_country || geo.ip_country || null,
    ip_state: body.ip_state || geo.ip_state || null,
    ip_city: body.ip_city || geo.ip_city || null,
    ip_zip: body.ip_zip || body.ip_zip_code || geo.ip_zip || null,
  };
}


// Apply SwapX 1% markup to a quote so customer sees it as they type.
function applyMarkupToQuote(data) {
  const d = data?.data;
  if (!d || d.to_amount == null) return data;
  const toAmount = parseFloat(d.to_amount);
  if (!Number.isFinite(toAmount) || toAmount <= 0) return data;
  const marked = toAmount / (1 + MARKUP_PERCENT / 100);
  const cut = toAmount - marked;
  d.to_amount = String(marked);
  delete d.fee; // fee hidden from users, included in rate
  d.markup_percentage = MARKUP_PERCENT;
  return data;
}

class RampClient {
  constructor() {
    const secret = getSecretKey();
    const publicKey = getPublicKey();
    if (!secret) throw new Error('QUIDAX_RAMP_SECRET_KEY is not configured');
    this.secret = secret;
    this.publicKey = publicKey;
  }
  async _request(method, path, { query, body } = {}) {
    let url = RAMP_BASE_URL + path;
    if (query) {
      const params = new URLSearchParams();
      for (const [k, v] of Object.entries(query)) {
        if (v != null && v !== '') params.set(k, String(v));
      }
      const qs = params.toString();
      if (qs) url += '?' + qs;
    }
    const headers = { accept: 'application/json', 'x-private-key': this.secret };
    if (this.publicKey) headers['x-public-key'] = this.publicKey;
    const opts = { method, headers };
    if (body != null) {
      headers['content-type'] = 'application/json';
      opts.body = JSON.stringify(body);
    }
    console.log(`[QuidaxRamp] -> ${method} ${url}`);
    let res, text;
    try {
      res = await fetch(url, opts);
      text = await res.text();
    } catch (err) {
      console.error(`[QuidaxRamp] Network error: ${err.message}`);
      throw new Error(`Ramp API request failed: ${err.message}`);
    }
    let data;
    try { data = JSON.parse(text); } catch { data = { raw: text }; }
    console.log(`[QuidaxRamp] <- HTTP ${res.status} ${text.substring(0, 500)}`);
    return { status: res.status, data, rawText: text };
  }
  getPaymentMethods({ currency, side }) {
    return this._request('GET', '/merchants/payment_methods', { query: { currency, side } });
  }
  getBanks({ country }) {
    return this._request('GET', '/merchants/custodial/banks', { query: { country } });
  }
  getBuyQuote({ currency, token, fiatAmount, tokenNetwork }) {
    return this._request('GET', '/merchants/purchase_quotes/buy', {
      query: { currency, token, fiat_amount: fiatAmount, token_network: tokenNetwork, ...MARKUP_FIELDS },
    });
  }
  getSellQuote({ token, currency, tokenAmount, tokenNetwork }) {
    return this._request('GET', '/merchants/purchase_quotes/sell', {
      query: { token, currency, token_amount: tokenAmount, token_network: tokenNetwork, ...MARKUP_FIELDS },
    });
  }
  initiateOnRamp({ fromCurrency, toCurrency, fromAmount, merchantReference, customer, walletAddress }) {
    return this._request('POST', '/merchants/custodial/on_ramp_transactions/initiate', {
      body: { from_currency: fromCurrency, to_currency: toCurrency, from_amount: String(fromAmount), merchant_reference: merchantReference, customer, wallet_address: walletAddress, ...MARKUP_FIELDS },
    });
  }
  confirmOnRamp({ merchantReference }) {
    return this._request('POST', `/merchants/custodial/on_ramp_transactions/${merchantReference}/confirm`);
  }
  confirmOffRamp({ merchantReference }) {
    return this._request('POST', `/merchants/custodial/off_ramp_transactions/${merchantReference}/confirm`);
  }
  initiateOffRamp({ fromCurrency, toCurrency, fromAmount, network, merchantReference, customer }) {
    return this._request('POST', '/merchants/custodial/off_ramp_transactions/initiate', {
      body: { from_currency: fromCurrency, to_currency: toCurrency, from_amount: String(fromAmount), network, merchant_reference: merchantReference, customer, ...MARKUP_FIELDS },
    });
  }
  addBankAccount({ merchantReference, bankCode, accountNumber }) {
    return this._request('POST', `/merchants/custodial/off_ramp_transactions/${merchantReference}/bank_account`, {
      body: { merchant_reference: merchantReference, bank_code: bankCode, account_number: accountNumber },
    });
  }
  getOnRampTransaction({ reference }) {
    return this._request('GET', `/merchants/on_ramp_transaction/${reference}`);
  }
  getOffRampTransaction({ reference }) {
    return this._request('GET', `/merchants/off_ramp_transaction/${reference}`);
  }
}

export async function handler(event) {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers: HEADERS, body: '' };
  try {
    const parsed = JSON.parse(event.body || '{}');
    const url = new URL(event.rawUrl || `http://localhost${event.path || ''}${event.rawQuery ? '?' + event.rawQuery : ''}`);
    // Merge body.params into body so both shapes work
    const body = { ...(parsed.params || {}), ...parsed };
    if (parsed.params) body.params = parsed.params;
    let action = body.action || url.searchParams.get('action') || '';

    // Aliases from the old Netlify version -> Ramp actions
    const fromRaw = body.from || body.from_currency || body.fromCurrency || body.fromCcy || body.fiatCurrency || body.currency || '';
    const toRaw = body.to || body.to_currency || body.toCurrency || body.toCcy || body.cryptoCurrency || body.token || '';
    const fromInfo = typeof fromRaw === 'string' ? parseCoinLabel(fromRaw) : { coin: '', network: '' };
    const toInfo = typeof toRaw === 'string' ? parseCoinLabel(toRaw) : { coin: '', network: '' };
    const fromIsFiat = ['ngn', 'ghs'].includes(fromInfo.coin);
    const toIsFiat = ['ngn', 'ghs'].includes(toInfo.coin);

    if (['getRate', 'estimate', 'price', 'getPrice', 'quote', 'getQuote', 'rate', 'ticker', 'get_rate'].includes(action)) {
      action = fromIsFiat ? 'buy-quote' : 'sell-quote';
    }
    if (action === 'create') action = fromIsFiat ? 'initiate-buy' : 'initiate-sell';
    if (action === 'status') action = (body.side === 'sell' || toIsFiat) ? 'track-off-ramp' : 'track-on-ramp';

    if (action === '' || action === 'health') {
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ ok: true, service: 'quidax-ramp', configured: !!getSecretKey() }) };
    }

    // verify-bank: confirm payout account name before creating a sell order.
    // Nigeria via Dojah Resolve NUBAN. Ghana bank/mobile money via Flutterwave.
    if (action === 'verify-bank') {
      const country = String(body.country || 'NG').toUpperCase();
      const payload = {
        bankCode: body.bankCode || body.bank_code || '',
        bankName: body.bankName || body.bank_name || '',
        accountNumber: body.accountNumber || body.account_number || '',
        event,
      };
      let result;
      if (country === 'NG') result = await verifyNigeriaBankName(payload);
      else if (country === 'GH') result = await verifyGhanaBankName(payload);
      else result = { ok: false, error: 'Bank name check is not available for this country yet', code: 'unsupported_country' };
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(result) };
    }

    let client;
    try {
      client = new RampClient();
    } catch (e) {
      return { statusCode: 503, headers: HEADERS, body: JSON.stringify({ ok: false, error: 'Ramp API is not configured - missing QUIDAX_RAMP_SECRET_KEY' }) };
    }

    // payment-methods
    if (action === 'payment-methods') {
      const currency = String(body.currency || body.from || 'ngn').toLowerCase();
      const side = String(body.side || 'on_ramp').toLowerCase();
      if (!VALID_SIDES.includes(side)) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ ok: false, error: 'Invalid side' }) };
      const { status, data } = await client.getPaymentMethods({ currency, side });
      if (status !== 200) return { statusCode: 502, headers: HEADERS, body: JSON.stringify({ ok: false, error: 'Failed to fetch payment methods', detail: data }) };
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(data) };
    }

    // banks
    if (action === 'banks') {
      const country = String(body.country || 'NG').toUpperCase();
      const { status, data } = await client.getBanks({ country });
      if (status !== 200) return { statusCode: 502, headers: HEADERS, body: JSON.stringify({ ok: false, error: 'Failed to fetch banks', detail: data }) };
      const banks = extractBanks(data);
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ ok: true, data: banks }) };
    }

    // capabilities - Buy/Sell UI builds from this
    if (action === 'capabilities') {
      const fiats = [{ code: 'ngn', source: 'seed' }, { code: 'ghs', source: 'seed' }];
      const countries = [{ code: 'NG', source: 'seed' }, { code: 'GH', source: 'seed' }];
      const assets = [
        { code: 'usdt', networks: ['bep20', 'erc20', 'solana', 'trc20', 'celo'], source: 'seed' },
        { code: 'usdc', networks: ['bep20', 'erc20', 'solana'], source: 'seed' },
        { code: 'cngn', networks: ['bep20'], source: 'seed' },
      ];
      const paymentMethods = { on_ramp: {}, off_ramp: {} };
      for (const f of fiats) {
        for (const side of ['on_ramp', 'off_ramp']) {
          try {
            const r = await client.getPaymentMethods({ currency: f.code, side });
            paymentMethods[side][f.code] = r.status === 200 ? extractPaymentMethods(r.data) : [];
          } catch { paymentMethods[side][f.code] = []; }
        }
      }
      const banks = {};
      for (const c of countries) {
        try {
          const r = await client.getBanks({ country: c.code });
          banks[c.code] = r.status === 200 ? extractBanks(r.data) : [];
        } catch { banks[c.code] = []; }
      }
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ ok: true, countries, fiats, assets, paymentMethods, banks, source: 'seed+dynamic', fetchedAt: new Date().toISOString() }) };
    }

    // buy-quote
    if (action === 'buy-quote') {
      const currency = String(body.currency || body.fiatCurrency || body.from_currency || body.fromCurrency || body.from || 'ngn').toLowerCase().split(' ')[0].split('(')[0];
      const token = String(body.token || body.cryptoCurrency || body.to_currency || body.toCurrency || body.to || 'usdt').toLowerCase().split(' ')[0].split('(')[0];
      const tokenNetwork = normNetwork(body.network || body.tokenNetwork || body.token_network || body.toNetwork || body.to_network || (typeof toRaw === 'string' ? parseCoinLabel(toRaw).network : ''));
      const fiatAmount = body.fiatAmount ?? body.fiat_amount ?? body.amount ?? body.fromAmount ?? body.from_amount ?? body.volume;
      if (!fiatAmount || isNaN(parseFloat(fiatAmount))) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ ok: false, error: 'Invalid amount' }) };
      if (!VALID_CURRENCIES.includes(currency)) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ ok: false, error: 'Invalid currency' }) };
      if (!VALID_TOKENS.includes(token)) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ ok: false, error: 'Invalid token' }) };
      if (!tokenNetwork) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ ok: false, error: 'Network required' }) };
      const { status, data } = await client.getBuyQuote({ currency, token, fiatAmount, tokenNetwork });
      if (status !== 200) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ ok: false, error: 'Quote unavailable', detail: data }) };
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(applyMarkupToQuote(data)) };
    }

    // sell-quote
    if (action === 'sell-quote') {
      const token = String(body.token || body.cryptoCurrency || body.from_currency || body.fromCurrency || body.from || 'usdt').toLowerCase().split(' ')[0].split('(')[0];
      const currency = String(body.currency || body.fiatCurrency || body.to_currency || body.toCurrency || body.to || 'ngn').toLowerCase().split(' ')[0].split('(')[0];
      const tokenNetwork = normNetwork(body.network || body.tokenNetwork || body.token_network || body.fromNetwork || body.from_network || (typeof fromRaw === 'string' ? parseCoinLabel(fromRaw).network : ''));
      const tokenAmount = body.tokenAmount ?? body.token_amount ?? body.amount ?? body.fromAmount ?? body.from_amount ?? body.volume;
      if (!tokenAmount || isNaN(parseFloat(tokenAmount))) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ ok: false, error: 'Invalid amount' }) };
      if (!VALID_CURRENCIES.includes(currency)) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ ok: false, error: 'Invalid currency' }) };
      if (!tokenNetwork) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ ok: false, error: 'Network required' }) };
      const { status, data } = await client.getSellQuote({ token, currency, tokenAmount, tokenNetwork });
      if (status !== 200) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ ok: false, error: 'Quote unavailable', detail: data }) };
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify(applyMarkupToQuote(data)) };
    }

    // initiate-buy
    if (action === 'initiate-buy') {
      const fiatCurrency = String(body.fiatCurrency || body.from_currency || body.fromCurrency || body.currency || body.from || 'ngn').toLowerCase().split(' ')[0].split('(')[0];
      const cryptoCurrency = String(body.cryptoCurrency || body.to_currency || body.toCurrency || body.token || body.to || 'usdt').toLowerCase().split(' ')[0].split('(')[0];
      const network = normNetwork(body.network || body.tokenNetwork || body.token_network || body.toNetwork || (typeof toRaw === 'string' ? parseCoinLabel(toRaw).network : ''));
      const fiatAmount = parseFloat(body.fiatAmount ?? body.fiat_amount ?? body.amount ?? body.fromAmount ?? body.from_amount);
      let walletAddressRaw = body.walletAddress || body.wallet_address || body.address || body.wallet || body.toAddress || body.to_address || '';
      let walletAddress = typeof walletAddressRaw === 'string' ? walletAddressRaw.trim() : (walletAddressRaw?.address || '');
      const customer = body.customer || { email: body.email || body.contactEmail || '', first_name: body.firstName || body.first_name || '', last_name: body.lastName || body.last_name || '' };
      const paymentMethod = body.paymentMethod || body.payment_method || undefined;
      if (!VALID_CURRENCIES.includes(fiatCurrency)) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ ok: false, error: 'Invalid fiat currency' }) };
      if (!VALID_TOKENS.includes(cryptoCurrency)) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ ok: false, error: 'Invalid token' }) };
      if (!network) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ ok: false, error: 'Network required' }) };
      if (!fiatAmount || fiatAmount <= 0) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ ok: false, error: 'Invalid amount' }) };
      if (!walletAddress) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ ok: false, error: 'Wallet address required' }) };
      if (!customer.email) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ ok: false, error: 'Email required' }) };
      const merchantReference = genReference();
      const { status, data } = await client.initiateOnRamp({
        fromCurrency: fiatCurrency, toCurrency: cryptoCurrency, fromAmount: fiatAmount, merchantReference,
        customer: { email: customer.email, first_name: customer.first_name || '', last_name: customer.last_name || '' },
        walletAddress: { address: walletAddress, network },
      });
      if (status !== 200) {
        const quidaxMsg = extractQuidaxMessage(data);
        return { statusCode: 502, headers: HEADERS, body: JSON.stringify({ ok: false, error: quidaxMsg || 'Quidax request failed', detail: data, httpStatus: status, stage: 'initiate-buy' }) };
      }
      const txn = extractTxn(data, 'buy');
      let confirmData = null;
      let bankDetails = {};
      try {
        const confirmRes = await client.confirmOnRamp({ merchantReference });
        if (confirmRes.status === 200) {
          confirmData = confirmRes.data;
          const cd = confirmRes.data?.data || confirmRes.data || {};
          bankDetails = { accountName: cd.account_name, accountNumber: cd.account_number, bankName: cd.bank_name, amount: cd.amount, amountExpected: cd.amount_expected, processorFee: cd.processor_fee, vat: cd.vat };
        }
      } catch (e) { console.error('[QuidaxRamp] confirmOnRamp error:', e.message); }
      // crypto_amount falls back to what frontend sent (quote) if Quidax
      // initiate response does not include it yet.
      const cryptoAmountForDb = toNum(txn.cryptoAmount) ?? toNum(body.cryptoAmount ?? body.crypto_amount ?? body.toAmount ?? body.to_amount ?? body.expectedCryptoAmount);
      // country = NG / GH user picked. ip_* = where user actually was (Admin).
      const ipFieldsBuy = await buildIpFields(event, body);
      await saveRampOrder({
        side: 'buy',
        merchant_reference: merchantReference,
        country: body.country || 'NG',
        fiat_currency: fiatCurrency,
        crypto_currency: cryptoCurrency,
        network,
        fiat_amount: fiatAmount,
        crypto_amount: cryptoAmountForDb,
        wallet_address: walletAddress,
        deposit_address: null,
        payment_url: txn.paymentUrl || null,
        payment_method: paymentMethod || null,
        bank_name: bankDetails.bankName || null,
        bank_code: null,
        account_number: bankDetails.accountNumber || null,
        customer_email: customer.email,
        customer_name: [customer.first_name, customer.last_name].filter(Boolean).join(' ') || null,
        ramp_status: txn.rampStatus || null,
        status: txn.status,
        tx_hash: txn.txHash || null,
        ...ipFieldsBuy,
        raw_response: JSON.stringify({ initiate: data, confirm: confirmData }).slice(0, 10000),
        last_synced: new Date().toISOString(),
      });
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ ok: true, reference: merchantReference, merchantReference, ...txn, ...bankDetails, raw: { initiate: data, confirm: confirmData } }) };
    }

    // initiate-sell
    if (action === 'initiate-sell') {
      const fiatCurrency = String(body.fiatCurrency || body.to_currency || body.toCurrency || body.currency || body.to || 'ngn').toLowerCase().split(' ')[0].split('(')[0];
      const cryptoCurrency = String(body.cryptoCurrency || body.from_currency || body.fromCurrency || body.token || body.from || 'usdt').toLowerCase().split(' ')[0].split('(')[0];
      const network = normNetwork(body.network || body.tokenNetwork || body.token_network || body.fromNetwork || (typeof fromRaw === 'string' ? parseCoinLabel(fromRaw).network : ''));
      const cryptoAmount = parseFloat(body.cryptoAmount ?? body.crypto_amount ?? body.tokenAmount ?? body.token_amount ?? body.amount ?? body.fromAmount ?? body.from_amount);
      const customer = body.customer || { email: body.email || body.contactEmail || '', first_name: body.firstName || body.first_name || '', last_name: body.lastName || body.last_name || '' };
      const bankCode = String(body.bankCode || body.bank_code || body.bankAccount?.code || '').trim();
      const accountNumber = String(body.accountNumber || body.account_number || body.bankAccount?.accountNumber || '').trim();
      const bankName = body.bankName || body.bank_name || '';
      if (!VALID_CURRENCIES.includes(fiatCurrency)) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ ok: false, error: 'Invalid fiat currency' }) };
      if (!VALID_TOKENS.includes(cryptoCurrency)) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ ok: false, error: 'Invalid token' }) };
      if (!network) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ ok: false, error: 'Network required' }) };
      if (!cryptoAmount || cryptoAmount <= 0) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ ok: false, error: 'Invalid amount' }) };
      if (!customer.email) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ ok: false, error: 'Email required' }) };
      if (!bankCode || !accountNumber) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ ok: false, error: 'Bank details required' }) };
      const merchantReference = genReference();
      const initRes = await client.initiateOffRamp({
        fromCurrency: cryptoCurrency, toCurrency: fiatCurrency, fromAmount: cryptoAmount, network, merchantReference,
        customer: { email: customer.email, first_name: customer.first_name || '', last_name: customer.last_name || '' },
      });
      if (initRes.status !== 200) {
        const quidaxMsg = extractQuidaxMessage(initRes.data);
        return { statusCode: 502, headers: HEADERS, body: JSON.stringify({ ok: false, error: quidaxMsg || 'Failed to initiate transaction', detail: initRes.data, httpStatus: initRes.status, stage: 'initiate-sell' }) };
      }
      const txn = extractTxn(initRes.data, 'sell');
      const bankRes = await client.addBankAccount({ merchantReference, bankCode, accountNumber });
      if (bankRes.status !== 200) {
        const quidaxMsg = extractQuidaxMessage(bankRes.data);
        return { statusCode: 502, headers: HEADERS, body: JSON.stringify({ ok: false, error: quidaxMsg || 'Failed to add bank account', detail: bankRes.data, httpStatus: bankRes.status, stage: 'initiate-sell' }) };
      }
      let confirmData = null;
      try {
        const confirmRes = await client.confirmOffRamp({ merchantReference });
        confirmData = confirmRes.data;
        if (confirmRes.status === 200) {
          const cTxn = extractTxn(confirmRes.data, 'sell');
          if (cTxn.depositAddress) txn.depositAddress = cTxn.depositAddress;
          if (cTxn.memo) txn.memo = cTxn.memo;
          if (cTxn.rampStatus) txn.rampStatus = cTxn.rampStatus;
          if (cTxn.status) txn.status = cTxn.status;
        }
      } catch (e) { console.error('[QuidaxRamp] confirmOffRamp error:', e.message); }
      // fiat fallback from frontend quote if Quidax does not return it yet
      const fiatAmountForDb = toNum(txn.fiatAmount) ?? toNum(body.fiatAmount ?? body.fiat_amount ?? body.toAmount ?? body.to_amount ?? body.expectedFiatAmount);
      // country = NG / GH user picked. ip_* = where user actually was (Admin).
      const ipFieldsSell = await buildIpFields(event, body);
      await saveRampOrder({
        side: 'sell',
        merchant_reference: merchantReference,
        country: body.country || 'NG',
        fiat_currency: fiatCurrency,
        crypto_currency: cryptoCurrency,
        network,
        fiat_amount: fiatAmountForDb,
        crypto_amount: cryptoAmount,
        wallet_address: null,
        deposit_address: txn.depositAddress || null,
        payment_url: null,
        payment_method: null,
        bank_name: bankName || null,
        bank_code: bankCode,
        account_number: accountNumber,
        customer_email: customer.email,
        customer_name: [customer.first_name, customer.last_name].filter(Boolean).join(' ') || null,
        ramp_status: txn.rampStatus || null,
        status: txn.status,
        tx_hash: txn.txHash || null,
        ...ipFieldsSell,
        raw_response: JSON.stringify({ initiate: initRes.data, bank: bankRes.data, confirm: confirmData }).slice(0, 10000),
        last_synced: new Date().toISOString(),
      });
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ ok: true, reference: merchantReference, merchantReference, ...txn, bankName, bankCode, accountNumber, raw: { initiate: initRes.data, confirm: confirmData } }) };
    }

    // track-on-ramp
    if (action === 'track-on-ramp') {
      const reference = body.merchantReference || body.reference || body.merchant_reference || body.id || body.orderId || '';
      if (!reference) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ ok: false, error: 'Reference required' }) };
      if (typeof reference === 'string' && reference.startsWith('TRX-')) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ ok: false, error: 'Merchant reference missing — cannot poll with Quidax transaction reference', stage: 'transaction status polling' }) };
      const resp = await client.getOnRampTransaction({ reference });
      if (resp.status !== 200) {
        const quidaxMsg = extractQuidaxMessage(resp.data);
        return { statusCode: 502, headers: HEADERS, body: JSON.stringify({ ok: false, error: quidaxMsg || 'Failed to fetch transaction', detail: resp.data, stage: 'transaction status polling', httpStatus: resp.status }) };
      }
      const txn = extractTxn(resp.data, 'buy');
      // FIX: keep the DB row fresh so Track page shows the new status
      if (supabase) {
        try {
          await supabase.from('QuidaxRampOrder').update({ status: txn.status, ramp_status: txn.rampStatus || null, tx_hash: txn.txHash || null }).eq('merchant_reference', reference);
        } catch {}
      }
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ ok: true, merchantReference: reference, ...txn, raw: resp.data }) };
    }

    // track-off-ramp
    if (action === 'track-off-ramp') {
      const reference = body.merchantReference || body.reference || body.merchant_reference || body.id || body.orderId || '';
      if (!reference) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ ok: false, error: 'Reference required' }) };
      if (typeof reference === 'string' && reference.startsWith('TRX-')) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ ok: false, error: 'Merchant reference missing — cannot poll with Quidax transaction reference', stage: 'transaction status polling' }) };
      const resp = await client.getOffRampTransaction({ reference });
      if (resp.status !== 200) {
        const quidaxMsg = extractQuidaxMessage(resp.data);
        return { statusCode: 502, headers: HEADERS, body: JSON.stringify({ ok: false, error: quidaxMsg || 'Failed to fetch transaction', detail: resp.data, stage: 'transaction status polling', httpStatus: resp.status }) };
      }
      const txn = extractTxn(resp.data, 'sell');
      // FIX: keep the DB row fresh so Track page shows the new status
      if (supabase) {
        try {
          await supabase.from('QuidaxRampOrder').update({ status: txn.status, ramp_status: txn.rampStatus || null, tx_hash: txn.txHash || null, deposit_address: txn.depositAddress || null }).eq('merchant_reference', reference);
        } catch {}
      }
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ ok: true, merchantReference: reference, ...txn, raw: resp.data }) };
    }

    // my-orders
    if (action === 'my-orders') {
      const email = body.email || body.customer?.email || '';
      if (!email) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ ok: false, error: 'Email required' }) };
      if (!supabase) return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ ok: true, data: [] }) };
      try {
        // FIX: don't order by created_at — your table uses created_date.
        // Ordering by a missing column made this return [] every time.
        const { data } = await supabase.from('QuidaxRampOrder').select('*').eq('customer_email', email).limit(50);
        const sorted = (data || []).sort((a, b) => new Date(b.created_date || b.created_at || 0) - new Date(a.created_date || a.created_at || 0));
        return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ ok: true, data: sorted }) };
      } catch (e) {
        return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ ok: true, data: [] }) };
      }
    }

    return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ ok: false, error: 'Unknown action', action }) };
  } catch (e) {
    console.error('[QuidaxRamp] Unhandled:', e.message);
    return { statusCode: 500, headers: HEADERS, body: JSON.stringify({ ok: false, error: e.message }) };
  }
}
