import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { AuthedRequest } from '../auth/auth.types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { EmployeesService } from './employees.service';

@Controller('departments')
@UseGuards(JwtAuthGuard, RolesGuard)
export class DepartmentsController {
  constructor(private readonly employees: EmployeesService) {}

  @Get()
  @Roles('hr_admin', 'payroll_admin')
  list(@Req() req: AuthedRequest) {
    return this.employees.departments(req.user!);
  }
}
