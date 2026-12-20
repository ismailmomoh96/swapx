// src/lib/orderEmail.js
// Helper: call send-order-email function after Swap / Buy / Sell
// Never blocks order creation if email fails

export async function sendOrderEmail({ to, orderId, type, fromAmount, fromCurrency, toAmount, toCurrency, status, payAddress }) {
  try {
    if (!to || !orderId) return;
    await fetch("/.netlify/functions/send-order-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        to,
        orderId,
        type: type || "Swap",
        fromAmount,
        fromCurrency,
        toAmount,
        toCurrency,
        status: status || "PENDING",
        payAddress,
      }),
    });
  } catch (e) {
    // Email failed - ignore, order is still created
    console.log("Email failed, order still saved:", e.message);
  }
}