import nodemailer from 'nodemailer';
import { env, isEmailConfigured } from '../config/env.js';
import { AppError } from '../utils/errors.js';
import { JALIFY_BRANDING } from '../../../shared/branding.js';

export async function verifyEmailTransport() {
  if (env.nodeEnv !== 'production') return;
  if (!isEmailConfigured()) {
    throw new Error('Production SMTP configuration is required.');
  }
}

function wrapHtmlTemplate({ title, preheader, bodyHtml }) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title}</title>
</head>
<body style="margin:0;padding:0;background-color:#F7F8FA;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#171A21;">
  <span style="display:none;max-height:0;overflow:hidden;">${preheader || title}</span>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#FFFFFF;border:1px solid #E7EAF0;border-radius:10px;overflow:hidden;">
          <tr>
            <td style="padding:24px 28px;border-bottom:1px solid #E7EAF0;background:#FFFFFF;">
              <div style="font-size:20px;font-weight:700;color:#171A21;letter-spacing:-0.02em;">${JALIFY_BRANDING.companyName}</div>
              <div style="font-size:12px;color:#687385;margin-top:2px;">${JALIFY_BRANDING.tagline}</div>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;font-size:15px;line-height:1.6;color:#171A21;">
              ${bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:20px 28px;border-top:1px solid #E7EAF0;background:#F7F8FA;font-size:12px;color:#687385;line-height:1.5;">
              <div><strong>${JALIFY_BRANDING.companyName}</strong> — ${JALIFY_BRANDING.tagline}</div>
              <div>Support: ${env.companyContactEmail}</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

const safeSmtpErrorCodes = new Set([
  'EAUTH',
  'EADDRESS',
  'ECONNECTION',
  'ECONNREFUSED',
  'ECONNRESET',
  'EDNS',
  'EENVELOPE',
  'EHOSTUNREACH',
  'EMESSAGE',
  'ENOTFOUND',
  'EPROTOCOL',
  'ESMTP',
  'ESOCKET',
  'ETIMEDOUT',
  'ETLS',
]);
const safeSmtpCommands = new Set([
  'AUTH PLAIN',
  'AUTH LOGIN',
  'AUTH XOAUTH2',
  'CONN',
  'DATA',
  'MAIL FROM',
  'RCPT TO',
  'STARTTLS',
]);

function getSmtpErrorLogFields(error) {
  return {
    code:
      typeof error?.code === 'string' && safeSmtpErrorCodes.has(error.code.toUpperCase())
        ? error.code.toUpperCase()
        : null,
    command:
      typeof error?.command === 'string' && safeSmtpCommands.has(error.command.toUpperCase())
        ? error.command.toUpperCase()
        : null,
    responseCode:
      Number.isInteger(error?.responseCode) &&
      error.responseCode >= 100 &&
      error.responseCode <= 599
        ? error.responseCode
        : null,
  };
}

export async function sendEmail({ to, subject, text, html, preheader }) {
  if (env.nodeEnv === 'production' && !isEmailConfigured()) {
    console.warn('Production SMTP configuration is incomplete; email delivery is unavailable.');
    throw new AppError('Email delivery is unavailable.', 503, 'EMAIL_DELIVERY_FAILED');
  }

  if (!isEmailConfigured()) {
    return { delivered: true, simulated: true, messageId: `simulated-${Date.now()}` };
  }

  try {
    const transporter = nodemailer.createTransport({
      host: env.smtpHost,
      port: env.smtpPort,
      secure: env.smtpSecure,
      connectionTimeout: 8_000,
      greetingTimeout: 8_000,
      socketTimeout: 15_000,
      auth: {
        user: env.smtpUser,
        pass: env.smtpPass,
      },
    });
    const result = await transporter.sendMail({
      from: `"${env.emailFromName}" <${env.emailFromAddress}>`,
      to,
      subject: `[${JALIFY_BRANDING.companyName}] ${subject}`,
      text,
      html: wrapHtmlTemplate({ title: subject, preheader: preheader || subject, bodyHtml: html }),
    });
    if (!Array.isArray(result.accepted) || result.accepted.length === 0) {
      throw new Error('SMTP server did not accept the recipient.');
    }

    return { delivered: true, simulated: false, messageId: result.messageId };
  } catch (error) {
    console.error('SMTP email delivery failed', getSmtpErrorLogFields(error));
    if (env.nodeEnv === 'production') {
      throw new AppError('Email delivery is temporarily unavailable.', 503, 'EMAIL_DELIVERY_FAILED');
    }
    return { delivered: false, error: 'Email delivery failed.' };
  }
}

export const emailTemplates = {
  registrationVerification: ({ name, verifyUrl }) => ({
    subject: 'Verify your Jalify account email',
    text: `Hello ${name},\n\nWelcome to Jalify (${JALIFY_BRANDING.tagline}). Please verify your email address by opening:\n${verifyUrl}\n\nThis link expires in 24 hours.`,
    html: `<h2 style="margin:0 0 12px;font-size:18px;">Welcome to Jalify, ${name}</h2>
      <p>Thank you for registering on the Jalify Internship Recruitment Portal.</p>
      <p>Please verify your email address to complete your account setup:</p>
      <p style="margin:24px 0;"><a href="${verifyUrl}" style="display:inline-block;background:#315EAA;color:#FFFFFF;text-decoration:none;padding:10px 18px;border-radius:6px;font-weight:600;">Verify Email Address</a></p>
      <p style="font-size:13px;color:#687385;">If the button does not work, copy this URL: ${verifyUrl}</p>`,
  }),

  passwordReset: ({ name, resetUrl }) => ({
    subject: 'Reset your Jalify password',
    text: `Hello ${name},\n\nReset your password using the link below (valid for 1 hour):\n${resetUrl}\n\nIf you did not request this, ignore this email.`,
    html: `<h2 style="margin:0 0 12px;font-size:18px;">Password Reset Request</h2>
      <p>Hello ${name}, we received a request to reset your Jalify account password.</p>
      <p style="margin:24px 0;"><a href="${resetUrl}" style="display:inline-block;background:#315EAA;color:#FFFFFF;text-decoration:none;padding:10px 18px;border-radius:6px;font-weight:600;">Reset Password</a></p>
      <p style="font-size:13px;color:#687385;">This link expires in 1 hour. If you did not request a password reset, you can safely ignore this message.</p>`,
  }),

  applicationConfirmation: ({ name, applicationId, roleTitle }) => ({
    subject: `Application Received — ${applicationId}`,
    text: `Hello ${name},\n\nYour application (${applicationId}) for ${roleTitle} at Jalify has been submitted.\nNext step: Complete the ₹29 aptitude assessment fee (or request an available fee waiver) to unlock your online aptitude assessment.`,
    html: `<h2 style="margin:0 0 12px;font-size:18px;">Application Submitted</h2>
      <p>Hello ${name}, your internship application has been received.</p>
      <div style="background:#F7F8FA;border:1px solid #E7EAF0;border-radius:8px;padding:14px 16px;margin:16px 0;">
        <div><strong>Application ID:</strong> ${applicationId}</div>
        <div><strong>Role:</strong> ${roleTitle}</div>
        <div><strong>Duration &amp; Mode:</strong> 3 months, Remote (Unpaid)</div>
      </div>
      <p>Please sign in to your Candidate Dashboard to pay the ₹29 aptitude assessment fee or apply for a fee waiver to unlock your assessment.</p>`,
  }),

  paymentConfirmation: ({ name, applicationId, amountINR, paymentRef }) => ({
    subject: `Payment Confirmed & Assessment Unlocked — ${applicationId}`,
    text: `Hello ${name},\n\nWe confirmed your payment of ₹${amountINR} (Reference: ${paymentRef}) for application ${applicationId}. Your 60-minute aptitude assessment is now unlocked.`,
    html: `<h2 style="margin:0 0 12px;font-size:18px;color:#16845B;">Payment Confirmed</h2>
      <p>Hello ${name}, your aptitude assessment fee payment has been verified.</p>
      <div style="background:#F7F8FA;border:1px solid #E7EAF0;border-radius:8px;padding:14px 16px;margin:16px 0;">
        <div><strong>Application ID:</strong> ${applicationId}</div>
        <div><strong>Amount:</strong> ₹${amountINR}</div>
        <div><strong>Reference:</strong> ${paymentRef}</div>
      </div>
      <p>Your online aptitude assessment (40 MCQs, 60 minutes) is now unlocked in your Candidate Dashboard.</p>`,
  }),

  paymentFailure: ({ name, applicationId, reason }) => ({
    subject: `Payment Unsuccessful — ${applicationId}`,
    text: `Hello ${name},\n\nYour payment attempt for application ${applicationId} could not be completed (${reason || 'Payment declined or cancelled'}). You may retry from your Candidate Dashboard.`,
    html: `<h2 style="margin:0 0 12px;font-size:18px;color:#C81E1E;">Payment Unsuccessful</h2>
      <p>Hello ${name}, your recent payment attempt for application <strong>${applicationId}</strong> was not completed.</p>
      <p>Reason: ${reason || 'Transaction was cancelled or failed at the payment gateway.'}</p>
      <p>No assessment has been unlocked yet. Please return to your Candidate Dashboard to retry payment or contact ${env.companyContactEmail}.</p>`,
  }),

  assessmentUnlocked: ({ name, applicationId, note }) => ({
    subject: `Aptitude Assessment Available — ${applicationId}`,
    text: `Hello ${name},\n\nYour aptitude assessment for application ${applicationId} is now available. ${note || ''}`,
    html: `<h2 style="margin:0 0 12px;font-size:18px;">Assessment Unlocked</h2>
      <p>Hello ${name}, your online aptitude assessment for application <strong>${applicationId}</strong> is now ready.</p>
      ${note ? `<p>${note}</p>` : ''}
      <p>Log in to your Candidate Dashboard when you are ready to begin your 60-minute session.</p>`,
  }),

  assessmentCompletedAndResult: ({ name, applicationId, score, totalMarks, percentage }) => ({
    subject: `Assessment Completed & Result Available — ${applicationId}`,
    text: `Hello ${name},\n\nYour aptitude assessment for ${applicationId} is complete.\nScore: ${score} / ${totalMarks} (${percentage}%).\nYour application is now under review by the Jalify team.`,
    html: `<h2 style="margin:0 0 12px;font-size:18px;">Assessment Result Available</h2>
      <p>Hello ${name}, thank you for completing the Jalify online aptitude assessment.</p>
      <div style="background:#F7F8FA;border:1px solid #E7EAF0;border-radius:8px;padding:14px 16px;margin:16px 0;">
        <div><strong>Application ID:</strong> ${applicationId}</div>
        <div><strong>Score:</strong> ${score} / ${totalMarks} (${percentage}%)</div>
      </div>
      <p>You can review your full breakdown in your Candidate Dashboard. Our team will evaluate your application and assessment together before shortlisting.</p>`,
  }),

  statusUpdate: ({ name, applicationId, status, roleTitle, interviewDetails }) => ({
    subject: `Application Status Update (${status}) — ${applicationId}`,
    text: `Hello ${name},\n\nYour application ${applicationId} for ${roleTitle} is now marked as: ${status}.${
      interviewDetails?.scheduledAt
        ? `\nInterview: ${new Date(interviewDetails.scheduledAt).toLocaleString()} (${interviewDetails.mode || 'Video Call'}) ${interviewDetails.meetingLink || ''}`
        : ''
    }`,
    html: `<h2 style="margin:0 0 12px;font-size:18px;">Application Status Update</h2>
      <p>Hello ${name}, there is an update on your application <strong>${applicationId}</strong> for <strong>${roleTitle}</strong>.</p>
      <div style="background:#EAF1FC;border:1px solid #C9DBFA;border-radius:8px;padding:12px 16px;margin:16px 0;color:#315EAA;font-weight:600;">
        Current Status: ${status}
      </div>
      ${
        interviewDetails?.scheduledAt
          ? `<div style="background:#F7F8FA;border:1px solid #E7EAF0;border-radius:8px;padding:14px 16px;margin:16px 0;">
              <div><strong>Interview Date:</strong> ${new Date(interviewDetails.scheduledAt).toLocaleString()}</div>
              <div><strong>Mode:</strong> ${interviewDetails.mode || 'Video Call'}</div>
              ${interviewDetails.meetingLink ? `<div><strong>Meeting Link:</strong> ${interviewDetails.meetingLink}</div>` : ''}
            </div>`
          : ''
      }
      <p>Visit your Candidate Dashboard for complete details.</p>`,
  }),
};
