import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import request from 'supertest';
import ExcelJS from 'exceljs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';

import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import {
  env,
  isPaymentSimulatorEnabled,
  validatePaymentConfiguration,
} from '../src/config/env.js';
import { createApp } from '../src/app.js';
import { ensureInitialSeedData } from '../src/jobs/seedData.js';
import { hashPassword } from '../src/utils/crypto.js';
import User from '../src/models/User.js';
import Internship from '../src/models/Internship.js';
import Assessment from '../src/models/Assessment.js';
import Application from '../src/models/Application.js';
import Payment from '../src/models/Payment.js';
import Question from '../src/models/Question.js';

const mockRazorpayClient = vi.hoisted(() => ({
  enabled: true,
  orders: {
    create: vi.fn(async () => ({
      id: `order_test_${Date.now()}_${Math.random().toString(16).slice(2)}`,
    })),
    fetchPayments: vi.fn(),
  },
  payments: { fetch: vi.fn() },
}));

vi.mock('../src/services/razorpayClient.js', () => ({
  getRazorpayClient: () => (mockRazorpayClient.enabled ? mockRazorpayClient : null),
}));

let mongod;
let app;

const PDF_BUFFER = Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<<>>\n%%EOF', 'utf8');
const FAKE_PDF_BUFFER = Buffer.from('NOT_A_REAL_PDF_FILE_CONTENT', 'utf8');

function extractCookie(res) {
  const setCookie = res.headers['set-cookie'];
  if (!setCookie || setCookie.length === 0) return '';
  return setCookie[0].split(';')[0];
}

function signWebhook(payload, secret = env.razorpayWebhookSecret) {
  const body = JSON.stringify(payload);
  return {
    body,
    signature: crypto.createHmac('sha256', secret).update(body).digest('hex'),
  };
}

function postWebhook(payload, eventId, signatureOverride) {
  const signed = signWebhook(payload);
  return request(app)
    .post('/api/payments/webhook')
    .set('Content-Type', 'application/json')
    .set('x-razorpay-signature', signatureOverride || signed.signature)
    .set('x-razorpay-event-id', eventId)
    .send(signed.body);
}

