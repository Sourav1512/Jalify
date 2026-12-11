import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApplyPage } from './ApplyPage';

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  put: vi.fn(),
  post: vi.fn(),
}));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ user: { name: 'Saved Candidate', email: 'candidate@example.test' } }),
}));

vi.mock('../../context/PublicConfigContext', () => ({
  usePublicConfig: () => ({
    activeDrive: { id: 'drive-1', name: 'Current Drive', eligibleQualifications: ['BCA'] },
    internships: [{ _id: 'internship-1', title: 'Web Intern', requiresGithub: false }],
    terms: {
      duration: '3 months',
      workMode: 'Remote',
      stipendDisclosure: 'Unpaid',
      fullTimeDisclaimer: 'Employment is not guaranteed.',
      feeDisclosure: 'Assessment fee terms.',
    },
    loading: false,
  }),
}));

vi.mock('../../services/api', () => ({
  default: {
    get: mocks.get,
    put: mocks.put,
    post: mocks.post,
  },
  getApiErrorMessage: (error) => error?.message || 'Request failed',
}));

beforeEach(() => {
  mocks.get.mockImplementation((url) => {
    if (url === '/candidate/profile') {
      return Promise.resolve({
        data: {
          data: {
            candidate: {
              personalInfo: {
                fullName: 'Saved Candidate',
                email: 'candidate@example.test',
              },
            },
          },
        },
      });
    }
    if (url === '/applications/me') {
      return Promise.resolve({ data: { data: { applications: [] } } });
    }
    return Promise.reject(new Error(`Unexpected GET ${url}`));
  });
  mocks.put.mockReset();
  mocks.post.mockReset();
});

describe('candidate application form persistence', () => {
  it('keeps entered fields and stays on the step when saving fails', async () => {
    mocks.put.mockRejectedValue(new Error('Network Error'));
    const { container } = render(
      <MemoryRouter>
        <ApplyPage />
      </MemoryRouter>
    );

    await screen.findByText('Step 1: Personal Information');
    fireEvent.change(screen.getByDisplayValue('Saved Candidate'), {
      target: { value: 'Edited Candidate' },
    });
    fireEvent.change(screen.getByPlaceholderText('+91 9876543210'), {
      target: { value: '+919999999999' },
    });
    fireEvent.change(container.querySelector('input[type="date"]'), {
      target: { value: '2002-03-04' },
    });
    const fieldFor = (label) => screen.getByText(label).parentElement.querySelector('input');
    fireEvent.change(fieldFor('City'), { target: { value: 'Pune' } });
    fireEvent.change(fieldFor('State'), { target: { value: 'Maharashtra' } });

    fireEvent.click(screen.getByText('Save & Continue'));

    expect(await screen.findByText('Network Error')).toBeInTheDocument();
    expect(screen.getByText('Step 1: Personal Information')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Edited Candidate')).toBeInTheDocument();
    expect(screen.getByDisplayValue('+919999999999')).toBeInTheDocument();
    await waitFor(() => expect(mocks.put).toHaveBeenCalledWith(
      '/candidate/profile',
      expect.objectContaining({
        personalInfo: expect.objectContaining({
          fullName: 'Edited Candidate',
          mobileNumber: '+919999999999',
        }),
      })
    ));
  });
});
