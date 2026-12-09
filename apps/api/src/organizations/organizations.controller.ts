import { Controller, Get, Param } from '@nestjs/common';
import { CurrentUser } from './current-user.decorator';
import { Caller, Organization, OrganizationDetail } from './organization.types';
import { OrganizationsService } from './organizations.service';

@Controller('organizations')
export class OrganizationsController {
  constructor(private readonly service: OrganizationsService) {}

  @Get()
  list(@CurrentUser() caller: Caller): Promise<Organization[]> {
    return this.service.listOrganizations(caller);
  }

  @Get(':id')
  get(@CurrentUser() caller: Caller, @Param('id') id: string): Promise<OrganizationDetail> {
    return this.service.getOrganization(caller, id);
  }
}
