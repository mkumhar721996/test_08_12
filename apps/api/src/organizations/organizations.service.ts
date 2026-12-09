import { Injectable, NotFoundException } from '@nestjs/common';
import { canViewFundraisingConsultant, canViewOrganization } from './organization-access';
import { Caller, Organization, OrganizationDetail } from './organization.types';
import { OrganizationsRepository } from './organizations.repository';

@Injectable()
export class OrganizationsService {
  constructor(private readonly repository: OrganizationsRepository) {}

  async listOrganizations(caller: Caller): Promise<Organization[]> {
    const all = await this.repository.findAll();
    return all
      .filter((org) => canViewOrganization(caller, org))
      .map(({ id, name, fundraisingConsultantId }) => ({ id, name, fundraisingConsultantId }));
  }

  async getOrganization(caller: Caller, id: string): Promise<OrganizationDetail> {
    const org = await this.repository.findById(id);
    // 404 rather than 403 so the existence of other organizations is not revealed.
    if (!org || !canViewOrganization(caller, org)) {
      throw new NotFoundException('Organization not found');
    }
    const { fundraisingConsultant, ...fields } = org;
    return canViewFundraisingConsultant(caller, org) ? { ...fields, fundraisingConsultant } : fields;
  }
}
