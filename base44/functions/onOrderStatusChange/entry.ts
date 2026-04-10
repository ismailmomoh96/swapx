import { createClientFromRequest } from 'npm:@base44/sdk@0.8.23';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const payload = await req.json();

    const { data, old_data } = payload;

    // Only proceed if status actually changed and there's an email
    if (!data?.email) {
      return Response.json({ skipped: true, reason: 'No email on order' });
    }

    if (!old_data || data.status === old_data.status) {
      return Response.json({ skipped: true, reason: 'Status unchanged' });
    }

    // Fire the email function
    await base44.asServiceRole.functions.invoke('sendOrderStatusEmail', {
      order_id: data.order_id,
      token: data.token,
      email: data.email,
      status: data.status,
      from_currency: data.from_currency,
      to_currency: data.to_currency,
      from_amount: data.from_amount,
      to_amount: data.to_amount,
      deposit_address: data.deposit_address,
      recipient_address: data.recipient_address,
    });

    return Response.json({ triggered: true });
  } catch (error) {
    console.error('onOrderStatusChange error:', error.message);
    return Response.json({ error: error.message }, { status: 500 });
  }
});