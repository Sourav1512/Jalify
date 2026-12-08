import ExcelJS from 'exceljs';
import Application from '../models/Application.js';
import Assessment from '../models/Assessment.js';
import Candidate from '../models/Candidate.js';
import Payment from '../models/Payment.js';
import Recruitment from '../models/Recruitment.js';
import { JALIFY_BRANDING } from '../../../shared/branding.js';

function styleHeaderRow(sheet) {
  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF315EAA' },
  };
  headerRow.alignment = { vertical: 'middle', horizontal: 'left' };
  headerRow.height = 24;

  sheet.columns.forEach((col) => {
    col.width = Math.max(col.width || 18, 16);
  });
}

function buildApplicationFilter(filters = {}) {
  const query = {};
  if (filters.driveId) query.drive = filters.driveId;
  if (filters.internshipId) query.internship = filters.internshipId;
  if (filters.paymentStatus) query.paymentStatus = filters.paymentStatus;
  if (filters.assessmentStatus) query.assessmentStatus = filters.assessmentStatus;
  if (filters.status) query.status = filters.status;
  if (filters.startDate || filters.endDate) {
    query.submittedAt = {};
    if (filters.startDate) query.submittedAt.$gte = new Date(filters.startDate);
    if (filters.endDate) {
      const end = new Date(filters.endDate);
      end.setHours(23, 59, 59, 999);
      query.submittedAt.$lte = end;
    }
  }
  return query;
}

