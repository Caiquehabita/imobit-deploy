import Stripe from 'stripe';

async function getCredentialsFromConnector() {
  const hostname = process.env.REPLIT_CONNECTORS_HOSTNAME;
  const xReplitToken = process.env.REPL_IDENTITY
    ? 'repl ' + process.env.REPL_IDENTITY
    : process.env.WEB_REPL_RENEWAL
      ? 'depl ' + process.env.WEB_REPL_RENEWAL
      : null;

  if (!xReplitToken || !hostname) {
    return null;
  }

  const connectorName = 'stripe';
  const isProduction = process.env.REPLIT_DEPLOYMENT === '1';
  const targetEnvironment = isProduction ? 'production' : 'development';

  try {
    const url = new URL(`https://${hostname}/api/v2/connection`);
    url.searchParams.set('include_secrets', 'true');
    url.searchParams.set('connector_names', connectorName);
    url.searchParams.set('environment', targetEnvironment);

    const response = await fetch(url.toString(), {
      headers: {
        'Accept': 'application/json',
        'X-Replit-Token': xReplitToken
      }
    });

    const data = await response.json();
    const connectionSettings = data.items?.[0];

    if (connectionSettings?.settings?.publishable && connectionSettings?.settings?.secret) {
      return {
        publishableKey: connectionSettings.settings.publishable,
        secretKey: connectionSettings.settings.secret,
      };
    }
  } catch (err) {
    console.log('[Stripe] Connector failed, trying env vars fallback');
  }

  return null;
}

async function getCredentials() {
  const connectorCreds = await getCredentialsFromConnector();
  if (connectorCreds) {
    return connectorCreds;
  }

  const secretKey = process.env.STRIPE_SECRET_KEY;
  const publishableKey = process.env.STRIPE_PUBLISHABLE_KEY;

  if (secretKey && publishableKey) {
    console.log('[Stripe] Using environment variable keys');
    return { publishableKey, secretKey };
  }

  throw new Error('Stripe credentials not found: neither connector nor env vars available');
}

export async function getUncachableStripeClient() {
  const { secretKey } = await getCredentials();
  return new Stripe(secretKey, {
    apiVersion: '2025-08-27.basil' as any,
  });
}

export async function getStripePublishableKey() {
  const { publishableKey } = await getCredentials();
  return publishableKey;
}

export async function getStripeSecretKey() {
  const { secretKey } = await getCredentials();
  return secretKey;
}

let stripeSync: any = null;
let stripeSyncChecked = false;

export async function getStripeSync(): Promise<any | null> {
  if (stripeSyncChecked) return stripeSync;

  stripeSyncChecked = true;

  try {
    const { StripeSync } = await import('stripe-replit-sync');
    const secretKey = await getStripeSecretKey();

    const sync = new StripeSync({
      poolConfig: {
        connectionString: process.env.DATABASE_URL!,
        max: 2,
      },
      stripeSecretKey: secretKey,
    });

    await sync.getAccountId();

    stripeSync = sync;
    console.log('[Stripe] StripeSync verified and ready');
  } catch (err: any) {
    stripeSync = null;
    console.warn('[Stripe] StripeSync disabled — restricted key lacks required permissions. Basic Stripe operations (products, checkout, webhooks) will still work:', err.message);
  }

  return stripeSync;
}
