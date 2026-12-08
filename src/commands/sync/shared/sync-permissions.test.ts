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

      // The permissions import file is written by synchronize
      const permissionFilePath = path.join(
        envDir,
        "onecx-data",
        "permission",
        "test-product_onecx-mock.json",
      );
      expect(fs.existsSync(permissionFilePath)).toBe(true);
      const permissionFile = JSON.parse(
        fs.readFileSync(permissionFilePath, "utf8"),
      );
      expect(permissionFile).toEqual({
        name: "onecx-mock",
        permissions: [
          { resource: "user-management", action: "read" },
          { resource: "user-management", action: "write" },
        ],
      });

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

  test("synchronize creates neither the import file nor the assignments file when the values have no permissions", () => {
    const cases: { name: string; values: OneCXValuesSpecification }[] = [
      {
        name: "operator.permission omitted",
        values: (() => {
          const v = createValues();
          // permission is required by the type, so build the operator
          // without it via destructuring
          const { permission, ...operatorWithoutPermission } = v.operator!;
          void permission;
          return {
            ...v,
            operator: operatorWithoutPermission,
          } as OneCXValuesSpecification;
        })(),
      },
      {
        name: "permissions empty",
        values: (() => {
          const v = createValues();
          v.operator!.permission = { spec: { permissions: {} } };
          return v;
        })(),
      },
    ];

    for (const testCase of cases) {
      const envDir = fs.mkdtempSync(path.join(os.tmpdir(), "sync-permissions-"));
      fs.mkdirSync(path.join(envDir, "onecx-data", "permission"), {
        recursive: true,
      });

      try {
        const params: SyncPermissionsParams = {
          ...defaultParams,
          env: envDir,
        };

        new SyncPermissions().synchronize(testCase.values, params);

        // No import file and no assignments file may be created
        const permissionDir = path.join(envDir, "onecx-data", "permission");
        const assignmentsDir = path.join(
          envDir,
          "onecx-data",
          "permission-assignment",
        );
        expect(fs.readdirSync(permissionDir)).toEqual([]);
        expect(fs.existsSync(assignmentsDir)).toBe(false);
      } finally {
        fs.rmSync(envDir, { recursive: true, force: true });
      }
    }
  });

  test("removeSynchronization does not throw when the assignments file is absent", () => {
    const envDir = fs.mkdtempSync(path.join(os.tmpdir(), "sync-permissions-"));
    const permissionDir = path.join(envDir, "onecx-data", "permission");
    fs.mkdirSync(permissionDir, { recursive: true });
    const permissionFilePath = path.join(
      permissionDir,
      "test-product_onecx-mock.json",
    );
    fs.writeFileSync(
      permissionFilePath,
      JSON.stringify({ name: "onecx-mock", permissions: [] }, null, 2),
    );

    const params: SyncPermissionsParams = {
      ...defaultParams,
      env: envDir,
    };

    try {
      expect(() =>
        new SyncPermissions().removeSynchronization(createValues(), params),
      ).not.toThrow();

      // The import file is removed, and no assignments file is created
      expect(fs.existsSync(permissionFilePath)).toBe(false);
      expect(
        fs.existsSync(
          path.join(envDir, "onecx-data", "permission-assignment", "test-product.json"),
        ),
      ).toBe(false);
    } finally {
      fs.rmSync(envDir, { recursive: true, force: true });
    }
  });

  test("removeSynchronization removes an import file written by an older version even without permissions", () => {
    const envDir = fs.mkdtempSync(path.join(os.tmpdir(), "sync-permissions-"));
    const permissionDir = path.join(envDir, "onecx-data", "permission");
    fs.mkdirSync(permissionDir, { recursive: true });
    const permissionFilePath = path.join(
      permissionDir,
      "test-product_onecx-mock.json",
    );
    fs.writeFileSync(
      permissionFilePath,
      JSON.stringify({ name: "onecx-mock", permissions: [] }, null, 2),
    );

    const valuesWithoutPermissions = createValues();
    valuesWithoutPermissions.operator!.permission = {
      spec: { permissions: {} },
    };

    const params: SyncPermissionsParams = {
      ...defaultParams,
      env: envDir,
    };

    try {
      expect(() =>
        new SyncPermissions().removeSynchronization(valuesWithoutPermissions, params),
      ).not.toThrow();

      expect(fs.existsSync(permissionFilePath)).toBe(false);
    } finally {
      fs.rmSync(envDir, { recursive: true, force: true });
    }
  });
});
