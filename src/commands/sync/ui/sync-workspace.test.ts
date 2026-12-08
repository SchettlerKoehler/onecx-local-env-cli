import fs from "fs";
import os from "os";
import path from "path";
import { logger } from "../../../util/utils";
import {
  MicrofrontendSpecification,
  OneCXValuesSpecification,
} from "../types";
import {
  SyncWorkspace,
  SyncWorkspacesParameters,
} from "./sync-workspace";

describe("SyncWorkspace", () => {
  const values: OneCXValuesSpecification = {
    image: {
      repository: "onecx-mock",
    },
    operator: {
      microfrontend: {
        specs: {
          "shell-toast": {
            remoteName: "onecx-shell",
            name: "shell-toast",
            description: "Display shell toast notifications",
            exposedModule: "./OneCXShellToastComponent",
            note: "Imported MFE",
            technology: "WEBCOMPONENTMODULE",
            tagName: "ocx-shell-toast-component",
            type: "COMPONENT",
          },
          "shell-toast-custom": {
            remoteName: "onecx-shell",
            name: "shell-toast-custom",
            description: "Display shell toast notifications",
            exposedModule: "./OneCXShellToastComponent",
            note: "Imported MFE",
            technology: "WEBCOMPONENTMODULE",
            tagName: "ocx-shell-toast-component",
            type: "COMPONENT",
          },
        },
      },
      slot: {
        specs: {},
      },
      permission: {
        spec: {
          permissions: {},
        },
      },
    },
  };

  const params: SyncWorkspacesParameters = {
    productName: "test",
    pathToValues: "path",
    basePath: "base",
    env: "dev",
    role: "role",
    icon: "icon",
    dry: false,
    remove: false,
    verbose: false,
    onecxSectionPath: "app",
    uiName: "onecx-mock",
    workspaceName: "ADMIN",
  };

  function setupWorkspaceFile(
    products: unknown[] = [
      {
        productName: "test",
        baseUrl: "base",
        microfrontends: [],
      },
    ],
  ): string {
    const envDir = fs.mkdtempSync(path.join(os.tmpdir(), "sync-workspace-"));
    const workspaceDir = path.join(envDir, "onecx-data", "workspace");
    fs.mkdirSync(workspaceDir, { recursive: true });
    const workspaceFilePath = path.join(workspaceDir, "workspace.json");
    fs.writeFileSync(
      workspaceFilePath,
      JSON.stringify(
        {
          workspaces: {
            ADMIN: {
              products,
            },
          },
        },
        null,
        2,
      ),
    );
    return envDir;
  }

  function readWorkspaceFile(envDir: string): unknown {
    return JSON.parse(
      fs.readFileSync(
        path.join(envDir, "onecx-data", "workspace", "workspace.json"),
        "utf8",
      ),
    );
  }

  test("adds one microfrontend entry with appId equal to uiName", () => {
    const envDir = setupWorkspaceFile();
    try {
      const paramsWithEnv: SyncWorkspacesParameters = {
        ...params,
        env: envDir,
      };

      new SyncWorkspace().synchronize(values, paramsWithEnv);

      const workspace = JSON.parse(
        fs.readFileSync(
          path.join(envDir, "onecx-data", "workspace", "workspace.json"),
          "utf8",
        ),
      );
      const product = workspace.workspaces.ADMIN.products.find(
        (p: { productName: string }) => p.productName === "test",
      );

      // All microfrontends of one UI share the same appId, so there is
      // exactly one entry, even though the values contain multiple specs
      expect(product.microfrontends).toEqual([
        {
          appId: "onecx-mock",
          basePath: "/",
        },
      ]);
      expect(product.microfrontends[0].appId).toBe(paramsWithEnv.uiName);
    } finally {
      fs.rmSync(envDir, { recursive: true, force: true });
    }
  });

  test("skips synchronization when microfrontend specs are empty", () => {
    const envDir = setupWorkspaceFile();
    try {
      const paramsWithEnv: SyncWorkspacesParameters = {
        ...params,
        env: envDir,
      };
      const emptySpecsValues: OneCXValuesSpecification = {
        ...values,
        operator: {
          ...values.operator!,
          microfrontend: {
            entrySuffix: "remoteEntry.js",
            specs: {},
          },
        },
      };

      new SyncWorkspace().synchronize(emptySpecsValues, paramsWithEnv);

      const workspace = JSON.parse(
        fs.readFileSync(
          path.join(envDir, "onecx-data", "workspace", "workspace.json"),
          "utf8",
        ),
      );
      const product = workspace.workspaces.ADMIN.products.find(
        (p: { productName: string }) => p.productName === "test",
      );

      // No microfrontend entry should be added when specs are empty
      expect(product.microfrontends).toEqual([]);
    } finally {
      fs.rmSync(envDir, { recursive: true, force: true });
    }
  });

  test("removeSynchronization removes only the microfrontend of the given uiName", () => {
    const envDir = setupWorkspaceFile([
      {
        productName: "test",
        baseUrl: "base",
        microfrontends: [
          { appId: "onecx-mock", basePath: "/" },
          { appId: "other-ui", basePath: "/" },
        ],
      },
    ]);
    try {
      new SyncWorkspace().removeSynchronization(values, {
        ...params,
        env: envDir,
        remove: true,
      });

      const workspace = readWorkspaceFile(envDir) as {
        workspaces: { ADMIN: { products: unknown[] } };
      };
      const products = workspace.workspaces.ADMIN.products as {
        productName: string;
        microfrontends: { appId: string; basePath: string }[];
      }[];

      // A product can be used by several UIs, so removing one UI must not
      // drop the whole product
      expect(products).toHaveLength(1);
      expect(products[0].productName).toBe("test");
      expect(products[0].microfrontends).toEqual([
        { appId: "other-ui", basePath: "/" },
      ]);
    } finally {
      fs.rmSync(envDir, { recursive: true, force: true });
    }
  });

  test("removeSynchronization removes the product when its last microfrontend is removed", () => {
    const envDir = setupWorkspaceFile([
      {
        productName: "test",
        baseUrl: "base",
        microfrontends: [{ appId: "onecx-mock", basePath: "/" }],
      },
    ]);
    try {
      new SyncWorkspace().removeSynchronization(values, {
        ...params,
        env: envDir,
        remove: true,
      });

      const workspace = readWorkspaceFile(envDir) as {
        workspaces: { ADMIN: { products: unknown[] } };
      };

      expect(workspace.workspaces.ADMIN.products).toEqual([]);
    } finally {
      fs.rmSync(envDir, { recursive: true, force: true });
    }
  });

  test("removeSynchronization keeps other products untouched", () => {
    const envDir = setupWorkspaceFile([
      {
        productName: "test",
        baseUrl: "base",
        microfrontends: [
          { appId: "onecx-mock", basePath: "/" },
          { appId: "other-ui", basePath: "/" },
        ],
      },
      {
        productName: "other-product",
        baseUrl: "other-base",
        microfrontends: [{ appId: "onecx-mock", basePath: "/" }],
      },
    ]);
    try {
      new SyncWorkspace().removeSynchronization(values, {
        ...params,
        env: envDir,
        remove: true,
      });

      const workspace = readWorkspaceFile(envDir) as {
        workspaces: { ADMIN: { products: unknown[] } };
      };
      const products = workspace.workspaces.ADMIN.products as {
        productName: string;
        microfrontends: { appId: string; basePath: string }[];
      }[];

      expect(products.map((p) => p.productName)).toEqual([
        "test",
        "other-product",
      ]);
      expect(products[0].microfrontends).toEqual([
        { appId: "other-ui", basePath: "/" },
      ]);
      expect(products[1]).toEqual({
        productName: "other-product",
        baseUrl: "other-base",
        microfrontends: [{ appId: "onecx-mock", basePath: "/" }],
      });
    } finally {
      fs.rmSync(envDir, { recursive: true, force: true });
    }
  });

  test("removeSynchronization does not write when the uiName has no entry", () => {
    const envDir = setupWorkspaceFile([
      {
        productName: "test",
        baseUrl: "base",
        microfrontends: [{ appId: "other-ui", basePath: "/" }],
      },
    ]);
    try {
      const workspaceFilePath = path.join(
        envDir,
        "onecx-data",
        "workspace",
        "workspace.json",
      );
      const contentBefore = fs.readFileSync(workspaceFilePath, "utf8");
      // Mark the file so a write is detectable even though the rewritten
      // content would be byte-identical (trailing marker is not valid JSON
      // for parsing, so append it as a separate sentinel via mtime)
      const mtimeBefore = fs.statSync(workspaceFilePath).mtimeMs;

      new SyncWorkspace().removeSynchronization(values, {
        ...params,
        env: envDir,
        remove: true,
      });

      // Nothing matched, so the file must stay untouched
      expect(fs.statSync(workspaceFilePath).mtimeMs).toBe(mtimeBefore);
      expect(fs.readFileSync(workspaceFilePath, "utf8")).toBe(contentBefore);

      const workspace = JSON.parse(contentBefore) as {
        workspaces: { ADMIN: { products: unknown[] } };
      };
      const products = workspace.workspaces.ADMIN.products as {
        productName: string;
        microfrontends: { appId: string; basePath: string }[];
      }[];
      expect(products[0].microfrontends).toEqual([
        { appId: "other-ui", basePath: "/" },
      ]);
    } finally {
      fs.rmSync(envDir, { recursive: true, force: true });
    }
  });

  test("removeSynchronization removes the legacy entry created from the spec remoteName", () => {
    const envDir = setupWorkspaceFile([
      {
        productName: "test",
        baseUrl: "base",
        microfrontends: [{ appId: "onecx-shell", basePath: "/" }],
      },
    ]);
    try {
      const infoSpy = jest
        .spyOn(logger, "info")
        .mockImplementation(() => undefined);
      new SyncWorkspace().removeSynchronization(values, {
        ...params,
        env: envDir,
        remove: true,
      });

      const workspace = readWorkspaceFile(envDir) as {
        workspaces: { ADMIN: { products: unknown[] } };
      };

      // The legacy entry (appId = remoteName) was the last one, so the
      // whole product is dropped
      expect(workspace.workspaces.ADMIN.products).toEqual([]);
      // The removal of the legacy entry is reported explicitly
      expect(infoSpy).toHaveBeenCalledWith(
        expect.stringContaining("Removed legacy workspace entry with appId onecx-shell")
      );
      infoSpy.mockRestore();
    } finally {
      fs.rmSync(envDir, { recursive: true, force: true });
    }
  });

  test("removeSynchronization does not remove the legacy entry in dry mode", () => {
    const envDir = setupWorkspaceFile([
      {
        productName: "test",
        baseUrl: "base",
        microfrontends: [{ appId: "onecx-shell", basePath: "/" }],
      },
    ]);
    try {
      const infoSpy = jest
        .spyOn(logger, "info")
        .mockImplementation(() => undefined);

      new SyncWorkspace().removeSynchronization(values, {
        ...params,
        env: envDir,
        remove: true,
        dry: true,
      });

      // The prospective removal is announced, but not reported as done
      expect(infoSpy).toHaveBeenCalledWith(
        expect.stringContaining(
          "Would remove legacy workspace entry with appId onecx-shell"
        )
      );
      expect(infoSpy).not.toHaveBeenCalledWith(
        expect.stringContaining("Removed legacy workspace entry")
      );

      // The file is untouched: the product and its legacy entry remain
      const workspace = readWorkspaceFile(envDir) as {
        workspaces: { ADMIN: { products: unknown[] } };
      };
      const products = workspace.workspaces.ADMIN.products as {
        productName: string;
        microfrontends: { appId: string; basePath: string }[];
      }[];
      expect(products).toHaveLength(1);
      expect(products[0].microfrontends).toEqual([
        { appId: "onecx-shell", basePath: "/" },
      ]);
      infoSpy.mockRestore();
    } finally {
      fs.rmSync(envDir, { recursive: true, force: true });
    }
  });

  test("removeSynchronization removes the uiName entry and the legacy remoteName entry of the same product", () => {
    const envDir = setupWorkspaceFile([
      {
        productName: "test",
        baseUrl: "base",
        microfrontends: [
          { appId: "onecx-mock", basePath: "/" },
          { appId: "onecx-shell", basePath: "/" },
          { appId: "other-ui", basePath: "/" },
        ],
      },
    ]);
    try {
      new SyncWorkspace().removeSynchronization(values, {
        ...params,
        env: envDir,
        remove: true,
      });

      const workspace = readWorkspaceFile(envDir) as {
        workspaces: { ADMIN: { products: unknown[] } };
      };
      const products = workspace.workspaces.ADMIN.products as {
        productName: string;
        microfrontends: { appId: string; basePath: string }[];
      }[];

      // Both the current and the legacy entry of this UI are removed, the
      // entry of another UI stays
      expect(products).toHaveLength(1);
      expect(products[0].microfrontends).toEqual([
        { appId: "other-ui", basePath: "/" },
      ]);
    } finally {
      fs.rmSync(envDir, { recursive: true, force: true });
    }
  });

  test("removeSynchronization tolerates specs without a remoteName", () => {
    const envDir = setupWorkspaceFile([
      {
        productName: "test",
        baseUrl: "base",
        microfrontends: [{ appId: "onecx-mock", basePath: "/" }],
      },
    ]);
    try {
      const specsWithoutRemoteName: OneCXValuesSpecification = {
        ...values,
        operator: {
          ...values.operator!,
          microfrontend: {
            specs: {
              "shell-toast": {
                // remoteName intentionally omitted
                name: "shell-toast",
                description: "Display shell toast notifications",
                exposedModule: "./OneCXShellToastComponent",
                note: "Imported MFE",
                technology: "WEBCOMPONENTMODULE",
                tagName: "ocx-shell-toast-component",
                type: "COMPONENT",
              } as unknown as MicrofrontendSpecification,
            },
          },
        },
      };

      expect(() =>
        new SyncWorkspace().removeSynchronization(specsWithoutRemoteName, {
          ...params,
          env: envDir,
          remove: true,
        }),
      ).not.toThrow();

      const workspace = readWorkspaceFile(envDir) as {
        workspaces: { ADMIN: { products: unknown[] } };
      };
      expect(workspace.workspaces.ADMIN.products).toEqual([]);
    } finally {
      fs.rmSync(envDir, { recursive: true, force: true });
    }
  });

  test("removeSynchronization tolerates a microfrontend section without specs", () => {
    const envDir = setupWorkspaceFile([
      {
        productName: "test",
        baseUrl: "base",
        microfrontends: [{ appId: "onecx-mock", basePath: "/" }],
      },
    ]);
    try {
      const noSpecsValues: OneCXValuesSpecification = {
        ...values,
        operator: {
          ...values.operator!,
          microfrontend: {
            specs: undefined as unknown as NonNullable<
              OneCXValuesSpecification["operator"]
            >["microfrontend"]["specs"],
          },
        },
      };
      // Without specs there are no legacy remote names to match; the
      // current entry (appId = uiName) is still removed
      expect(() =>
        new SyncWorkspace().removeSynchronization(noSpecsValues, {
          ...params,
          env: envDir,
          remove: true,
        }),
      ).not.toThrow();

      // The file is written even without specs; mtime granularity may
      // hide an immediate rewrite, so only the resulting content is
      // asserted here (the existing no-write test covers mtime for the
      // case where the early return must skip the write)
      const workspace = readWorkspaceFile(envDir) as {
        workspaces: { ADMIN: { products: unknown[] } };
      };
      expect(workspace.workspaces.ADMIN.products).toEqual([]);
    } finally {
      fs.rmSync(envDir, { recursive: true, force: true });
    }
  });

  test("removeSynchronization ignores a remoteName equal to the uiName", () => {
    const envDir = setupWorkspaceFile([
      {
        productName: "test",
        baseUrl: "base",
        microfrontends: [{ appId: "onecx-mock", basePath: "/" }],
      },
    ]);
    try {
      const valuesWithMatchingRemoteName: OneCXValuesSpecification = {
        ...values,
        operator: {
          ...values.operator!,
          microfrontend: {
            specs: {
              "shell-toast": {
                remoteName: "onecx-mock",
                name: "shell-toast",
                description: "Display shell toast notifications",
                exposedModule: "./OneCXShellToastComponent",
                note: "Imported MFE",
                technology: "WEBCOMPONENTMODULE",
                tagName: "ocx-shell-toast-component",
                type: "COMPONENT",
              },
            },
          },
        },
      };

      const infoSpy = jest
        .spyOn(logger, "info")
        .mockImplementation(() => undefined);
      new SyncWorkspace().removeSynchronization(valuesWithMatchingRemoteName, {
        ...params,
        env: envDir,
        remove: true,
      });

      const workspace = readWorkspaceFile(envDir) as {
        workspaces: { ADMIN: { products: unknown[] } };
      };

      // The entry is removed via the uiName match; the remoteName equal to
      // the uiName is not treated as a legacy entry
      expect(workspace.workspaces.ADMIN.products).toEqual([]);
      expect(infoSpy).not.toHaveBeenCalledWith(
        expect.stringContaining("Removed legacy workspace entry")
      );
      infoSpy.mockRestore();
    } finally {
      fs.rmSync(envDir, { recursive: true, force: true });
    }
  });

  test("synchronize adds the entry to a product without a microfrontends array", () => {
    const envDir = setupWorkspaceFile([
      {
        productName: "test",
        baseUrl: "base",
      },
    ]);
    try {
      expect(() =>
        new SyncWorkspace().synchronize(values, {
          ...params,
          env: envDir,
        }),
      ).not.toThrow();

      const workspace = readWorkspaceFile(envDir) as {
        workspaces: { ADMIN: { products: unknown[] } };
      };
      const products = workspace.workspaces.ADMIN.products as {
        productName: string;
        baseUrl: string;
        microfrontends: { appId: string; basePath: string }[];
      }[];

      expect(products).toHaveLength(1);
      expect(products[0].microfrontends).toEqual([
        { appId: "onecx-mock", basePath: "/" },
      ]);
      expect(products[0].baseUrl).toBe("base");
    } finally {
      fs.rmSync(envDir, { recursive: true, force: true });
    }
  });

  test("removeSynchronization handles a product without a microfrontends array", () => {
    const envDir = setupWorkspaceFile([
      {
        productName: "test",
        baseUrl: "base",
      },
    ]);
    try {
      new SyncWorkspace().removeSynchronization(values, {
        ...params,
        env: envDir,
        remove: true,
      });

      // The product has no microfrontend entries, so nothing is removed and
      // the product stays untouched
      const workspace = readWorkspaceFile(envDir) as {
        workspaces: { ADMIN: { products: unknown[] } };
      };
      expect(workspace.workspaces.ADMIN.products).toEqual([
        { productName: "test", baseUrl: "base" },
      ]);
    } finally {
      fs.rmSync(envDir, { recursive: true, force: true });
    }
  });
});
