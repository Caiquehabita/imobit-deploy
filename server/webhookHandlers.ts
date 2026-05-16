import { getStripeSync, getUncachableStripeClient } from './stripeClient';

export class WebhookHandlers {
  static async processWebhook(payload: Buffer, signature: string): Promise<void> {
    if (!Buffer.isBuffer(payload)) {
      throw new Error(
        'STRIPE WEBHOOK ERROR: Payload must be a Buffer. ' +
        'Received type: ' + typeof payload + '. ' +
        'This usually means express.json() parsed the body before reaching this handler. ' +
        'FIX: Ensure webhook route is registered BEFORE app.use(express.json()).'
      );
    }

    const sync = await getStripeSync();

    if (sync) {
      await sync.processWebhook(payload, signature);
      return;
    }

    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!webhookSecret) {
      throw new Error(
        'STRIPE WEBHOOK ERROR: STRIPE_WEBHOOK_SECRET is not set and StripeSync is unavailable. ' +
        'Set the STRIPE_WEBHOOK_SECRET environment variable to enable webhook verification.'
      );
    }
    const stripe = await getUncachableStripeClient();
    const event = stripe.webhooks.constructEvent(payload, signature, webhookSecret);
    console.log('[Stripe Webhook] Event received (native):', event.type);
  }
}
