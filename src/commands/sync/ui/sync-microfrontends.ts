import fs from "fs";
import path from "path";
import { SynchronizationStep } from "../../../util/synchronization-step";
import { getEnvDirectory, logger } from "../../../util/utils";
import { getSyncFileName } from "../shared/naming";
import { MicrofrontendSpecification, OneCXValuesSpecification } from "../types";
import { SyncUIData } from "./sync-ui";

export interface SyncMicrofrontendsparams extends SyncUIData {
  uiName: string;
}

export class SyncMicrofrontends implements SynchronizationStep<SyncMicrofrontendsparams> {
  synchronize(
    values: OneCXValuesSpecification,
    { env, dry, ...params }: SyncMicrofrontendsparams,
  ): void {
    const importsDirectory = getEnvDirectory(
      "./onecx-data/product-store/microfrontends",
      env,
    );

    if (!values?.operator?.microfrontend) {
      logger.info(
        "No microfrontends found in values file. Skipping synchronization.",
      );
      return;
    }

    const microfrontends = values.operator.microfrontend.specs;
    const defaultEntrySuffix =
      values.operator.microfrontend.entrySuffix ?? "remoteEntry.js";
    const defaultShareScope = values.operator.microfrontend.spec?.shareScope;

    for (const [key, spec] of Object.entries(microfrontends)) {
      const fileName = getSyncFileName(params.productName, params.uiName, key);
      const filePath = path.join(importsDirectory, fileName);

      let remotePath = `/mfe/${spec.remoteName}/`;
      if (values?.routing?.path) {
        remotePath = values.routing.path;
      }

      const jsonContent = {
        appVersion: "xxx",
        appName: params.uiName,
        description: spec.description,
        remoteBaseUrl: remotePath,
        remoteEntry: `${remotePath}${spec.entrySuffix ?? defaultEntrySuffix}`,
        note: spec.note || "Imported MFE",
        exposedModule: spec.exposedModule,
        technology: spec.technology,
        remoteName: spec.remoteName,
        shareScope: spec.shareScope ?? defaultShareScope,
        tagName: spec.tagName,
        type: spec.type,
        deprecated: false,
        undeployed: false,
      };

      for (const requiredField of [
        "remoteName",
        "exposedModule",
        "tagName",
        "type",
      ]) {
        if (
          !Object.entries(spec).some(
            ([e, v]) => e === requiredField && v != null,
          )
        ) {
          logger.warning(
            `Missing field ${requiredField} in microfrontend spec ${key}, this can cause issues.`,
          );
        }
      }

      if (dry) {
        logger.info(
          `Dry Run: Would write to ${filePath} with content:`,
          JSON.stringify(jsonContent, null, 2),
        );
      } else {
        fs.writeFileSync(filePath, JSON.stringify(jsonContent, null, 2));
      }
    }

    logger.info("Microfrontends synchronized successfully.");
  }

  removeSynchronization(
    values: OneCXValuesSpecification,
    { env, dry, ...params }: SyncMicrofrontendsparams,
  ): void {
    const importsDirectory = getEnvDirectory(
      "./onecx-data/product-store/microfrontends",
      env,
    );

    if (!values?.operator?.microfrontend) {
      logger.info("No microfrontends found in values file. Skipping.");
      return;
    }

    const microfrontends = values.operator.microfrontend.specs;

    for (const [key, spec] of Object.entries(microfrontends)) {
      const currentFileName = getSyncFileName(
        params.productName,
        params.uiName,
        key,
      );
      // Legacy file name written by versions before the uiName standardization
      const legacyFileName =
        spec.remoteName && spec.remoteName !== params.uiName
          ? getSyncFileName(params.productName, spec.remoteName, key)
          : undefined;
      for (const fileName of [currentFileName, legacyFileName]) {
        if (!fileName) {
          continue;
        }
        const filePath = path.join(importsDirectory, fileName);
        if (fs.existsSync(filePath)) {
          // The legacy file name may belong to a different UI synced for the
          // same product (its uiName equals this spec's remoteName and the
          // spec key matches), so only delete it when its content matches the
          // spec being removed. Identical content in another UI's file cannot
          // be distinguished and would still be removed.
          if (fileName === legacyFileName && !matchesLegacySpec(filePath, spec)) {
            logger.warning(
              `Skipping ${filePath}: content does not match the microfrontend spec being removed.`,
            );
            continue;
          }
          if (dry) {
            logger.info(`Dry Run: Would remove ${filePath}`);
          } else {
            fs.unlinkSync(filePath);
          }
        }
      }
    }

    logger.info("Microfrontends removed successfully.");
  }
}

function matchesLegacySpec(
  filePath: string,
  spec: MicrofrontendSpecification,
): boolean {
  try {
    const content = JSON.parse(fs.readFileSync(filePath, "utf8"));
    return (
      content.remoteName === spec.remoteName &&
      content.exposedModule === spec.exposedModule &&
      content.tagName === spec.tagName
    );
  } catch {
    return false;
  }
}
