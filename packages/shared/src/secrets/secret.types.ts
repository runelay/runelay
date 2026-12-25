import type { z } from "zod";
import type {
  createSecretSchema,
  SECRET_APPROVALS,
  SECRET_REQUEST_STATUSES,
  updateSecretSchema,
} from "./secret.schema";

export type SecretApproval = (typeof SECRET_APPROVALS)[number];
export type SecretRequestStatus = (typeof SECRET_REQUEST_STATUSES)[number];
export type CreateSecretInput = z.infer<typeof createSecretSchema>;
export type UpdateSecretInput = z.infer<typeof updateSecretSchema>;

export interface SecretView {
  id: string;
  name: string;
  apiKeyIds: string[];
  approval: SecretApproval;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

export interface SecretValueView {
  name: string;
  value: string;
}

export interface GrantedSecretView {
  name: string;
  approval: SecretApproval;
  updatedAt: string;
}

export interface SecretRequestView {
  id: string;
  secretName: string;
  apiKeyId: string;
  apiKeyName: string | null;
  organizationId: string;
  organizationName: string;
  approval: SecretApproval;
  status: SecretRequestStatus;
  createdAt: string;
  decidedAt: string | null;
  expiresAt: string;
}
