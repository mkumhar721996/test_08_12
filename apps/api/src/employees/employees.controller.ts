import { Body, Controller, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { AuthedRequest, AuthUser } from '../auth/auth.types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { CreateEmployeeDto } from './dto/create-employee.dto';
import { UpdateEmployeeDto } from './dto/update-employee.dto';
import { EmployeesService } from './employees.service';

const userOf = (req: AuthedRequest): AuthUser => req.user!;

@Controller('employees')
@UseGuards(JwtAuthGuard, RolesGuard)
export class EmployeesController {
  constructor(private readonly employees: EmployeesService) {}

  @Get()
  @Roles('hr_admin', 'payroll_admin')
  list(@Req() req: AuthedRequest, @Query('department') department?: string, @Query('q') q?: string) {
    return this.employees.list(userOf(req), { department: department || undefined, q: q || undefined });
  }

  // Declared before ':id' so "me" is not read as an id.
  @Get('me')
  @Roles('hr_admin', 'payroll_admin', 'employee')
  me(@Req() req: AuthedRequest) {
    return this.employees.me(userOf(req));
  }

  @Get(':id')
  @Roles('hr_admin', 'payroll_admin', 'employee')
  get(@Req() req: AuthedRequest, @Param('id') id: string) {
    return this.employees.get(userOf(req), id);
  }

  @Get(':id/history')
  @Roles('hr_admin')
  history(@Req() req: AuthedRequest, @Param('id') id: string) {
    return this.employees.history(userOf(req), id);
  }

  @Post()
  @Roles('hr_admin')
  create(@Req() req: AuthedRequest, @Body() dto: CreateEmployeeDto) {
    return this.employees.create(userOf(req), dto);
  }

  @Patch(':id')
  @Roles('hr_admin')
  update(@Req() req: AuthedRequest, @Param('id') id: string, @Body() dto: UpdateEmployeeDto) {
    return this.employees.update(userOf(req), id, dto);
  }
}
