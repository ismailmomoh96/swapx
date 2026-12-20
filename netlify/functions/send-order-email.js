// netlify/functions/send-order-email.js
// Sends order email via Resend from orders@swapx.pro
// Env vars in Netlify: RESEND_API_KEY (secret), EMAIL_FROM = SwapX <orders@swapx.pro>

export const handler = async (event) => {
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Content-Type": "application/json",
  };

  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 200, headers, body: "" };
  }

  if (event.httpMethod !== "POST") {
    return { statusCode: 405, headers, body: JSON.stringify({ error: "Method not allowed" }) };
  }

  try {
    const data = JSON.parse(event.body || "{}");
    const { to, orderId, type, fromAmount, fromCurrency, toAmount, toCurrency, status, payAddress } = data;

    if (!to || !orderId) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: "Missing to or orderId" }) };
    }

    const apiKey = process.env.RESEND_API_KEY;
    const from = process.env.EMAIL_FROM || "SwapX <orders@swapx.pro>";

    if (!apiKey) {
      return { statusCode: 500, headers, body: JSON.stringify({ error: "RESEND_API_KEY not set" }) };
    }

    const orderType = (type || "Swap").toUpperCase();
    const orderStatus = (status || "PENDING").toUpperCase();

    const subject = `SwapX Order ${orderId} - ${orderType} ${orderStatus}`;

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #0f172a; color: #ffffff; padding: 24px; border-radius: 12px;">
        <h2 style="margin: 0 0 8px 0;">SwapX</h2>
        <p style="color: #94a3b8; margin: 0 0 20px 0;">Your order update</p>
        <p><strong>Order ID:</strong> ${orderId}</p>
        <p><strong>Type:</strong> ${orderType}</p>
        <p><strong>Status:</strong> ${orderStatus}</p>
        <p><strong>You send:</strong> ${fromAmount || "-"} ${fromCurrency || ""}</p>
        <p><strong>You receive:</strong> ${toAmount || "-"} ${toCurrency || ""}</p>
        ${payAddress ? `<p><strong>Pay to:</strong><br/><span style="word-break: break-all;">${payAddress}</span></p>` : ""}
        <p style="margin-top: 20px;">Track your order here: <a href="https://swapx.pro/track" style="color: #38bdf8;">swapx.pro/track</a><br/>Enter your Order ID: <strong>${orderId}</strong></p>
        <p style="color: #94a3b8; font-size: 12px; margin-top: 24px;">If you did not create this order, ignore this email.<br/>Support: support@swapx.pro</p>
      </div>
    `;

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject,
        html,
      }),
    });

    const result = await res.json().catch(() => ({}));

    if (!res.ok) {
      return { statusCode: 500, headers, body: JSON.stringify({ error: result.message || "Resend failed", details: result }) };
    }

    return { statusCode: 200, headers, body: JSON.stringify({ ok: true, id: result.id }) };
  } catch (err) {
    return { statusCode: 500, headers, body: JSON.stringify({ error: err.message }) };
  }
};