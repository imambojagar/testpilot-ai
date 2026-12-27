import { IsIn, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

export class CreateRepositoryDto {
  @IsString()
  @MaxLength(200)
  @Matches(/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/, {
    message: 'full_name must look like owner/repository'
  })
  full_name!: string;

  @IsOptional()
  @IsIn(['github'])
  provider?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  default_branch?: string;
}
