// apps/api/src/auth/dto/login.dto.ts
import { Transform } from "class-transformer";
import { IsEmail, IsString, MaxLength, MinLength } from "class-validator";
import { normalizeLower } from "./normalize";

export class LoginDto {
  @Transform(normalizeLower)
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(72)
  password!: string;
}