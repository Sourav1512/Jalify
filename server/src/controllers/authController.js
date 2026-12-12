import User from '../models/User.js';
import Candidate from '../models/Candidate.js';
import { env } from '../config/env.js';
import { AppError, asyncHandler, sendSuccess } from '../utils/errors.js';
import {
  generateRandomToken,
  hashPassword,
  sha256,
  signAuthToken,
  verifyPassword,
} from '../utils/crypto.js';
import { clearAuthCookie, setAuthCookie } from '../middleware/auth.js';
import { sendEmail, emailTemplates } from '../services/emailService.js';
import { createNotification } from '../services/notificationService.js';
import { recordAuditLog } from '../services/auditService.js';

export const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;
  const normalizedEmail = String(email).trim().toLowerCase();

  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    throw new AppError('An account with this email address already exists.', 409, 'EMAIL_EXISTS');
  }

  const passwordHash = await hashPassword(password);
  const rawVerificationToken = generateRandomToken(24);
  const tokenHash = sha256(rawVerificationToken);

  let user;
  try {
    user = await User.create({
      name,
      email: normalizedEmail,
      passwordHash,
      role: 'candidate', // Always enforce candidate role on public signup
      isEmailVerified: false,
      emailVerificationTokenHash: tokenHash,
      emailVerificationExpires: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });
  } catch (error) {
    if (error?.code === 11000) {
      throw new AppError('An account with this email address already exists.', 409, 'EMAIL_EXISTS');
    }
    throw error;
  }

  await Candidate.create({
    user: user._id,
    personalInfo: {
      fullName: name,
      email,
      country: 'India',
    },
    profileCompletion: 18,
  });

  const verifyUrl = `${env.clientUrl}/verify-email?token=${rawVerificationToken}`;
  const tpl = emailTemplates.registrationVerification({ name: user.name, verifyUrl });
  let verificationEmailSent = false;
  try {
    const delivery = await sendEmail({ to: user.email, ...tpl });
    verificationEmailSent = delivery.delivered && !delivery.simulated;
  } catch (error) {
    if (error?.code !== 'EMAIL_DELIVERY_FAILED') throw error;
  }

  await createNotification({
    userId: user._id,
    title: 'Welcome to Jalify',
    message: 'Your candidate account is created. Verify your email and complete your internship application.',
    type: 'info',
    link: '/apply',
  });

  const token = signAuthToken(user);
  setAuthCookie(res, token);

  await recordAuditLog({
    actor: user._id,
    actorRole: 'candidate',
    action: 'CANDIDATE_REGISTERED',
    targetResource: 'User',
    targetId: user._id,
    ipAddress: req.ip,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: verificationEmailSent
      ? 'Registration successful. Please verify your email address.'
      : 'Your account was created, but the verification email could not be delivered. Please log in and use Resend Verification Email to try again.',
    data: {
      user: user.toSafeJSON(),
      verificationEmailSent,
      ...(env.nodeEnv === 'test' ? { verificationToken: rawVerificationToken } : {}),
    },
  });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const normalizedEmail = String(email).trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');
  if (!user) {
    throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }

  if (user.accountStatus !== 'active') {
    throw new AppError('Your account is suspended. Please contact support.', 403, 'ACCOUNT_SUSPENDED');
  }

  const isMatch = await verifyPassword(password, user.passwordHash);
  if (!isMatch) {
    throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }

  user.lastLoginAt = new Date();
  await user.save();

  const token = signAuthToken(user);
  setAuthCookie(res, token);

  await recordAuditLog({
    actor: user._id,
    actorRole: user.role,
    action: 'USER_LOGIN',
    targetResource: 'User',
    targetId: user._id,
    ipAddress: req.ip,
  });

  return sendSuccess(res, {
    message: 'Logged in successfully.',
    data: { user: user.toSafeJSON() },
  });
});

export const logout = asyncHandler(async (req, res) => {
  clearAuthCookie(res);
  return sendSuccess(res, { message: 'Logged out successfully.' });
});

export const getMe = asyncHandler(async (req, res) => {
  return sendSuccess(res, {
    data: { user: req.user.toSafeJSON() },
  });
});

export const verifyEmail = asyncHandler(async (req, res) => {
  const { token } = req.body;
  const user = await User.findOneAndUpdate(
    {
      emailVerificationTokenHash: sha256(token),
      emailVerificationExpires: { $gt: new Date() },
      isEmailVerified: false,
    },
    {
      $set: { isEmailVerified: true },
      $unset: {
        emailVerificationTokenHash: 1,
        emailVerificationExpires: 1,
      },
    },
    { returnDocument: 'after' }
  );

  if (!user) {
    throw new AppError('Verification link is invalid or has expired.', 400, 'INVALID_VERIFICATION_TOKEN');
  }

  return sendSuccess(res, {
    message: 'Email verified successfully.',
    data: { user: user.toSafeJSON() },
  });
});

