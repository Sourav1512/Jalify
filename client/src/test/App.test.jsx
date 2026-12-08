import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { App } from '../App';

vi.mock('../services/api', () => ({
  default: {
    get: vi.fn((url) => {
      if (url === '/public/config') {
        return Promise.resolve({
          data: {
            data: {
              branding: {
                companyName: 'Jalify',
                tagline: 'Learn. Build. Grow.',
                description: 'Structured remote internship platform.',
                supportEmail: 'careers@jalify.example',
                supportPhone: '+91-00000-00000',
                supportHours: 'Mon-Fri',
              },
              terms: {
                duration: '3 months',
                workMode: 'Remote',
                stipendDisclosure: 'Unpaid internship',
                fullTimeDisclaimer: 'Employment is not guaranteed.',
                feeDisclosure: '₹29 covers aptitude assessment administration.',
              },
              activeDrive: {
                id: 'drive1',
                name: 'Jalify Cohort 2026',
                eligibleQualifications: ['BCA', 'BTech', 'BBA', 'BSc'],
                assessmentFeeINR: 29,
                freeWaiverEnabled: true,
                status: 'active',
                assessmentConfig: {
                  totalQuestions: 40,
                  durationMinutes: 60,
                  marksPerQuestion: 1,
                  sectionDistribution: {
                    'Quantitative Aptitude': 10,
                    'Logical Reasoning': 10,
                    'Verbal Ability': 10,
                    'Analytical Reasoning': 10,
                  },
                },
              },
            },
          },
        });
      }
      if (url === '/internships') {
        return Promise.resolve({
          data: {
            data: {
              internships: [
                {
                  _id: 'int1',
                  slug: 'web-development-intern',
                  title: 'Web Development Intern',
                  department: 'Engineering',
                  description: 'Build web apps with React and Node.js.',
                  responsibilities: ['Build React UI'],
                  requiredSkills: ['React', 'Node.js'],
                  eligibility: ['BCA', 'BTech', 'BBA', 'BSc'],
                  duration: '3 months',
                  workMode: 'Remote',
                  stipendDisclosure: 'Unpaid internship',
                },
              ],
            },
          },
        });
      }
      return Promise.reject({ response: { status: 401 } });
    }),
    post: vi.fn(),
  },
  getApiErrorMessage: () => 'Error',
}));

describe('Jalify Frontend App', () => {
  it('renders Jalify branding, tagline, hero headline, and internship disclosure transparently', async () => {
    render(<App />);

    expect(
      await screen.findByText('Start Your Career with Real-World Experience.')
    ).toBeInTheDocument();
    expect(await screen.findByText('Web Development Intern')).toBeInTheDocument();
    expect(screen.getAllByText(/Unpaid/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Learn\. Build\. Grow\./i).length).toBeGreaterThan(0);
  });
});
