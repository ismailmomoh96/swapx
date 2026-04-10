import { createClientFromRequest } from 'npm:@base44/sdk@0.8.23';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const payload = await req.json();

    const { data, old_data } = payload;

    if (!old_data || data.status === old_data.status) {
      return Response.json({ skipped: true, reason: 'Status unchanged' });
    }

    // Build recipient list
    const recipients = new Set();

    // Logged-in user: always include their account email
    if (data?.user_id) {
      try {
        const user = await base44.asServiceRole.entities.User.get(data.user_id);
        if (user?.email) recipients.add(user.email);
      } catch (e) {
        console.warn('Could not fetch user email:', e.message);
      }
    }

    // Optional email (guest or secondary)
    if (data?.email) recipients.add(data.email);

    if (recipients.size === 0) {
      return Response.json({ skipped: true, reason: 'No email recipients' });
    }

    for (const recipientEmail of recipients) {
      await base44.asServiceRole.functions.invoke('sendOrderStatusEmail', {
        order_id: data.order_id,
        token: data.token,
        email: recipientEmail,
        status: data.status,
        from_currency: data.from_currency,
        to_currency: data.to_currency,
        from_amount: data.from_amount,
        to_amount: data.to_amount,
        deposit_address: data.deposit_address,
        recipient_address: data.recipient_address,
      });
    }

    return Response.json({ triggered: true });
  } catch (error) {
    console.error('onOrderStatusChange error:', error.message);
    return Response.json({ error: error.message }, { status: 500 });
  }
});