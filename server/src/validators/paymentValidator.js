import { z } from 'zod';

export const createOrderSchema = z.object({
  applicationObjectId: z.string().trim().min(1, 'Application ID is required'),
});

export const verifyPaymentSchema = z.object({
  razorpayOrderId: z.string().trim().min(1, 'Order ID is required'),
  razorpayPaymentId: z.string().trim().min(1, 'Payment ID is required'),
  razorpaySignature: z.string().trim().min(1, 'Payment signature is required'),
});

export const paymentFailureSchema = z.object({
  razorpayOrderId: z.string().trim().min(1, 'Order ID is required'),
  reason: z.string().trim().max(500).optional(),
});

export const simulatedPaymentSchema = z.object({
  razorpayOrderId: z.string().trim().min(1, 'Order ID is required'),
  outcome: z.enum(['success', 'failure']),
});
