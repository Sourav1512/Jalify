import { describe, expect, it } from 'vitest';
import { applicationSubmissionSchema } from '../src/validators/applicationValidator.js';

describe('application validation under Zod 4', () => {
  it('preserves the custom required-consent messages', () => {
    const result = applicationSubmissionSchema.shape.consent.safeParse({
      accurateInfo: false,
      unpaidAcknowledged: false,
      durationAcknowledged: false,
      noJobGuaranteeAcknowledged: false,
      termsAccepted: false,
      feePolicyAccepted: false,
    });

    expect(result.success).toBe(false);
    expect(result.error.issues.map((issue) => issue.message)).toEqual([
      'Must confirm accuracy of information',
      'Must acknowledge unpaid internship terms',
      'Must acknowledge 3-month duration',
      'Must acknowledge non-guaranteed full-time conversion',
      'Must accept Terms and Privacy Policy',
      'Must acknowledge assessment fee & refund policy',
    ]);
  });
});
