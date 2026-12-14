/** สิ่งที่ระบบต้องการจาก payment gateway ต่อ Stripe หรือ Omise โดยเขียน object แบบนี้อีกตัว */
export interface PaymentProvider {
  name: string
  createCheckout(input: { bookingId: string; amount: number; idempotencyKey: string }): Promise<{ url: string }>
  refund(input: { chargeId: string; amount: number; idempotencyKey: string }): Promise<{ refundId: string }>
}

export const mockProvider: PaymentProvider = {
  name: 'mock',
  async createCheckout({ bookingId }) {
    return { url: `/pay/${bookingId}` }
  },
  async refund({ idempotencyKey }) {
    // key เดิมได้ id เดิม เหมือน gateway จริง
    return { refundId: `mock_refund_${idempotencyKey}` }
  },
}
