import { createClientFromRequest } from 'npm:@base44/sdk@0.8.23';

const STATUS_MESSAGES = {
  NEW: {
    subject: '🎉 Order Created – SwapX',
    headline: 'Your Swap Order is Created!',
    body: 'Your order has been created successfully. Please send the exact amount shown to the deposit address to begin your swap.',
  },
  PENDING: {
    subject: '⏳ Payment Received – SwapX Order Update',
    headline: 'Payment Received',
    body: 'Great news! We have received your deposit and your order is now queued for processing.',
  },
  EXCHANGE: {
    subject: '🔄 Swapping in Progress – SwapX Order Update',
    headline: 'Swap in Progress',
    body: 'Your funds are currently being exchanged. This usually takes just a few minutes.',
  },
  WITHDRAW: {
    subject: '🚀 Sending Funds – SwapX Order Update',
    headline: 'Sending Your Funds',
    body: 'The exchange is complete and we are now sending your funds to the destination address.',
  },
  DONE: {
    subject: '✅ Swap Completed – SwapX Order Update',
    headline: 'Swap Completed!',
    body: 'Your swap is complete. The funds have been sent to your destination address.',
  },
  EXPIRED: {
    subject: '⚠️ Order Expired – SwapX Order Update',
    headline: 'Order Expired',
    body: 'Your order has expired because the deposit was not received in time. Please create a new swap if you still wish to exchange funds.',
  },
  EMERGENCY: {
    subject: '🚨 Action Required – SwapX Order Update',
    headline: 'Emergency: Manual Action Required',
    body: 'There was an issue with your order that requires manual attention. Please contact our support team with your Order ID and we will resolve this promptly.',
  },
};

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const payload = await req.json();

    const { order_id, email, status, from_currency, to_currency, from_amount, to_amount, recipient_address, deposit_address, token } = payload;

    if (!email || !status) {
      return Response.json({ skipped: true, reason: 'No email or status' });
    }

    const msg = STATUS_MESSAGES[status];
    if (!msg) {
      return Response.json({ skipped: true, reason: `No template for status: ${status}` });
    }

    const trackUrl = `https://swapx.pro/track?id=${order_id}&token=${token || ''}`;

    const emailBody = `
<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"></head>
<body style="margin:0;padding:0;background:#0d1117;font-family:Inter,sans-serif;color:#e6edf3;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#0d1117;padding:32px 0;">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" style="background:#161b22;border-radius:16px;overflow:hidden;border:1px solid #30363d;max-width:560px;width:100%;">
        <!-- Header -->
        <tr>
          <td style="background:linear-gradient(135deg,#00d4ff22,#7c3aed22);padding:28px 32px;border-bottom:1px solid #30363d;">
            <p style="margin:0;font-size:22px;font-weight:700;color:#fff;">⚡ SwapX</p>
            <p style="margin:6px 0 0;font-size:13px;color:#8b949e;">Non-custodial crypto exchange</p>
          </td>
        </tr>
        <!-- Body -->
        <tr>
          <td style="padding:32px;">
            <h2 style="margin:0 0 12px;font-size:20px;color:#00d4ff;">${msg.headline}</h2>
            <p style="margin:0 0 24px;font-size:15px;color:#c9d1d9;line-height:1.6;">${msg.body}</p>

            <!-- Order Details -->
            <table width="100%" cellpadding="0" cellspacing="0" style="background:#0d1117;border-radius:10px;border:1px solid #30363d;margin-bottom:24px;">
              <tr><td style="padding:16px 20px;">
                <p style="margin:0 0 12px;font-size:12px;text-transform:uppercase;letter-spacing:.08em;color:#8b949e;font-weight:600;">Order Details</p>
                <table width="100%" cellpadding="4" cellspacing="0">
                  <tr>
                    <td style="font-size:13px;color:#8b949e;">Order ID</td>
                    <td style="font-size:13px;color:#e6edf3;text-align:right;font-family:monospace;">${order_id}</td>
                  </tr>
                  <tr>
                    <td style="font-size:13px;color:#8b949e;">You sent</td>
                    <td style="font-size:13px;color:#e6edf3;text-align:right;">${from_amount} ${from_currency}</td>
                  </tr>
                  <tr>
                    <td style="font-size:13px;color:#8b949e;">You receive</td>
                    <td style="font-size:13px;color:#00d4ff;text-align:right;font-weight:600;">≈${to_amount} ${to_currency}</td>
                  </tr>
                  <tr>
                    <td style="font-size:13px;color:#8b949e;">Status</td>
                    <td style="font-size:13px;color:#e6edf3;text-align:right;">${status}</td>
                  </tr>
                  ${deposit_address ? `<tr>
                    <td style="font-size:13px;color:#8b949e;padding-top:8px;">Deposit Address</td>
                    <td style="font-size:12px;color:#e6edf3;text-align:right;font-family:monospace;word-break:break-all;">${deposit_address}</td>
                  </tr>` : ''}
                  ${recipient_address ? `<tr>
                    <td style="font-size:13px;color:#8b949e;padding-top:8px;">Receive Address</td>
                    <td style="font-size:12px;color:#e6edf3;text-align:right;font-family:monospace;word-break:break-all;">${recipient_address}</td>
                  </tr>` : ''}
                </table>
              </td></tr>
            </table>

            <a href="${trackUrl}" style="display:block;text-align:center;background:#00d4ff;color:#0d1117;text-decoration:none;font-weight:700;font-size:14px;padding:14px 24px;border-radius:10px;">Track Your Order →</a>
          </td>
        </tr>
        <!-- Footer -->
        <tr>
          <td style="padding:20px 32px;border-top:1px solid #30363d;text-align:center;">
            <p style="margin:0;font-size:12px;color:#8b949e;">Need help? Email us at <a href="mailto:support@swapx.pro" style="color:#00d4ff;">support@swapx.pro</a></p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

    await base44.asServiceRole.integrations.Core.SendEmail({
      to: email,
      subject: msg.subject,
      body: emailBody,
      from_name: 'SwapX',
    });

    return Response.json({ sent: true, to: email, status });
  } catch (error) {
    console.error('sendOrderStatusEmail error:', error.message);
    return Response.json({ error: error.message }, { status: 500 });
  }
});