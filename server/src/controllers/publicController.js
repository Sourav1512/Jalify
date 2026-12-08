import Internship from '../models/Internship.js';
import RecruitmentDrive from '../models/RecruitmentDrive.js';
import ContactInquiry from '../models/ContactInquiry.js';
import { env } from '../config/env.js';
import { AppError, asyncHandler, sendSuccess } from '../utils/errors.js';
import { JALIFY_BRANDING } from '../../../shared/branding.js';
import { DEFAULT_INTERNSHIP_TERMS } from '../../../shared/constants.js';
import { sendEmail } from '../services/emailService.js';

export const getPublicConfig = asyncHandler(async (_req, res) => {
  const activeDrive = await RecruitmentDrive.findOne({ status: 'active' })
    .sort({ createdAt: -1 })
    .populate('availableRoles');

  return sendSuccess(res, {
    data: {
      branding: {
        ...JALIFY_BRANDING,
        supportEmail: env.companyContactEmail || JALIFY_BRANDING.supportEmail,
        supportPhone: env.companySupportPhone || JALIFY_BRANDING.supportPhone,
      },
      terms: DEFAULT_INTERNSHIP_TERMS,
      activeDrive: activeDrive
        ? {
            id: activeDrive._id,
            name: activeDrive.name,
            code: activeDrive.code,
            startDate: activeDrive.startDate,
            endDate: activeDrive.endDate,
            eligibleQualifications: activeDrive.eligibleQualifications,
            assessmentFeeINR: activeDrive.assessmentFeeINR,
            freeWaiverEnabled: activeDrive.freeWaiverEnabled,
            assessmentConfig: activeDrive.assessmentConfig,
            status: activeDrive.status,
          }
        : null,
    },
  });
});

export const getInternships = asyncHandler(async (_req, res) => {
  const internships = await Internship.find({ isActive: true }).sort({ displayOrder: 1, createdAt: 1 });
  return sendSuccess(res, { data: { internships } });
});

export const getInternshipById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const internship = id.match(/^[0-9a-fA-F]{24}$/)
    ? await Internship.findOne({ _id: id, isActive: true })
    : await Internship.findOne({ slug: id, isActive: true });

  if (!internship) {
    throw new AppError('Internship position not found.', 404, 'INTERNSHIP_NOT_FOUND');
  }
  return sendSuccess(res, { data: { internship } });
});

export const submitContactInquiry = asyncHandler(async (req, res) => {
  const { name, email, subject, message } = req.body;
  const inquiry = await ContactInquiry.create({ name, email, subject, message });

  await sendEmail({
    to: env.companyContactEmail,
    subject: `Contact Inquiry: ${subject}`,
    text: `From: ${name} (${email})\n\n${message}`,
    html: `<p><strong>From:</strong> ${name} (${email})</p><p><strong>Subject:</strong> ${subject}</p><p>${message}</p>`,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Your message has been received. Our support team will respond shortly.',
    data: { inquiryId: inquiry._id },
  });
});
