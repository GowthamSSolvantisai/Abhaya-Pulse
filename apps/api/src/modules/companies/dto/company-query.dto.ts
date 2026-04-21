import { IsOptional, IsEnum } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { CompanyStatus } from '@/common/enums/prisma-runtime';

import { PaginationDto } from '@/common/dto/pagination.dto';

export class CompanyQueryDto extends PaginationDto {
  @ApiPropertyOptional({ enum: CompanyStatus })
  @IsOptional()
  @IsEnum(CompanyStatus)
  status?: CompanyStatus;
}
