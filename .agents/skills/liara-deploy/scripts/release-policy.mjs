import path from "node:path";
import { z } from "zod";
import { productionRepository } from "./release-record.mjs";

const reference = z.string().trim().min(1).max(500);
const sha = z.string().regex(/^[a-f0-9]{40}$/);
const id = z.string().regex(/^[\w-]{1,80}$/);
const approval = z.object({ operationId: z.uuid(), sourceSha: sha,
  configuration: z.string().regex(/^[a-f0-9]{64}$/), scope: z.enum(["preserve", "initialize"]), ownerGo: reference }).strict();
const confirmation = z.object({ operationId: z.uuid(), sourceSha: sha, releaseId: id,
  tag: z.string().regex(/^v[1-9][0-9]*$/), ownerGo: reference }).strict();
const database = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("unchanged") }).strict(),
  z.object({ mode: z.literal("migrations"), ownerGo: reference, backup: z.object({
    name: z.string().regex(/^[\w./-]{1,200}$/), completedAt: z.iso.datetime(), bytes: z.number().int().positive(),
  }).strict() }).strict(),
]);

// These are operator acknowledgements of existing authority, not grants of it.
// Keeping them outside operationInput allows adding them after inspecting a plan.
export function releasePolicy(config, { inspection = false } = {}) {
  const environment = z.enum(["staging", "production"]).parse(config.environment ?? "staging");
  const app = z.string().regex(/^[a-z0-9-]+$/).parse(config.app);
  id.parse(config.projectId);
  if (config.deploymentBaseline !== undefined && config.configurationInitialization !== undefined) throw Error("Choose preservation or explicit configuration initialization");
  const configurationMode = config.configurationInitialization === undefined ? "preserve" : "initialize";
  if (environment === "staging") {
    if (app === "baham-berim" || config.stagingContractAcknowledged !== true) throw Error("Explicit dedicated staging acknowledgement required");
    if (config.productionAuthorization || config.productionConfirmation || config.recordRepository?.toLowerCase() === productionRepository.toLowerCase()) throw Error("Production authority/repository cannot be used for staging");
    return { environment, configurationMode, recordRepository: config.recordRepository, recordRepo: config.recordRepo,
      authorizeDeployment: async () => true, authorizeVerification: async () => true };
  }
  if (app !== "baham-berim") throw Error("Production mode requires the exact production app");
  if (config.recordRepository && config.recordRepository.toLowerCase() !== productionRepository.toLowerCase()) throw Error("Production record repository mismatch");
  const recordRepo = config.recordRepo ?? config.repo;
  if (!path.isAbsolute(recordRepo || "")) throw Error("Absolute production record checkout required");
  const databasePlan = inspection ? undefined : database.parse(config.databasePlan);
  const grant = config.productionAuthorization === undefined ? null : approval.parse(config.productionAuthorization);
  const confirmed = config.productionConfirmation === undefined ? null : confirmation.parse(config.productionConfirmation);
  return { environment, configurationMode, databasePlan, recordRepository: productionRepository, recordRepo,
    authorizeDeployment: async state => !inspection && Boolean(grant && grant.operationId === state.id &&
      grant.sourceSha === state.frozenSha && grant.configuration === state.configuration && grant.scope === configurationMode),
    authorizeVerification: async state => !inspection && Boolean(confirmed && confirmed.operationId === state.id &&
      confirmed.sourceSha === state.frozenSha && confirmed.releaseId === state.release?.id && confirmed.tag === state.release?.tag),
  };
}

export function operationInput(config) {
  return { app: config.app, projectId: config.projectId, publicConfig: config.publicConfig, verification: config.verification,
    deploymentBaseline: config.deploymentBaseline,
    // Preserve legacy JSON hashes: new absent/staging fields serialize away.
    environment: config.environment === "production" ? "production" : undefined,
    configurationInitialization: config.configurationInitialization,
    databasePlan: config.environment === "production" ? config.databasePlan : undefined };
}