export async function generateRecruitmentExcelWorkbook(filters = {}) {
  const appQuery = buildApplicationFilter(filters);

  let applications = await Application.find(appQuery)
    .populate('user', 'name email isEmailVerified')
    .populate('candidate')
    .populate('internship', 'title department duration workMode')
    .populate('drive', 'name code')
    .sort({ submittedAt: -1 });

  const appIds = applications.map((a) => a._id);
  const [payments, assessments, recruitments] = await Promise.all([
    Payment.find({ application: { $in: appIds } }).sort({ createdAt: -1 }),
    Assessment.find({ application: { $in: appIds } }).sort({ createdAt: -1 }),
    Recruitment.find({ application: { $in: appIds } }),
  ]);

  const paymentByApp = new Map();
  for (const p of payments) {
    const key = p.application.toString();
    if (!paymentByApp.has(key) || p.status === 'paid' || p.status === 'waived') {
      paymentByApp.set(key, p);
    }
  }

  const assessmentByApp = new Map();
  for (const a of assessments) {
    assessmentByApp.set(a.application.toString(), a);
  }

  const recruitmentByApp = new Map();
  for (const r of recruitments) {
    recruitmentByApp.set(r.application.toString(), r);
  }

  if (filters.shortlistedOnly === 'true' || filters.shortlistedOnly === true) {
    applications = applications.filter((app) => {
      const rec = recruitmentByApp.get(app._id.toString());
      return app.status === 'Shortlisted' || rec?.shortlistingStatus === 'shortlisted';
    });
  }

  if (filters.selectedOnly === 'true' || filters.selectedOnly === true) {
    applications = applications.filter((app) => {
      const rec = recruitmentByApp.get(app._id.toString());
      return app.status === 'Selected' || rec?.finalDecision === 'selected';
    });
  }

  const workbook = new ExcelJS.Workbook();
  workbook.creator = `${JALIFY_BRANDING.companyName} Recruitment Platform`;
  workbook.created = new Date();

  const buildRowData = (app) => {
    const key = app._id.toString();
    const p = paymentByApp.get(key);
    const asmt = assessmentByApp.get(key);
    const rec = recruitmentByApp.get(key);
    const snapP = app.snapshot?.personalInfo || app.candidate?.personalInfo || {};
    const snapE = app.snapshot?.educationalInfo || app.candidate?.educationalInfo || {};
    const snapPr = app.snapshot?.professionalInfo || app.candidate?.professionalInfo || {};

    return {
      applicationId: app.applicationId,
      candidateName: snapP.fullName || app.user?.name || '',
      email: snapP.email || app.user?.email || '',
      mobileNumber: snapP.mobileNumber || '',
      cityState: [snapP.city, snapP.state, snapP.country].filter(Boolean).join(', '),
      qualification: snapE.highestQualification || '',
      specialization: snapE.specialization || '',
      college: snapE.collegeName || '',
      graduationYear: snapE.graduationYear || '',
      cgpaOrPercentage: snapE.cgpaOrPercentage || '',
      skills: Array.isArray(snapPr.skills) ? snapPr.skills.join(', ') : '',
      internshipRole: app.internship?.title || '',
      driveName: app.drive?.name || '',
      applicationDate: app.submittedAt ? new Date(app.submittedAt).toISOString().split('T')[0] : '',
      paymentStatus: app.paymentStatus,
      paymentAmount: p ? p.amountINR : app.paymentStatus === 'waived' ? 0 : '',
      paymentReference: p?.razorpayPaymentId || p?.razorpayOrderId || (app.paymentStatus === 'waived' ? 'WAIVER' : ''),
      assessmentStatus: app.assessmentStatus,
      assessmentScore: asmt ? `${asmt.score}/${asmt.totalMarks}` : '',
      percentage: asmt ? `${asmt.percentage}%` : '',
      applicationStatus: app.status,
      shortlistingStatus: rec?.shortlistingStatus || 'pending',
      interviewStatus: rec?.interviewDetails?.status || 'not_scheduled',
      interviewDate: rec?.interviewDetails?.scheduledAt
        ? new Date(rec.interviewDetails.scheduledAt).toISOString()
        : '',
      finalSelectionStatus: rec?.finalDecision || 'pending',
    };
  };

  // 1. Candidates Sheet
  const candidatesSheet = workbook.addWorksheet('Candidates');
  candidatesSheet.columns = [
    { header: 'Candidate Name', key: 'candidateName', width: 24 },
    { header: 'Email', key: 'email', width: 28 },
    { header: 'Mobile Number', key: 'mobileNumber', width: 16 },
    { header: 'Location', key: 'cityState', width: 24 },
    { header: 'Qualification', key: 'qualification', width: 14 },
    { header: 'Specialization', key: 'specialization', width: 20 },
    { header: 'College / University', key: 'college', width: 28 },
    { header: 'Graduation Year', key: 'graduationYear', width: 15 },
    { header: 'CGPA / %', key: 'cgpaOrPercentage', width: 14 },
    { header: 'Skills', key: 'skills', width: 32 },
  ];

  // Deduplicate candidates by user ID while respecting filtered application set
  const seenUsers = new Set();
  const rows = applications.map((app) => ({ app, row: buildRowData(app) }));
  if (rows.length === 0 && Object.keys(appQuery).length === 0) {
    const allCandidates = await Candidate.find().populate('user', 'name email');
    for (const c of allCandidates) {
      candidatesSheet.addRow({
        candidateName: c.personalInfo?.fullName || c.user?.name || '',
        email: c.personalInfo?.email || c.user?.email || '',
        mobileNumber: c.personalInfo?.mobileNumber || '',
        cityState: [c.personalInfo?.city, c.personalInfo?.state, c.personalInfo?.country]
          .filter(Boolean)
          .join(', '),
        qualification: c.educationalInfo?.highestQualification || '',
        specialization: c.educationalInfo?.specialization || '',
        college: c.educationalInfo?.collegeName || '',
        graduationYear: c.educationalInfo?.graduationYear || '',
        cgpaOrPercentage: c.educationalInfo?.cgpaOrPercentage || '',
        skills: (c.professionalInfo?.skills || []).join(', '),
      });
    }
  } else {
    for (const { app, row } of rows) {
      const uid = app.user?._id?.toString() || app.user?.toString();
      if (!seenUsers.has(uid)) {
        seenUsers.add(uid);
        candidatesSheet.addRow(row);
      }
    }
  }
  styleHeaderRow(candidatesSheet);

  // 2. Applications Sheet
  const appsSheet = workbook.addWorksheet('Applications');
  appsSheet.columns = [
    { header: 'Application ID', key: 'applicationId', width: 18 },
    { header: 'Candidate Name', key: 'candidateName', width: 24 },
    { header: 'Email', key: 'email', width: 28 },
    { header: 'Mobile Number', key: 'mobileNumber', width: 16 },
    { header: 'Qualification', key: 'qualification', width: 14 },
    { header: 'College', key: 'college', width: 26 },
    { header: 'Graduation Year', key: 'graduationYear', width: 15 },
    { header: 'Internship Role', key: 'internshipRole', width: 24 },
    { header: 'Drive', key: 'driveName', width: 22 },
    { header: 'Application Date', key: 'applicationDate', width: 16 },
    { header: 'Payment Status', key: 'paymentStatus', width: 16 },
    { header: 'Assessment Status', key: 'assessmentStatus', width: 18 },
    { header: 'Application Status', key: 'applicationStatus', width: 20 },
  ];
  rows.forEach(({ row }) => appsSheet.addRow(row));
  styleHeaderRow(appsSheet);

  // 3. Payments Sheet
  const paymentsSheet = workbook.addWorksheet('Payments');
  paymentsSheet.columns = [
    { header: 'Application ID', key: 'applicationId', width: 18 },
    { header: 'Candidate Name', key: 'candidateName', width: 24 },
    { header: 'Email', key: 'email', width: 28 },
    { header: 'Internship Role', key: 'internshipRole', width: 24 },
    { header: 'Amount (INR)', key: 'paymentAmount', width: 14 },
    { header: 'Payment Status', key: 'paymentStatus', width: 16 },
    { header: 'Payment Reference', key: 'paymentReference', width: 28 },
  ];
  rows.forEach(({ row }) => paymentsSheet.addRow(row));
  styleHeaderRow(paymentsSheet);

  // 4. Aptitude Results Sheet
  const resultsSheet = workbook.addWorksheet('Aptitude Results');
  resultsSheet.columns = [
    { header: 'Application ID', key: 'applicationId', width: 18 },
    { header: 'Candidate Name', key: 'candidateName', width: 24 },
    { header: 'Email', key: 'email', width: 28 },
    { header: 'Internship Role', key: 'internshipRole', width: 24 },
    { header: 'Assessment Status', key: 'assessmentStatus', width: 18 },
    { header: 'Assessment Score', key: 'assessmentScore', width: 16 },
    { header: 'Percentage', key: 'percentage', width: 14 },
    { header: 'Application Status', key: 'applicationStatus', width: 20 },
  ];
  rows.forEach(({ row }) => resultsSheet.addRow(row));
  styleHeaderRow(resultsSheet);

  // 5. Shortlisted Candidates Sheet
  const shortlistedSheet = workbook.addWorksheet('Shortlisted Candidates');
  shortlistedSheet.columns = [
    { header: 'Application ID', key: 'applicationId', width: 18 },
    { header: 'Candidate Name', key: 'candidateName', width: 24 },
    { header: 'Email', key: 'email', width: 28 },
    { header: 'Mobile Number', key: 'mobileNumber', width: 16 },
    { header: 'Internship Role', key: 'internshipRole', width: 24 },
    { header: 'Assessment Score', key: 'assessmentScore', width: 16 },
    { header: 'Percentage', key: 'percentage', width: 14 },
    { header: 'Interview Status', key: 'interviewStatus', width: 18 },
    { header: 'Interview Date', key: 'interviewDate', width: 24 },
    { header: 'Application Status', key: 'applicationStatus', width: 20 },
  ];
  rows
    .filter(({ row }) =>
      ['Shortlisted', 'Interview Scheduled', 'Selected'].includes(row.applicationStatus) ||
      row.shortlistingStatus === 'shortlisted'
    )
    .forEach(({ row }) => shortlistedSheet.addRow(row));
  styleHeaderRow(shortlistedSheet);

  // 6. Final Selection Sheet
  const selectionSheet = workbook.addWorksheet('Final Selection');
  selectionSheet.columns = [
    { header: 'Application ID', key: 'applicationId', width: 18 },
    { header: 'Candidate Name', key: 'candidateName', width: 24 },
    { header: 'Email', key: 'email', width: 28 },
    { header: 'Mobile Number', key: 'mobileNumber', width: 16 },
    { header: 'Qualification', key: 'qualification', width: 14 },
    { header: 'College', key: 'college', width: 26 },
    { header: 'Internship Role', key: 'internshipRole', width: 24 },
    { header: 'Assessment Score', key: 'assessmentScore', width: 16 },
    { header: 'Final Selection Status', key: 'finalSelectionStatus', width: 20 },
    { header: 'Application Status', key: 'applicationStatus', width: 20 },
  ];
  rows
    .filter(({ row }) => row.applicationStatus === 'Selected' || row.finalSelectionStatus === 'selected')
    .forEach(({ row }) => selectionSheet.addRow(row));
  styleHeaderRow(selectionSheet);

  return workbook;
}
