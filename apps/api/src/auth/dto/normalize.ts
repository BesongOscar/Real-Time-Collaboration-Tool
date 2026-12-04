// apps/api/src/auth/dto/normalize.ts
import type { TransformFnParams } from "class-transformer";

export const normalizeLower = ({ value }: TransformFnParams) =>
  typeof value === "string" ? value.trim().toLowerCase() : value;