# Jalify — Production Deployment Checklist

Review and complete every item below before moving from Test/Staging to Production:

## 1. Secrets & Authentication
- [ ] Replace `JWT_SECRET` with a cryptographically random 64-byte secret.
- [ ] Set `NODE_ENV=production`, `COOKIE_SECURE=true`, and configure `COOKIE_SAME_SITE` appropriately for your domain topology.
- [ ] Run `npm run bootstrap:admin` with a strong unique admin password, then remove `ADMIN_BOOTSTRAP_PASSWORD` from the runtime environment.

## 2. Database
- [ ] Provision a managed MongoDB replica set (e.g., MongoDB Atlas) so `withOptionalTransaction()` executes full ACID multi-document transactions.
- [ ] Ensure `USE_IN_MEMORY_DB=false` in production.
- [ ] Verify automated daily database backups and point-in-time recovery.

## 3. Razorpay Configuration
- [ ] Switch from `rzp_test_...` keys to live `rzp_live_...` keys only after end-to-end verification in Razorpay Test Mode.
- [ ] Set valid `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`; the server refuses to start in production without them.
- [ ] Set `PAYMENT_SIMULATOR_ENABLED=false`; the server refuses to start in production if it is enabled.
- [ ] Configure the Razorpay Dashboard Webhook URL to `https://<api-domain>/api/payments/webhook` and subscribe to `payment.created`, `payment.authorized`, `payment.captured`, `payment.failed`, and `order.paid`.
- [ ] Set a separate `RAZORPAY_WEBHOOK_SECRET` matching the webhook secret configured in the Razorpay Dashboard.
- [ ] Before enabling the new unique active-order index, resolve any existing duplicate `created` payment records for the same application; no data backfill is required for otherwise valid payment records.

## 4. Email & Private Document Storage
- [ ] Configure real SMTP credentials (`EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USER`, `EMAIL_PASSWORD`) and verify SPF/DKIM/DMARC records.
- [ ] For multi-instance or container deployments, implement the S3 or Cloudinary private-object adapter inside `server/src/services/storageService.js` so resumes are persisted outside ephemeral container filesystems.

## 5. Legal & Compliance Review
- [ ] Have legal counsel review `client/src/pages/LegalPage.jsx` (Privacy Policy, Terms and Conditions, Refund and Cancellation Policy) and insert official company entity details, address, and grievance contact before launch.
