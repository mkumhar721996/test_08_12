import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Principal } from '../auth/principal';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { Department } from './departments.repository';
import { DepartmentsService } from './departments.service';

@Controller('departments')
@UseGuards(JwtAuthGuard, RolesGuard)
export class DepartmentsController {
  constructor(private readonly departments: DepartmentsService) {}

  @Get()
  @Roles('hr_admin', 'payroll_admin')
  async list(@Req() req: { principal: Principal }): Promise<{ departments: Department[]; canManage: boolean }> {
    return { departments: await this.departments.list(), canManage: req.principal.role === 'hr_admin' };
  }

  @Post()
  @Roles('hr_admin')
  create(@Body() body: { name?: unknown }): Promise<Department> {
    return this.departments.create(body?.name);
  }

  @Patch(':id')
  @Roles('hr_admin')
  rename(@Param('id') id: string, @Body() body: { name?: unknown }): Promise<Department> {
    return this.departments.rename(id, body?.name);
  }

  @Delete(':id')
  @HttpCode(204)
  @Roles('hr_admin')
  remove(@Param('id') id: string): Promise<void> {
    return this.departments.remove(id);
  }
}
