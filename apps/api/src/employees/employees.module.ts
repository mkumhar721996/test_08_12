import { Module } from '@nestjs/common';
import { OktaTokenVerifier, TokenVerifier } from '../auth/token-verifier';
import { DepartmentsController } from './departments.controller';
import { EmployeesController } from './employees.controller';
import { EmployeesRepository } from './employees.repository';
import { EmployeesService } from './employees.service';
import { PostgresEmployeesRepository } from './postgres-employees.repository';

@Module({
  controllers: [EmployeesController, DepartmentsController],
  providers: [
    EmployeesService,
    { provide: EmployeesRepository, useClass: PostgresEmployeesRepository },
    { provide: TokenVerifier, useClass: OktaTokenVerifier },
  ],
})
export class EmployeesModule {}
