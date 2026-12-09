import { canViewFundraisingConsultant, canViewOrganization } from './organization-access';
import { Organization } from './organization.types';

const orgA: Organization = { id: 'A', name: 'Org A', fundraisingConsultantId: 'fc1' };
const orgB: Organization = { id: 'B', name: 'Org B', fundraisingConsultantId: null };

describe('canViewOrganization', () => {
  it('lets a WFC Admin view any organization', () => {
    expect(canViewOrganization({ userId: 'u1', role: 'wfc_admin' }, orgB)).toBe(true);
  });

  it('lets a Fundraising Consultant view only organizations assigned to them', () => {
    const fc = { userId: 'fc1', role: 'fundraising_consultant' as const };
    expect(canViewOrganization(fc, orgA)).toBe(true);
    expect(canViewOrganization(fc, { ...orgA, fundraisingConsultantId: 'fc2' })).toBe(false);
    expect(canViewOrganization(fc, orgB)).toBe(false);
  });

  it.each(['org_admin', 'org_staff'] as const)('lets %s view only their own organization', (role) => {
    const caller = { userId: 'u2', role, organizationId: 'A' };
    expect(canViewOrganization(caller, orgA)).toBe(true);
    expect(canViewOrganization(caller, orgB)).toBe(false);
    expect(canViewOrganization({ userId: 'u3', role }, orgA)).toBe(false);
  });

  it('applies the same rule to the Fundraising Consultant section', () => {
    expect(canViewFundraisingConsultant({ userId: 'u2', role: 'org_staff', organizationId: 'A' }, orgB)).toBe(false);
    expect(canViewFundraisingConsultant({ userId: 'u2', role: 'org_staff', organizationId: 'A' }, orgA)).toBe(true);
  });
});
