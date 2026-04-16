import { z } from 'zod';
const schema = z.object({
  DATABASE_URL: z.string().min(1),
  PORT: z.coerce.number().default(8787),
  LOG_LEVEL: z.string().default('info'),
});
export const env = schema.parse(process.env);
