import { z } from "zod";

const attempt = z.string().regex(/^[a-f0-9]{32}$/);
export const attribution = z.strictObject({ list: z.uuid(), attempt });
export const selectedResult = z.strictObject({ attempt, proof: z.string().regex(/^[a-f0-9]{64}$/) });
export type InstagramSelection = z.input<typeof selectedResult>;

// Map result selection and server validation must use the same precision.
export const formCoordinate = (value: number) => value.toFixed(6);
