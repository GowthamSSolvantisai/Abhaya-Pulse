import { IsString, IsOptional, IsNumber, IsDateString, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateAppraisalDto {
  @ApiProperty()
  @IsString()
  subjectId: string;

  @ApiProperty({ example: 50000 })
  @IsNumber()
  @Min(0)
  currentSalary: number;

  @ApiProperty({ example: 55000 })
  @IsNumber()
  @Min(0)
  recommendedSalary: number;

  @ApiProperty({ example: '2024-04-01' })
  @IsDateString()
  effectiveDate: string;

  @ApiPropertyOptional({ example: 'Excellent performance and contributions to the team' })
  @IsOptional()
  @IsString()
  justification?: string;
}
