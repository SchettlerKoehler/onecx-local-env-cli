import fs from "fs";
import os from "os";
import path from "path";
import { OneCXValuesSpecification } from "../types";
import {
  SyncMicrofrontends,
  SyncMicrofrontendsparams,
} from "./sync-microfrontends";

type MicrofrontendOperator = NonNullable<
  OneCXValuesSpecification["operator"]
>["microfrontend"];

describe("SyncMicrofrontends", () => {
  const defaultParams: SyncMicrofrontendsparams = {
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
  };

  beforeEach(() => {
    jest.clearAllMocks();
    jest.restoreAllMocks();
  });

  function createValues(
    microfrontend: MicrofrontendOperator,
  ): OneCXValuesSpecification {
    return {
      image: {
        repository: "onecx-mock",
      },
      routing: {
        path: "/newShell/",
      },
      operator: {
        microfrontend,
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
  }

  describe("operator values", () => {
    test("uses entrySuffix from microfrontend spec before operator default", () => {
      const writeFileSyncMock = jest
        .spyOn(fs, "writeFileSync")
        .mockReturnValue();

      new SyncMicrofrontends().synchronize(
        createValues({
          entrySuffix: "mf-manifest.json",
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
              entrySuffix: "custom-manifest.json",
            },
          },
        }),
        defaultParams,
      );

      expect(writeFileSyncMock).toHaveBeenCalledWith(
        expect.stringContaining("test_onecx-mock_shell-toast.json"),
        expect.any(String),
      );
      expect(JSON.parse(String(writeFileSyncMock.mock.calls[0]?.[1]))).toEqual(
        expect.objectContaining({
          appName: "onecx-mock",
          remoteName: "onecx-shell",
          remoteEntry: "/newShell/custom-manifest.json",
        }),
      );
    });

    test("uses shareScope from microfrontend spec before operator default", () => {
      const writeFileSyncMock = jest
        .spyOn(fs, "writeFileSync")
        .mockReturnValue();

      new SyncMicrofrontends().synchronize(
        createValues({
          spec: {
            shareScope: "angular_21",
          },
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
              shareScope: "angular_22",
            },
          },
        }),
        defaultParams,
      );

      expect(writeFileSyncMock).toHaveBeenNthCalledWith(
        1,
        expect.stringContaining("test_onecx-mock_shell-toast.json"),
        expect.any(String),
      );
      expect(JSON.parse(String(writeFileSyncMock.mock.calls[0]?.[1]))).toEqual(
        expect.objectContaining({
          appName: "onecx-mock",
          remoteName: "onecx-shell",
          shareScope: "angular_21",
        }),
      );

      expect(writeFileSyncMock).toHaveBeenNthCalledWith(
        2,
        expect.stringContaining("test_onecx-mock_shell-toast-custom.json"),
        expect.any(String),
      );
      expect(JSON.parse(String(writeFileSyncMock.mock.calls[1]?.[1]))).toEqual(
        expect.objectContaining({
          appName: "onecx-mock",
          remoteName: "onecx-shell",
          shareScope: "angular_22",
        }),
      );
    });
  });

  describe("sync and remove", () => {
    test("removeSynchronization removes the files synchronize wrote", () => {
      const envDir = fs.mkdtempSync(path.join(os.tmpdir(), "sync-mfe-"));
      fs.mkdirSync(
        path.join(envDir, "onecx-data", "product-store", "microfrontends"),
        { recursive: true },
      );

      const params: SyncMicrofrontendsparams = {
        ...defaultParams,
        env: envDir,
      };

      try {
        const values = createValues({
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
        });

        const microfrontends = new SyncMicrofrontends();
        microfrontends.synchronize(values, params);

        const files = fs
          .readdirSync(
            path.join(envDir, "onecx-data", "product-store", "microfrontends"),
          )
          .sort();
        expect(files).toEqual([
          "test_onecx-mock_shell-toast-custom.json",
          "test_onecx-mock_shell-toast.json",
        ]);

        microfrontends.removeSynchronization(values, params);

        expect(
          fs.readdirSync(
            path.join(envDir, "onecx-data", "product-store", "microfrontends"),
          ),
        ).toEqual([]);
      } finally {
        fs.rmSync(envDir, { recursive: true, force: true });
      }
    });

    test("removeSynchronization removes legacy file names with remoteName", () => {
      const envDir = fs.mkdtempSync(path.join(os.tmpdir(), "sync-mfe-"));
      const microfrontendsDir = path.join(
        envDir,
        "onecx-data",
        "product-store",
        "microfrontends",
      );
      fs.mkdirSync(microfrontendsDir, { recursive: true });

      // File written by a version before the uiName standardization,
      // which used spec.remoteName ("onecx-shell") instead of uiName
      const legacyFilePath = path.join(
        microfrontendsDir,
        "test_onecx-shell_shell-toast.json",
      );
      fs.writeFileSync(
        legacyFilePath,
        JSON.stringify({
          appName: "onecx-mock",
          remoteName: "onecx-shell",
          exposedModule: "./OneCXShellToastComponent",
          tagName: "ocx-shell-toast-component",
        }),
      );

      const params: SyncMicrofrontendsparams = {
        ...defaultParams,
        env: envDir,
      };

      try {
        const values = createValues({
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
          },
        });

        new SyncMicrofrontends().removeSynchronization(values, params);

        expect(fs.readdirSync(microfrontendsDir)).toEqual([]);
      } finally {
        fs.rmSync(envDir, { recursive: true, force: true });
      }
    });

    test("removeSynchronization keeps legacy file names belonging to another UI", () => {
      const envDir = fs.mkdtempSync(path.join(os.tmpdir(), "sync-mfe-"));
      const microfrontendsDir = path.join(
        envDir,
        "onecx-data",
        "product-store",
        "microfrontends",
      );
      fs.mkdirSync(microfrontendsDir, { recursive: true });

      // File name matching the legacy name, but written by a different UI
      // whose uiName equals this spec's remoteName ("onecx-shell") for the
      // same product and spec key. Its content differs from the spec being
      // removed, so it must be kept.
      const otherUiFilePath = path.join(
        microfrontendsDir,
        "test_onecx-shell_shell-toast.json",
      );
      fs.writeFileSync(
        otherUiFilePath,
        JSON.stringify({
          appName: "onecx-shell",
          remoteName: "onecx-shell",
          exposedModule: "./SomeOtherComponent",
          tagName: "ocx-other-component",
        }),
      );

      const params: SyncMicrofrontendsparams = {
        ...defaultParams,
        env: envDir,
      };

      try {
        const values = createValues({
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
          },
        });

        new SyncMicrofrontends().removeSynchronization(values, params);

        expect(fs.readdirSync(microfrontendsDir)).toEqual([
          "test_onecx-shell_shell-toast.json",
        ]);
      } finally {
        fs.rmSync(envDir, { recursive: true, force: true });
      }
    });
  });
});
