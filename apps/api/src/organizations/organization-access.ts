import { Caller, Organization } from './organization.types';

export function canViewOrganization(caller: Caller, org: Organization): boolean {
  switch (caller.role) {
    case 'wfc_admin':
      return true;
    case 'fundraising_consultant':
      return org.fundraisingConsultantId === caller.userId;
    case 'org_admin':
    case 'org_staff':
      return org.id === caller.organizationId;
    default:
      return false;
  }
}

export const canViewFundraisingConsultant = canViewOrganization;
