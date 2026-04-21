import { IsOptional, IsEnum, IsString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { ReviewPeriod, ReviewStatus } from '@/common/enums/prisma-runtime';

import { PaginationDto } from '@/common/dto/pagination.dto';

export class ReviewQueryDto extends PaginationDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  subjectId?: string;

  @ApiPropertyOptional({ enum: ReviewPeriod })
  @IsOptional()
  @IsEnum(ReviewPeriod)
  period?: ReviewPeriod;

  @ApiPropertyOptional({ enum: ReviewStatus })
  @IsOptional()
  @IsEnum(ReviewStatus)
  status?: ReviewStatus;
}
