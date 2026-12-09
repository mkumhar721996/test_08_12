export type Role = 'wfc_admin' | 'fundraising_consultant' | 'org_admin' | 'org_staff';

export interface Caller {
  userId: string;
  role: Role;
  organizationId?: string;
}

export interface FundraisingConsultant {
  fullName: string;
  email: string | null;
  phone: string | null;
}

export interface Organization {
  id: string;
  name: string;
  fundraisingConsultantId: string | null;
}

export interface OrganizationWithConsultant extends Organization {
  fundraisingConsultant: FundraisingConsultant | null;
}

/** `fundraisingConsultant` is null when unassigned and omitted when the caller may not see it. */
export interface OrganizationDetail extends Organization {
  fundraisingConsultant?: FundraisingConsultant | null;
}