describe('Jalify Platform Backend Integration Tests', () => {
  let candidateCookie = '';
  let candidate2Cookie = '';
  let adminCookie = '';
  let webInternId = '';
  let marketingInternId = '';
  let candidateId = '';
  let candidateResumeDocId = '';
  let applicationObjectId = '';
  let applicationIdStr = '';
  let secondApplicationObjectId = '';
  let orderId = '';
  let assessmentId = '';

  beforeAll(async () => {
    env.razorpayKeyId = 'rzp_test_jalifyfixture';
    env.razorpayKeySecret = 'test-key-secret-for-jalify';
    env.razorpayWebhookSecret = 'test-webhook-secret-for-jalify';
    env.paymentSimulatorEnabled = true;
    process.env.PAYMENT_SIMULATOR_ENABLED = 'true';
    mongod = await MongoMemoryServer.create();
    await connectDatabase(mongod.getUri());
    await ensureInitialSeedData();
    app = createApp();

    // Create Admin user securely for admin tests
    const adminPasswordHash = await hashPassword('AdminStrong123!');
    await User.create({
      name: 'Jalify Admin',
      email: 'admin@jalify.example',
      passwordHash: adminPasswordHash,
      role: 'admin',
      isEmailVerified: true,
    });

    const internships = await Internship.find().sort({ displayOrder: 1 });
    webInternId = internships.find((i) => i.slug === 'web-development-intern')._id.toString();
    marketingInternId = internships.find((i) => i.slug === 'digital-marketing-intern')._id.toString();
  });

  afterAll(async () => {
    await disconnectDatabase();
    if (mongod) await mongod.stop();
    // Clean up test uploaded files
    const entries = await fs.readdir(env.uploadDir).catch(() => []);
    for (const entry of entries) {
      if (entry !== '.gitkeep') {
        await fs.rm(path.join(env.uploadDir, entry), { recursive: true, force: true });
      }
    }
  });

  it('1. Registers a new candidate account and hashes password', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Aarav Sharma',
      email: 'aarav@example.com',
      password: 'Password123',
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.role).toBe('candidate');
    expect(res.body.data.user.passwordHash).toBeUndefined();
    candidateCookie = extractCookie(res);
    expect(candidateCookie).toContain('jalify_token=');

    // Verify email with issued test token
    const verifyRes = await request(app)
      .post('/api/auth/verify-email')
      .send({ token: res.body.data.verificationToken });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.user.isEmailVerified).toBe(true);
  });

  it('2. Prevents duplicate account registration with same email', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Aarav Duplicate',
      email: 'aarav@example.com',
      password: 'Password123',
    });
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('EMAIL_EXISTS');
  });

  it('3. Logs in candidate with valid credentials and rejects wrong password', async () => {
    const badRes = await request(app).post('/api/auth/login').send({
      email: 'aarav@example.com',
      password: 'WrongPassword1',
    });
    expect(badRes.status).toBe(401);

    const okRes = await request(app).post('/api/auth/login').send({
      email: 'aarav@example.com',
      password: 'Password123',
    });
    expect(okRes.status).toBe(200);
    candidateCookie = extractCookie(okRes);

    // Register second candidate for cross-user authorization tests
    const c2Res = await request(app).post('/api/auth/register').send({
      name: 'Neha Verma',
      email: 'neha@example.com',
      password: 'Password123',
    });
    expect(c2Res.status).toBe(201);
    candidate2Cookie = extractCookie(c2Res);
  });

  it('5. Validates resume PDF upload magic bytes and rejects non-PDFs', async () => {
    const badUpload = await request(app)
      .post('/api/applications/upload-documents')
      .set('Cookie', candidateCookie)
      .attach('resume', FAKE_PDF_BUFFER, {
        filename: 'fake.pdf',
        contentType: 'application/pdf',
      });

    expect(badUpload.status).toBe(400);
    expect(badUpload.body.code).toBe('INVALID_PDF_SIGNATURE');

    const okUpload = await request(app)
      .post('/api/applications/upload-documents')
      .set('Cookie', candidateCookie)
      .attach('resume', PDF_BUFFER, {
        filename: 'aarav-resume.pdf',
        contentType: 'application/pdf',
      });

    expect(okUpload.status).toBe(200);
    expect(okUpload.body.data.documents.resume.documentId).toBeTruthy();
    candidateResumeDocId = okUpload.body.data.documents.resume.documentId;

    const profileRes = await request(app)
      .get('/api/candidate/profile')
      .set('Cookie', candidateCookie);
    candidateId = profileRes.body.data.candidate._id;
  });

  it('4 & 6. Submits application, generates unique application ID, and prevents duplicate role application', async () => {
    const payload = {
      internshipId: webInternId,
      personalInfo: {
        fullName: 'Aarav Sharma',
        email: 'aarav@example.com',
        mobileNumber: '+919876543210',
        whatsappNumber: '+919876543210',
        dateOfBirth: '2004-05-14',
        gender: 'Male',
        city: 'Pune',
        state: 'Maharashtra',
        country: 'India',
      },
      educationalInfo: {
        highestQualification: 'BTech',
        specialization: 'Computer Science',
        collegeName: 'Pune Institute of Technology',
        currentYearOrSemester: '6th Semester',
        graduationYear: 2027,
        cgpaOrPercentage: '8.4 CGPA',
        class10Percentage: 89,
        class12Percentage: 86,
        hasActiveBacklogs: false,
        backlogCount: 0,
      },
      professionalInfo: {
        preferredRole: 'Web Development Intern',
        skills: ['React', 'Node.js', 'MongoDB'],
        previousInternshipExperience: '',
        previousWorkExperience: '',
        projectsCompleted: 'Built an issue tracker using React and Express.',
        githubUrl: 'https://github.com/aarav-demo',
        linkedinUrl: 'https://linkedin.com/in/aarav-demo',
        portfolioUrl: '',
        reasonForJoining: 'To gain practical remote engineering mentorship.',
        availabilityDate: '2026-12-15',
      },
      consent: {
        accurateInfo: true,
        unpaidAcknowledged: true,
        durationAcknowledged: true,
        noJobGuaranteeAcknowledged: true,
        termsAccepted: true,
        feePolicyAccepted: true,
      },
    };

    const res = await request(app)
      .post('/api/applications')
      .set('Cookie', candidateCookie)
      .send(payload);

    expect(res.status).toBe(201);
    applicationObjectId = res.body.data.application._id;
    applicationIdStr = res.body.data.application.applicationId;
    expect(applicationIdStr).toMatch(/^JLF-\d{4}-[A-Z0-9]{6}$/);
    expect(res.body.data.application.paymentStatus).toBe('unpaid');
    expect(res.body.data.application.assessmentStatus).toBe('locked');

    // Duplicate same-role application in same drive must be blocked
    const dupRes = await request(app)
      .post('/api/applications')
      .set('Cookie', candidateCookie)
      .send(payload);
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.code).toBe('DUPLICATE_APPLICATION');

    // Submit a second role application with waiver request to test webhook & waiver flow
    const marketingRes = await request(app)
      .post('/api/applications')
      .set('Cookie', candidateCookie)
      .send({
        ...payload,
        internshipId: marketingInternId,
        professionalInfo: {
          ...payload.professionalInfo,
          preferredRole: 'Digital Marketing Intern',
        },
        feeWaiverRequest: {
          requested: true,
          reason: 'Requesting financial hardship fee waiver for this semester.',
        },
      });
    expect(marketingRes.status).toBe(201);
    secondApplicationObjectId = marketingRes.body.data.application._id;
    expect(marketingRes.body.data.application.applicationId).not.toBe(applicationIdStr);
  });

  it('10. Blocks unauthorized assessment start before payment verification', async () => {
    const startRes = await request(app)
      .post('/api/assessments/start')
      .set('Cookie', candidateCookie)
      .send({ applicationObjectId });

    expect(startRes.status).toBe(403);
    expect(startRes.body.code).toBe('ASSESSMENT_LOCKED');
  });

  it('7 & 8. Verifies Razorpay checkout signatures and refuses simulated payment unlocks', async () => {
    const savedCredentials = {
      keyId: env.razorpayKeyId,
      keySecret: env.razorpayKeySecret,
      webhookSecret: env.razorpayWebhookSecret,
    };
    env.razorpayKeyId = '';
    env.razorpayKeySecret = '';
    mockRazorpayClient.enabled = false;
    env.paymentSimulatorEnabled = false;

    const simulatorDisabled = await request(app)
      .post('/api/payments/create-order')
      .set('Cookie', candidateCookie)
      .send({ applicationObjectId });
    expect(simulatorDisabled.status).toBe(503);

    env.paymentSimulatorEnabled = true;

    const simulatedOrderRes = await request(app)
      .post('/api/payments/create-order')
      .set('Cookie', candidateCookie)
      .send({ applicationObjectId });
    expect(simulatedOrderRes.status).toBe(201);
    expect(simulatedOrderRes.body.data.checkoutConfig.simulationMode).toBe(true);

    const simulatedRes = await request(app)
      .post('/api/payments/simulate-test-checkout')
      .set('Cookie', candidateCookie)
      .send({
        razorpayOrderId: simulatedOrderRes.body.data.payment.razorpayOrderId,
        outcome: 'success',
      });
    expect(simulatedRes.status).toBe(200);
    expect(simulatedRes.body.data.payment.status).toBe('simulated');
    let appCheck = await Application.findById(applicationObjectId);
    expect(appCheck.assessmentStatus).toBe('locked');
    expect(appCheck.paymentStatus).toBe('pending');

    const simulatedVerify = await request(app)
      .post('/api/payments/verify')
      .set('Cookie', candidateCookie)
      .send({
        razorpayOrderId: simulatedOrderRes.body.data.payment.razorpayOrderId,
        razorpayPaymentId: 'pay_simulated',
        razorpaySignature: 'not-a-real-signature',
      });
    expect(simulatedVerify.status).toBe(409);
    expect(simulatedVerify.body.code).toBe('SIMULATED_PAYMENT');

    env.razorpayKeyId = savedCredentials.keyId;
    env.razorpayKeySecret = savedCredentials.keySecret;
    env.razorpayWebhookSecret = savedCredentials.webhookSecret;
    mockRazorpayClient.enabled = true;

    const unauthenticated = await request(app)
      .post('/api/payments/create-order')
      .send({ applicationObjectId });
    expect(unauthenticated.status).toBe(401);
    const unauthenticatedVerify = await request(app)
      .post('/api/payments/verify')
      .send({
        razorpayOrderId: 'order_not_in_database',
        razorpayPaymentId: 'pay_unauthenticated',
        razorpaySignature: 'invalid_signature_value',
      });
    expect(unauthenticatedVerify.status).toBe(401);

    const orderRes = await request(app)
      .post('/api/payments/create-order')
      .set('Cookie', candidateCookie)
      .send({ applicationObjectId });

    expect(orderRes.status).toBe(201);
    orderId = orderRes.body.data.payment.razorpayOrderId;
    expect(orderRes.body.data.payment.amountINR).toBe(29);
    expect(orderRes.body.data.payment.amountPaise).toBe(2900);

    const ownerCheck = await request(app)
      .post('/api/payments/verify')
      .set('Cookie', candidate2Cookie)
      .send({
        razorpayOrderId: orderId,
        razorpayPaymentId: 'pay_other_owner',
        razorpaySignature: 'invalid_signature_value',
      });
    expect(ownerCheck.status).toBe(403);

    const invalidOrder = await request(app)
      .post('/api/payments/verify')
      .set('Cookie', candidateCookie)
      .send({
        razorpayOrderId: 'order_not_in_database',
        razorpayPaymentId: 'pay_not_found',
        razorpaySignature: 'invalid_signature_value',
      });
    expect(invalidOrder.status).toBe(404);

    // Tampered signature must fail and keep assessment locked
    const badVerify = await request(app)
      .post('/api/payments/verify')
      .set('Cookie', candidateCookie)
      .send({
        razorpayOrderId: orderId,
        razorpayPaymentId: 'pay_tampered_123',
        razorpaySignature: 'invalid_signature_value',
      });
    expect(badVerify.status).toBe(400);
    expect(badVerify.body.code).toBe('INVALID_PAYMENT_SIGNATURE');

    appCheck = await Application.findById(applicationObjectId);
    expect(appCheck.assessmentStatus).toBe('locked');

    const paymentId = 'pay_test_captured_001';
    const validSignature = crypto
      .createHmac('sha256', env.razorpayKeySecret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');
    mockRazorpayClient.payments.fetch.mockResolvedValueOnce({
      id: paymentId,
      order_id: orderId,
      amount: 2901,
      currency: 'INR',
      status: 'captured',
    });
    const incorrectAmount = await request(app)
      .post('/api/payments/verify')
      .set('Cookie', candidateCookie)
      .send({
        razorpayOrderId: orderId,
        razorpayPaymentId: paymentId,
        razorpaySignature: validSignature,
      });
    expect(incorrectAmount.status).toBe(400);
    expect(incorrectAmount.body.code).toBe('PAYMENT_DETAILS_MISMATCH');

    mockRazorpayClient.payments.fetch.mockResolvedValueOnce({
      id: paymentId,
      order_id: orderId,
      amount: 2900,
      currency: 'INR',
      status: 'captured',
    });
    const actualVerify = await request(app)
      .post('/api/payments/verify')
      .set('Cookie', candidateCookie)
      .send({
        razorpayOrderId: orderId,
        razorpayPaymentId: paymentId,
        razorpaySignature: validSignature,
      });
    expect(actualVerify.status).toBe(200);
    expect(actualVerify.body.data.application.paymentStatus).toBe('paid');
    expect(actualVerify.body.data.application.assessmentStatus).toBe('unlocked');
    expect(actualVerify.body.data.idempotent).toBe(false);

    const repeatedVerify = await request(app)
      .post('/api/payments/verify')
      .set('Cookie', candidateCookie)
      .send({
        razorpayOrderId: orderId,
        razorpayPaymentId: paymentId,
        razorpaySignature: validSignature,
      });
    expect(repeatedVerify.status).toBe(200);
    expect(repeatedVerify.body.data.idempotent).toBe(true);
  });

  it('9. Processes payment states, failures, captured orders, and duplicate webhooks safely', async () => {
    const savedCredentials = {
      keyId: env.razorpayKeyId,
      keySecret: env.razorpayKeySecret,
      webhookSecret: env.razorpayWebhookSecret,
    };
    env.razorpayKeyId = '';
    env.razorpayKeySecret = '';
    env.paymentSimulatorEnabled = true;
    mockRazorpayClient.enabled = false;
    const simulatedOrderRes = await request(app)
      .post('/api/payments/create-order')
      .set('Cookie', candidateCookie)
      .send({ applicationObjectId: secondApplicationObjectId });
    const simulatedFailure = await request(app)
      .post('/api/payments/simulate-test-checkout')
      .set('Cookie', candidateCookie)
      .send({
        razorpayOrderId: simulatedOrderRes.body.data.payment.razorpayOrderId,
        outcome: 'failure',
      });
    expect(simulatedFailure.status).toBe(200);
    expect(simulatedFailure.body.data.payment.status).toBe('failed');
    let appCheck = await Application.findById(secondApplicationObjectId);
    expect(appCheck.assessmentStatus).toBe('locked');

    env.razorpayKeyId = savedCredentials.keyId;
    env.razorpayKeySecret = savedCredentials.keySecret;
    env.razorpayWebhookSecret = savedCredentials.webhookSecret;
    mockRazorpayClient.enabled = true;

    const [order2Res, duplicateOrderRes] = await Promise.all([
      request(app)
        .post('/api/payments/create-order')
        .set('Cookie', candidateCookie)
        .send({ applicationObjectId: secondApplicationObjectId }),
      request(app)
        .post('/api/payments/create-order')
        .set('Cookie', candidateCookie)
        .send({ applicationObjectId: secondApplicationObjectId }),
    ]);
    expect(order2Res.status).toBe(201);
    const order2Id = order2Res.body.data.payment.razorpayOrderId;
    expect(duplicateOrderRes.body.data.payment.razorpayOrderId).toBe(order2Id);

    const badWh = await postWebhook(
      {
        event: 'payment.captured',
        payload: {
          payment: {
            entity: {
              id: 'pay_wh_bad_sig',
              order_id: order2Id,
              amount: 2900,
              currency: 'INR',
              status: 'captured',
            },
          },
        },
      },
      'evt_bad_signature',
      'bad_sig'
    );
    expect(badWh.status).toBe(401);

    const invalidAmountWh = await postWebhook(
      {
        event: 'payment.captured',
        payload: {
          payment: {
            entity: {
              id: 'pay_wh_wrong_amount',
              order_id: order2Id,
              amount: 2901,
              currency: 'INR',
              status: 'captured',
            },
          },
        },
      },
      'evt_wrong_amount'
    );
    expect(invalidAmountWh.status).toBe(400);

    const createdWh = await postWebhook(
      {
        event: 'payment.created',
        payload: {
          payment: {
            entity: {
              id: 'pay_wh_created',
              order_id: order2Id,
              amount: 2900,
              currency: 'INR',
              status: 'created',
            },
          },
        },
      },
      'evt_payment_created'
    );
    expect(createdWh.status).toBe(200);

    const authorizedWh = await postWebhook(
      {
        event: 'payment.authorized',
        payload: {
          payment: {
            entity: {
              id: 'pay_wh_authorized',
              order_id: order2Id,
              amount: 2900,
              currency: 'INR',
              status: 'authorized',
            },
          },
        },
      },
      'evt_payment_authorized'
    );
    expect(authorizedWh.status).toBe(200);
    const attemptedPayment = await Payment.findOne({ razorpayOrderId: order2Id });
    expect(attemptedPayment.status).toBe('attempted');
    appCheck = await Application.findById(secondApplicationObjectId);
    expect(appCheck.assessmentStatus).toBe('locked');

    const failedWh = await postWebhook(
      {
        event: 'payment.failed',
        payload: {
          payment: {
            entity: {
              id: 'pay_wh_failed',
              order_id: order2Id,
              amount: 2900,
              currency: 'INR',
              status: 'failed',
              error_description: 'Insufficient funds',
            },
          },
        },
      },
      'evt_payment_failed'
    );
    expect(failedWh.status).toBe(200);
    appCheck = await Application.findById(secondApplicationObjectId);
    expect(appCheck.paymentStatus).toBe('failed');
    expect(appCheck.assessmentStatus).toBe('locked');

    const retryOrderRes = await request(app)
      .post('/api/payments/create-order')
      .set('Cookie', candidateCookie)
      .send({ applicationObjectId: secondApplicationObjectId });
    const retryOrderId = retryOrderRes.body.data.payment.razorpayOrderId;

    const orderPaidEvent = {
      event: 'order.paid',
      payload: {
        order: {
          entity: {
            id: retryOrderId,
            amount: 2900,
            currency: 'INR',
            status: 'paid',
          },
        },
      },
    };
    mockRazorpayClient.orders.fetchPayments.mockResolvedValueOnce({
      items: [
        {
          id: 'pay_wh_captured_001',
          order_id: retryOrderId,
          amount: 2900,
          currency: 'INR',
          status: 'captured',
        },
      ],
    });
    const wh1 = await postWebhook(orderPaidEvent, 'evt_order_paid_1001');
    expect(wh1.status).toBe(200);
    expect(wh1.body.data.duplicate).toBe(false);
    appCheck = await Application.findById(secondApplicationObjectId);
    expect(appCheck.paymentStatus).toBe('paid');
    expect(appCheck.assessmentStatus).toBe('unlocked');

    const wh2 = await postWebhook(orderPaidEvent, 'evt_order_paid_replay');
    expect(wh2.status).toBe(200);
    expect(wh2.body.data.duplicate).toBe(true);
  });

  it('requires production Razorpay credentials and disables the simulator in production', () => {
    const previous = {
      nodeEnv: env.nodeEnv,
      keyId: env.razorpayKeyId,
      keySecret: env.razorpayKeySecret,
      webhookSecret: env.razorpayWebhookSecret,
      simulator: env.paymentSimulatorEnabled,
      processSimulator: process.env.PAYMENT_SIMULATOR_ENABLED,
    };

    env.nodeEnv = 'production';
    env.razorpayKeyId = '';
    env.razorpayKeySecret = '';
    env.razorpayWebhookSecret = '';
    env.paymentSimulatorEnabled = true;
    process.env.PAYMENT_SIMULATOR_ENABLED = 'true';
    expect(isPaymentSimulatorEnabled()).toBe(false);
    expect(() => validatePaymentConfiguration()).toThrow(/production payment configuration/i);

    env.razorpayKeyId = 'rzp_live_validfixture';
    env.razorpayKeySecret = 'production-key-secret';
    env.razorpayWebhookSecret = 'separate-production-webhook-secret';
    expect(() => validatePaymentConfiguration()).toThrow(/PAYMENT_SIMULATOR_ENABLED=false/);

    env.paymentSimulatorEnabled = false;
    process.env.PAYMENT_SIMULATOR_ENABLED = 'false';
    expect(() => validatePaymentConfiguration()).not.toThrow();

    env.nodeEnv = previous.nodeEnv;
    env.razorpayKeyId = previous.keyId;
    env.razorpayKeySecret = previous.keySecret;
    env.razorpayWebhookSecret = previous.webhookSecret;
    env.paymentSimulatorEnabled = previous.simulator;
    if (previous.processSimulator === undefined) {
      delete process.env.PAYMENT_SIMULATOR_ENABLED;
    } else {
      process.env.PAYMENT_SIMULATOR_ENABLED = previous.processSimulator;
    }
  });

  it('11, 12, 13 & 14. Starts randomized 40-question assessment without exposing answers, saves answers, handles timer expiry & auto-submit, and scores accurately', async () => {
    const startRes = await request(app)
      .post('/api/assessments/start')
      .set('Cookie', candidateCookie)
      .send({ applicationObjectId });

    expect(startRes.status).toBe(201);
    const asmt = startRes.body.data.assessment;
    assessmentId = asmt.id;
    expect(asmt.questions).toHaveLength(40);
    expect(asmt.durationMinutes).toBe(60);

    // Ensure correctOptionIndex is NEVER exposed
    expect(JSON.stringify(asmt)).not.toContain('correctOptionIndex');

    // Look up actual answers server-side in test DB to verify exact scoring for first 5 questions
    const storedAsmt = await Assessment.findById(assessmentId);
    const qIds = storedAsmt.questions.slice(0, 5).map((q) => q.questionId);
    const qDocs = await Question.find({ _id: { $in: qIds } }).select('+correctOptionIndex');
    const qMap = new Map(qDocs.map((q) => [q._id.toString(), q]));

    for (let i = 0; i < 5; i++) {
      const entry = storedAsmt.questions[i];
      const qDoc = qMap.get(entry.questionId.toString());
      const correctDisplayIdx = entry.optionOrder.indexOf(qDoc.correctOptionIndex);

      const saveRes = await request(app)
        .put(`/api/assessments/${assessmentId}/answers`)
        .set('Cookie', candidateCookie)
        .send({
          questionId: entry.questionId.toString(),
          selectedDisplayIndex: correctDisplayIdx,
          markedForReview: i === 0,
        });
      expect(saveRes.status).toBe(200);
      expect(saveRes.body.data.autoSubmitted).toBe(false);
    }

    // Answer question 6 incorrectly
    const wrongEntry = storedAsmt.questions[5];
    const wrongDoc = await Question.findById(wrongEntry.questionId).select('+correctOptionIndex');
    const wrongDisplayIdx = wrongEntry.optionOrder.findIndex(
      (origIdx) => origIdx !== wrongDoc.correctOptionIndex
    );
    await request(app)
      .put(`/api/assessments/${assessmentId}/answers`)
      .set('Cookie', candidateCookie)
      .send({
        questionId: wrongEntry.questionId.toString(),
        selectedDisplayIndex: wrongDisplayIdx,
      });

    // Test server-authoritative timer expiry & automatic submission on answer save
    await Assessment.findByIdAndUpdate(assessmentId, {
      expiresAt: new Date(Date.now() - 2000),
    });

    const expiredSaveRes = await request(app)
      .put(`/api/assessments/${assessmentId}/answers`)
      .set('Cookie', candidateCookie)
      .send({
        questionId: storedAsmt.questions[6].questionId.toString(),
        selectedDisplayIndex: 0,
      });

    expect(expiredSaveRes.status).toBe(200);
    expect(expiredSaveRes.body.data.autoSubmitted).toBe(true);
    expect(expiredSaveRes.body.data.status).toBe('auto_submitted');

    // Verify exact server-computed score: 5 correct, 1 incorrect, 34 unanswered = 5/40 (12.5%)
    const resultRes = await request(app)
      .get(`/api/assessments/${assessmentId}/result`)
      .set('Cookie', candidateCookie);

    expect(resultRes.status).toBe(200);
    expect(resultRes.body.data.result.score).toBe(5);
    expect(resultRes.body.data.result.correctCount).toBe(5);
    expect(resultRes.body.data.result.incorrectCount).toBe(1);
    expect(resultRes.body.data.result.unansweredCount).toBe(34);
    expect(resultRes.body.data.result.percentage).toBe(12.5);
  });

  it('15 & 16. Enforces candidate cross-account and admin role access restrictions', async () => {
    // Candidate 2 cannot view Candidate 1's application, resume, or assessment result
    const appAccess = await request(app)
      .get(`/api/applications/${applicationObjectId}`)
      .set('Cookie', candidate2Cookie);
    expect(appAccess.status).toBe(403);

    const docAccess = await request(app)
      .get(`/api/candidate/documents/${candidateId}/${candidateResumeDocId}`)
      .set('Cookie', candidate2Cookie);
    expect(docAccess.status).toBe(403);

    const resAccess = await request(app)
      .get(`/api/assessments/${assessmentId}/result`)
      .set('Cookie', candidate2Cookie);
    expect(resAccess.status).toBe(403);

    // Candidate cannot access admin routes
    const adminDashByCandidate = await request(app)
      .get('/api/admin/dashboard')
      .set('Cookie', candidateCookie);
    expect(adminDashByCandidate.status).toBe(403);

    const excelByCandidate = await request(app)
      .get('/api/admin/reports/excel')
      .set('Cookie', candidateCookie);
    expect(excelByCandidate.status).toBe(403);
  });

  it('17 & 18. Allows authenticated Admin to update application status and export multi-sheet Excel workbook', async () => {
    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@jalify.example',
      password: 'AdminStrong123!',
    });
    expect(adminLogin.status).toBe(200);
    adminCookie = extractCookie(adminLogin);

    const dashRes = await request(app)
      .get('/api/admin/dashboard')
      .set('Cookie', adminCookie);
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.data.metrics.totalApplications).toBe(2);

    const statusRes = await request(app)
      .patch(`/api/admin/applications/${applicationObjectId}/status`)
      .set('Cookie', adminCookie)
      .send({
        status: 'Shortlisted',
        reason: 'Strong project portfolio and assessment submission.',
        adminNote: 'Proceed to technical interview.',
      });
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.data.application.status).toBe('Shortlisted');

    // Download Excel report & parse with ExcelJS to verify all 6 worksheets
    const excelRes = await request(app)
      .get('/api/admin/reports/excel')
      .set('Cookie', adminCookie)
      .buffer(true)
      .parse((res, callback) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => callback(null, Buffer.concat(chunks)));
      });

    expect(excelRes.status).toBe(200);
    expect(excelRes.headers['content-type']).toContain(
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(excelRes.body);
    const sheetNames = wb.worksheets.map((ws) => ws.name);
    expect(sheetNames).toEqual([
      'Candidates',
      'Applications',
      'Payments',
      'Aptitude Results',
      'Shortlisted Candidates',
      'Final Selection',
    ]);

    const appsSheet = wb.getWorksheet('Applications');
    expect(appsSheet.rowCount).toBe(3); // Header + 2 applications

    const shortlistedSheet = wb.getWorksheet('Shortlisted Candidates');
    expect(shortlistedSheet.rowCount).toBe(2); // Header + 1 shortlisted application
  });
});
