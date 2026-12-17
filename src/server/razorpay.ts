import crypto from 'crypto';

const EPHEMERAL_TEST_SECRET = crypto.randomBytes(24).toString('hex');

export interface RazorpayOrderResult {
  orderId: string;
  amountPaise: number;
  currency: string;
  keyId: string;
  mode: 'razorpay_test_live_api' | 'razorpay_test_simulator';
}

export function isRazorpayConfigured(): boolean {
  return Boolean(process.env['RAZORPAY_KEY_ID'] && process.env['RAZORPAY_KEY_SECRET']);
}

export function getRazorpayTestKeyId(): string {
  return process.env['RAZORPAY_KEY_ID'] || 'rzp_test_campus_sandbox';
}

function getRazorpaySecret(): string {
  return process.env['RAZORPAY_KEY_SECRET'] || EPHEMERAL_TEST_SECRET;
}

export async function createRazorpayTestOrder(params: {
  amountInr: number;
  receipt: string;
  campaignId: number;
}): Promise<RazorpayOrderResult> {
  const amountPaise = Math.round(params.amountInr * 100);
  const keyId = process.env['RAZORPAY_KEY_ID'];
  const keySecret = process.env['RAZORPAY_KEY_SECRET'];

  if (keyId && keySecret && keyId.startsWith('rzp_test_')) {
    try {
      const basicAuth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
      const response = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${basicAuth}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: amountPaise,
          currency: 'INR',
          receipt: params.receipt,
          notes: {
            campaignId: String(params.campaignId),
            platform: 'CampusCause',
            mode: 'test',
          },
        }),
      });
      if (response.ok) {
        const data = (await response.json()) as { id: string; amount: number; currency: string };
        return {
          orderId: data.id,
          amountPaise: data.amount,
          currency: data.currency,
          keyId,
          mode: 'razorpay_test_live_api',
        };
      }
    } catch (error) {
      console.error('Razorpay test API fallback to local test sandbox:', error);
    }
  }

  // Secure deterministic test order in sandbox mode (live payments disabled)
  const orderId = `order_test_${crypto.randomBytes(8).toString('hex')}`;
  return {
    orderId,
    amountPaise,
    currency: 'INR',
    keyId: getRazorpayTestKeyId(),
    mode: 'razorpay_test_simulator',
  };
}

export function generateTestCheckoutSignature(orderId: string, paymentId: string): string {
  return crypto
    .createHmac('sha256', getRazorpaySecret())
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
}

export function verifyRazorpaySignature(params: {
  orderId: string;
  paymentId: string;
  signature: string;
}): boolean {
  const expected = crypto
    .createHmac('sha256', getRazorpaySecret())
    .update(`${params.orderId}|${params.paymentId}`)
    .digest('hex');

  const sigBuf = Buffer.from(params.signature);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}

export function verifyRazorpayWebhookSignature(rawBody: string, signatureHeader: string): boolean {
  const secret = process.env['RAZORPAY_WEBHOOK_SECRET'] || getRazorpaySecret();
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  const sigBuf = Buffer.from(signatureHeader);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}
