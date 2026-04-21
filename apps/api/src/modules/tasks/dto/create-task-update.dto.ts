import { IsString, IsOptional, IsInt, Min, Max, MinLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateTaskUpdateDto {
  @ApiProperty({ example: 'Completed the first draft of documentation' })
  @IsString()
  @MinLength(1)
  content: string;

  @ApiPropertyOptional({ example: 60 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  progress?: number;
}
