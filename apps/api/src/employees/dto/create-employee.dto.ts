import { IsIn, IsISO8601, IsNotEmpty, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { EmploymentType } from '../employees.repository';

export const EMPLOYMENT_TYPES: EmploymentType[] = ['full_time', 'part_time', 'contract'];

export class CreateEmployeeDto {
  @IsString()
  @IsNotEmpty()
  fullName!: string;

  @IsString()
  @IsNotEmpty()
  workEmail!: string;

  @IsString()
  @IsNotEmpty()
  jobTitle!: string;

  @IsIn(EMPLOYMENT_TYPES)
  employmentType!: EmploymentType;

  @IsISO8601({ strict: true })
  startDate!: string;

  @IsString()
  @IsNotEmpty()
  departmentId!: string;

  @IsOptional()
  @IsString()
  managerId?: string | null;

  @IsOptional()
  @IsNumber()
  @Min(0)
  salary?: number;

  @IsOptional()
  @IsString()
  bankAccount?: string;

  @IsOptional()
  @IsString()
  taxId?: string;
}
