import fs from "fs";
import os from "os";
import path from "path";
import { OneCXValuesSpecification } from "../types";
import { SyncPermissions, SyncPermissionsParams } from "./sync-permissions";

function createValues(): OneCXValuesSpecification {
  return {
    image: {
      repository: "onecx-mock",
    },
    operator: {
      slot: {
        specs: {},
      },
      microfrontend: {
        specs: {},
      },
      permission: {
        spec: {
          permissions: {
            "user-management": {
              read: "READ",
              write: "WRITE",
            },
          },
        },
      },
    },
  };
}

describe("SyncPermissions", () => {
  const defaultParams: SyncPermissionsParams = {
    productName: "test-product",
    env: "dev",
    role: "role",
    icon: "icon",
    dry: false,
    remove: false,
    verbose: false,
    onecxSectionPath: "app",
    appName: "onecx-mock",
    roleName: "onecx-admin",
  };

  beforeEach(() => {
    jest.clearAllMocks();
    jest.restoreAllMocks();
  });

  test("synchronize writes <productName>.json assignments file by default", () => {
    const envDir = fs.mkdtempSync(path.join(os.tmpdir(), "sync-permissions-"));
    fs.mkdirSync(path.join(envDir, "onecx-data", "permission"), {
      recursive: true,
    });
    fs.mkdirSync(path.join(envDir, "onecx-data", "permission-assignment"), {
      recursive: true,
    });

    const params: SyncPermissionsParams = {
      ...defaultParams,
      env: envDir,
    };

    try {
      new SyncPermissions().synchronize(createValues(), params);

      const assignmentsFilePath = path.join(
        envDir,
        "onecx-data",
        "permission-assignment",
        "test-product.json",
      );
      expect(fs.existsSync(assignmentsFilePath)).toBe(true);

      const assignments = JSON.parse(fs.readFileSync(assignmentsFilePath, "utf8"));
      expect(assignments.id).toBe(
        "onecx-local-env-import-assignments-test-product",
      );
      expect(assignments.assignments["test-product"]["onecx-mock"][
        "onecx-admin"
      ]["user-management"]).toEqual(["read", "write"]);
    } finally {
      fs.rmSync(envDir, { recursive: true, force: true });
    }
  });

  test("removeSynchronization removes assignments written by synchronize without throwing", () => {
    const envDir = fs.mkdtempSync(path.join(os.tmpdir(), "sync-permissions-"));
    fs.mkdirSync(path.join(envDir, "onecx-data", "permission"), {
      recursive: true,
    });
    fs.mkdirSync(path.join(envDir, "onecx-data", "permission-assignment"), {
      recursive: true,
    });

    const params: SyncPermissionsParams = {
      ...defaultParams,
      env: envDir,
    };

    try {
      const values = createValues();
      const permissions = new SyncPermissions();
      permissions.synchronize(values, params);

      const assignmentsFilePath = path.join(
        envDir,
        "onecx-data",
        "permission-assignment",
        "test-product.json",
      );
      expect(fs.existsSync(assignmentsFilePath)).toBe(true);

      expect(() => permissions.removeSynchronization(values, params)).not.toThrow();

      const assignments = JSON.parse(fs.readFileSync(assignmentsFilePath, "utf8"));
      expect(assignments.assignments["test-product"]).toBeUndefined();
      expect(Object.keys(assignments.assignments)).toEqual([]);

      // The permissions import file is removed as well
      expect(
        fs.existsSync(
          path.join(envDir, "onecx-data", "permission", "test-product_onecx-mock.json"),
        ),
      ).toBe(false);
    } finally {
      fs.rmSync(envDir, { recursive: true, force: true });
    }
  });
});