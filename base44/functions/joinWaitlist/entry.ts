import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const { email, type = 'buy' } = await req.json();

    if (!email) {
      return Response.json({ error: 'Email is required' }, { status: 400 });
    }

    // Check for duplicate
    const existing = await base44.asServiceRole.entities.WaitlistEntry.filter({ email });
    if (existing && existing.length > 0) {
      return Response.json({ alreadyExists: true });
    }

    // Save to DB
    await base44.asServiceRole.entities.WaitlistEntry.create({ email, type });

    // Send confirmation email (non-blocking — don't fail the request if email fails)
    base44.asServiceRole.integrations.Core.SendEmail({
      to: email,
      subject: 'Welcome to the SwapX Buy & Sell Waitlist',
      body: `Hello,

Thank you for joining the SwapX Buy & Sell waitlist.

We are currently finalizing our fiat buy and sell services and will notify you as soon as they become available.

As a waitlist member, you'll be among the first to know when Buy & Sell launches.

Thank you for your interest in SwapX.

The SwapX Team`,
    }).catch(() => {});

    return Response.json({ success: true });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});