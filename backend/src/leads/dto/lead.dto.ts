import { IsString, IsNotEmpty, IsOptional, IsEnum, IsNumber, IsArray, Matches, Min, Max } from 'class-validator';
import { LeadStatus } from '@prisma/client';

const NOT_BLANK = /\S/;

export class CreateLeadDto {
  @IsString()
  @Matches(NOT_BLANK, { message: "Ism kiritilishi shart" })
  fullName: string;

  @IsString()
  @Matches(NOT_BLANK, { message: "Telefon raqami kiritilishi shart" })
  phone: string;

  @IsString()
  @IsOptional()
  email?: string;

  @IsString()
  @IsOptional()
  courseId?: string;

  @IsString()
  @IsOptional()
  pipelineId?: string;

  @IsString()
  @IsOptional()
  stageId?: string;

  @IsString()
  @IsOptional()
  source?: string;

  @IsEnum(LeadStatus)
  @IsOptional()
  status?: LeadStatus;

  @IsString()
  @IsOptional()
  managerId?: string;

  @IsString()
  @IsOptional()
  notes?: string;

  @IsNumber()
  @IsOptional()
  amount?: number;

  @IsArray()
  @IsOptional()
  tags?: string[];

  @IsString()
  @IsOptional()
  branchId?: string;
}

export class UpdateLeadDto {
  @IsString()
  @IsOptional()
  @Matches(NOT_BLANK, { message: "Ism kiritilishi shart" })
  fullName?: string;

  @IsString()
  @IsOptional()
  @Matches(NOT_BLANK, { message: "Telefon raqami kiritilishi shart" })
  phone?: string;

  @IsString()
  @IsOptional()
  email?: string;

  @IsString()
  @IsOptional()
  courseId?: string;

  @IsString()
  @IsOptional()
  pipelineId?: string;

  @IsString()
  @IsOptional()
  stageId?: string;

  @IsString()
  @IsOptional()
  source?: string;

  @IsEnum(LeadStatus)
  @IsOptional()
  status?: LeadStatus;

  @IsString()
  @IsOptional()
  managerId?: string;

  @IsString()
  @IsOptional()
  notes?: string;

  @IsNumber()
  @IsOptional()
  amount?: number;

  @IsArray()
  @IsOptional()
  tags?: string[];

  @IsString()
  @IsOptional()
  branchId?: string;
}

export class MoveLeadStageDto {
  @IsString()
  @IsNotEmpty()
  stageId: string;
}

export class QueryLeadDto {
  @IsEnum(LeadStatus)
  @IsOptional()
  status?: LeadStatus;

  @IsString()
  @IsOptional()
  search?: string;

  @IsString()
  @IsOptional()
  type?: string;

  @IsString()
  @IsOptional()
  pipelineId?: string;

  @IsString()
  @IsOptional()
  stageId?: string;

  @IsString()
  @IsOptional()
  managerId?: string;

  @IsString()
  @IsOptional()
  branchId?: string;

  @IsNumber()
  @IsOptional()
  @Min(1)
  page?: number;

  @IsNumber()
  @IsOptional()
  @Min(1)
  @Max(100)
  limit?: number;
}
