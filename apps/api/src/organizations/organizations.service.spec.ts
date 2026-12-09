import { NotFoundException } from '@nestjs/common';
import { Caller, OrganizationWithConsultant } from './organization.types';
import { OrganizationsRepository } from './organizations.repository';
import { OrganizationsService } from './organizations.service';

const ada = { fullName: 'Ada Lovelace', email: 'ada@x.org', phone: '555-0100' };
const rows: OrganizationWithConsultant[] = [
  { id: 'A', name: 'Org A', fundraisingConsultantId: 'fc1', fundraisingConsultant: ada },
  { id: 'B', name: 'Org B', fundraisingConsultantId: 'fc2', fundraisingConsultant: ada },
  {
    id: 'C',
    name: 'Org C',
    fundraisingConsultantId: null,
    fundraisingConsultant: null,
  },
  {
    id: 'D',
    name: 'Org D',
    fundraisingConsultantId: 'fc3',
    fundraisingConsultant: { fullName: 'Ada Lovelace', email: null, phone: null },
  },
];

const repository: OrganizationsRepository = {
  findAll: async () => rows,
  findById: async (id) => rows.find((r) => r.id === id) ?? null,
};

const wfcAdmin: Caller = { userId: 'u1', role: 'wfc_admin' };
const orgAdminA: Caller = { userId: 'u2', role: 'org_admin', organizationId: 'A' };
const orgStaffA: Caller = { userId: 'u3', role: 'org_staff', organizationId: 'A' };
const fc1: Caller = { userId: 'fc1', role: 'fundraising_consultant' };

describe('OrganizationsService', () => {
  const service = new OrganizationsService(repository);

  it('gives a WFC Admin the consultant of any organization', async () => {
    expect((await service.getOrganization(wfcAdmin, 'B')).fundraisingConsultant).toEqual(ada);
  });

  it('shows Org Admin and Org Staff the section for their own organization only', async () => {
    expect((await service.getOrganization(orgAdminA, 'A')).fundraisingConsultant).toBeDefined();
    expect((await service.getOrganization(orgStaffA, 'A')).fundraisingConsultant).toEqual(ada);
    await expect(service.getOrganization(orgStaffA, 'B')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('shows a Fundraising Consultant only their assigned organizations', async () => {
    expect((await service.getOrganization(fc1, 'A')).fundraisingConsultant).toEqual(ada);
    await expect(service.getOrganization(fc1, 'B')).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.getOrganization(fc1, 'C')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('returns null email and phone when not on record, and null when unassigned', async () => {
    expect((await service.getOrganization(wfcAdmin, 'D')).fundraisingConsultant).toEqual({
      fullName: 'Ada Lovelace',
      email: null,
      phone: null,
    });
    expect((await service.getOrganization(wfcAdmin, 'C')).fundraisingConsultant).toBeNull();
  });

  it('refuses an unknown organization', async () => {
    await expect(service.getOrganization(wfcAdmin, 'Z')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('lists only organizations the caller may view', async () => {
    expect((await service.listOrganizations(orgStaffA)).map((o) => o.id)).toEqual(['A']);
    expect((await service.listOrganizations(fc1)).map((o) => o.id)).toEqual(['A']);
    expect((await service.listOrganizations(wfcAdmin)).map((o) => o.id)).toEqual(['A', 'B', 'C', 'D']);
  });

  it('does not leak the consultant block in the list', async () => {
    expect(await service.listOrganizations(wfcAdmin)).not.toContainEqual(
      expect.objectContaining({ fundraisingConsultant: expect.anything() }),
    );
  });
});
