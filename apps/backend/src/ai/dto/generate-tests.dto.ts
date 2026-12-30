
import {
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Min,
  ArrayNotEmpty,
  ArrayUnique,
} from 'class-validator';

export type GeneratedTestType =
  | 'unit'
  | 'integration'
  | 'api'
  | 'regression';

export class GenerateTestsDto {
  @IsString()
  @Matches(
    /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/,
    {
      message: 'Repository must be in owner/repository format.',
    },
  )
  fullName!: string;

  @IsInt()
  @Min(1)
  pullNumber!: number;

  @IsUUID()
  analysisId!: string;

  @IsOptional()
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsIn(
    ['unit', 'integration', 'api', 'regression'],
    { each: true },
  )
  testTypes?: GeneratedTestType[];
}
