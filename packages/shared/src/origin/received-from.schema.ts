import { z } from "zod";

export const receivedFromSchema = z
  .string()
  .max(260)
  .regex(/^(?:[a-z0-9._-]+|\[[0-9a-f:.]+\])(?::\d{1,5})?$/, "Endereço inválido");