export const resendVerification = asyncHandler(async (req, res) => {
  if (req.user.isEmailVerified) {
    return sendSuccess(res, {
      message: 'Your email address is already verified.',
      data: { isEmailVerified: true },
    });
  }

  const rawToken = generateRandomToken(24);
  const user = await User.findById(req.user._id).select(
    '+emailVerificationTokenHash +emailVerificationExpires'
  );
  if (!user) {
    throw new AppError('Authentication required. Please log in.', 401, 'UNAUTHORIZED');
  }

  const verifyUrl = `${env.clientUrl}/verify-email?token=${rawToken}`;
  const tpl = emailTemplates.registrationVerification({ name: user.name, verifyUrl });
  let delivery;
  try {
    delivery = await sendEmail({ to: user.email, ...tpl });
  } catch (error) {
    if (error?.code !== 'EMAIL_DELIVERY_FAILED') throw error;
    throw new AppError('Verification email could not be sent. Please try again later.', 503, 'EMAIL_DELIVERY_FAILED');
  }
  if (!delivery.delivered || delivery.simulated) {
    throw new AppError('Verification email could not be sent. Please try again later.', 503, 'EMAIL_DELIVERY_FAILED');
  }

  const previousTokenFilter = {
    _id: user._id,
    isEmailVerified: false,
  };
  if (user.emailVerificationTokenHash === undefined) {
    previousTokenFilter.emailVerificationTokenHash = { $exists: false };
  } else {
    previousTokenFilter.emailVerificationTokenHash = user.emailVerificationTokenHash;
  }
  if (user.emailVerificationExpires === undefined) {
    previousTokenFilter.emailVerificationExpires = { $exists: false };
  } else {
    previousTokenFilter.emailVerificationExpires = user.emailVerificationExpires;
  }

  const updatedUser = await User.findOneAndUpdate(
    previousTokenFilter,
    {
      $set: {
        emailVerificationTokenHash: sha256(rawToken),
        emailVerificationExpires: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    },
    { returnDocument: 'after' }
  );
  if (!updatedUser) {
    const latestUser = await User.findById(user._id);
    if (latestUser?.isEmailVerified) {
      return sendSuccess(res, {
        message: 'Your email address is already verified.',
        data: { isEmailVerified: true },
      });
    }
    throw new AppError(
      'A verification link changed while the email was being sent. Please use the latest email or try again.',
      409,
      'VERIFICATION_TOKEN_CHANGED'
    );
  }

  return sendSuccess(res, {
    message: 'Verification email has been resent.',
    ...(env.nodeEnv === 'test'
      ? { data: { verificationToken: rawToken, simulated: delivery.simulated } }
      : {}),
  });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const normalizedEmail = String(email).trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).select('+resetPasswordTokenHash +resetPasswordExpires');

  let rawResetToken = null;
  if (user) {
    rawResetToken = generateRandomToken(24);
    user.resetPasswordTokenHash = sha256(rawResetToken);
    user.resetPasswordExpires = new Date(Date.now() + 60 * 60 * 1000);
    await user.save();

    const resetUrl = `${env.clientUrl}/reset-password?token=${rawResetToken}`;
    const tpl = emailTemplates.passwordReset({ name: user.name, resetUrl });
    await sendEmail({ to: user.email, ...tpl });
  }

  return sendSuccess(res, {
    message: 'If an account with that email exists, password reset instructions have been sent.',
    ...(env.nodeEnv === 'test' && rawResetToken ? { data: { resetToken: rawResetToken } } : {}),
  });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const { token, password } = req.body;
  const tokenHash = sha256(token);

  const user = await User.findOne({
    resetPasswordTokenHash: tokenHash,
    resetPasswordExpires: { $gt: new Date() },
  }).select('+resetPasswordTokenHash +resetPasswordExpires +passwordHash');

  if (!user) {
    throw new AppError('Password reset token is invalid or has expired.', 400, 'INVALID_RESET_TOKEN');
  }

  user.passwordHash = await hashPassword(password);
  user.resetPasswordTokenHash = undefined;
  user.resetPasswordExpires = undefined;
  await user.save();

  return sendSuccess(res, {
    message: 'Password updated successfully. You can now log in with your new password.',
  });
});
