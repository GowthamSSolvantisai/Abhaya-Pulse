import {
  IsString,
  IsOptional,
  IsEnum,
  IsInt,
  Min,
  Max,
  IsDateString,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ReviewPeriod } from '@/common/enums/prisma-runtime';

export class CreateReviewDto {
  @ApiProperty()
  @IsString()
  subjectId: string;

  @ApiProperty({ enum: ReviewPeriod })
  @IsEnum(ReviewPeriod)
  period: ReviewPeriod;

  @ApiProperty({ example: '2024-01-01' })
  @IsDateString()
  periodStart: string;

  @ApiProperty({ example: '2024-03-31' })
  @IsDateString()
  periodEnd: string;

  @ApiProperty({ example: 4, minimum: 1, maximum: 5 })
  @IsInt()
  @Min(1)
  @Max(5)
  rating: number;

  @ApiPropertyOptional({ example: 'Excellent communication skills' })
  @IsOptional()
  @IsString()
  strengths?: string;

  @ApiPropertyOptional({ example: 'Time management could be improved' })
  @IsOptional()
  @IsString()
  improvements?: string;

  @ApiPropertyOptional({ example: 'Complete project management certification' })
  @IsOptional()
  @IsString()
  goals?: string;

  @ApiPropertyOptional({ example: 'Great quarter overall' })
  @IsOptional()
  @IsString()
  comments?: string;
}
