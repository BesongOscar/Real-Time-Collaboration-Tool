// create-workspace.dto.ts
import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class CreateWorkspaceDto {     // DTO for creating a workspace
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  name!: string;   // The name of the workspace, must be a non-empty string with a maximum length of 80 characters

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string | null;    // An optional description for the workspace, can be null or a string with a maximum length of 500 characters
}