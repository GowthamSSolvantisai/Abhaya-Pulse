import { IsString, IsOptional, IsEnum } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AppraisalStatus } from '@/common/enums/prisma-runtime';

export class ApproveAppraisalDto {
  @ApiProperty({ enum: [AppraisalStatus.APPROVED, AppraisalStatus.REJECTED, AppraisalStatus.REVISION_REQUESTED] })
  @IsEnum(AppraisalStatus)
  status: AppraisalStatus;

  @ApiPropertyOptional({ example: 'Approved with recommendation for additional training' })
  @IsOptional()
  @IsString()
  comments?: string;
}
