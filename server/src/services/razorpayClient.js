import Razorpay from 'razorpay';
import { env, isRazorpayConfigured } from '../config/env.js';

export function getRazorpayClient() {
  if (!isRazorpayConfigured()) return null;
  return new Razorpay({
    key_id: env.razorpayKeyId,
    key_secret: env.razorpayKeySecret,
  });
}
