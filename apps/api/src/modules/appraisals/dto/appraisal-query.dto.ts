import { IsOptional, IsEnum } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { AppraisalStatus } from '@/common/enums/prisma-runtime';

import { PaginationDto } from '@/common/dto/pagination.dto';

export class AppraisalQueryDto extends PaginationDto {
  @ApiPropertyOptional({ enum: AppraisalStatus })
  @IsOptional()
  @IsEnum(AppraisalStatus)
  status?: AppraisalStatus;
}
