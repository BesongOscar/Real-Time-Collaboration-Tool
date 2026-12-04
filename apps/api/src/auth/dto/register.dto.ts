// apps/api/src/auth/dto/register.dto.ts
import { Transform } from "class-transformer";
import {
  IsEmail,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from "class-validator";
import { normalizeLower } from "./normalize";  // This import statement brings in the normalizeLower function from the normalize.ts file. The normalizeLower function is used to transform input values to lowercase and trim whitespace, ensuring consistent formatting for email and username fields in the RegisterDto class.

export class RegisterDto {
  @Transform(normalizeLower)
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @Transform(normalizeLower)
  @IsString()
  @MinLength(3)
  @MaxLength(32)
  @Matches(/^[a-z0-9_-]+$/, {
    message:
      "username may contain lowercase letters, numbers, underscores and hyphens only",
  })
  username!: string;

  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password!: string;
}