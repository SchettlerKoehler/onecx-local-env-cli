import { SyncMicroservices } from "../shared/sync-microservices";
import { SyncPermissions } from "../shared/sync-permissions";
import { SyncProducts } from "../shared/sync-products";
import { SyncMicrofrontends } from "./sync-microfrontends";
import { SyncSlots } from "./sync-slots";
import { SyncWorkspace } from "./sync-workspace";
import { RemoveSyncUICommand } from "./remove-sync-ui";
import { SyncUIData } from "./sync-ui";
import { OneCXValuesSpecification } from "../types";

describe("Remove Sync UI Command", () => {
  let cmd: RemoveSyncUICommand;

  const defaultData: SyncUIData = {
    productName: "test",
    pathToValues: "path",
    basePath: "base",
    env: "dev",
    role: "role",
    icon: "icon",
    dry: false,
    remove: true,
    verbose: false,
    onecxSectionPath: "app",
    name: "onecx-custom",
  };

  beforeEach(() => {
    cmd = new RemoveSyncUICommand();
    jest.clearAllMocks();
    jest.restoreAllMocks();

    // Stub the other steps so only the microfrontend call is asserted
    jest.spyOn(SyncPermissions.prototype, "removeSynchronization").mockReturnValue();
    jest.spyOn(SyncMicroservices.prototype, "removeSynchronization").mockReturnValue();
    jest.spyOn(SyncProducts.prototype, "removeSynchronization").mockReturnValue();
    jest.spyOn(SyncSlots.prototype, "removeSynchronization").mockReturnValue();
    jest.spyOn(SyncWorkspace.prototype, "removeSynchronization").mockReturnValue();
  });

  test("remove uses the custom name even when a repository is set", () => {
    const mockRemoveMicrofrontends = jest
      .spyOn(SyncMicrofrontends.prototype, "removeSynchronization")
      .mockReturnValue();

    const values: OneCXValuesSpecification = {
      image: {
        repository: "onecx-mock",
      },
    } as OneCXValuesSpecification;

    cmd.performSync({ ...defaultData }, values);

    // The custom name must win, matching the precedence of the sync command,
    // otherwise removeSynchronization looks for files that synchronize wrote
    // under a different name.
    expect(mockRemoveMicrofrontends).toHaveBeenCalledWith(values, {
      ...defaultData,
      uiName: "onecx-custom",
    });
  });

  test("remove derives the name from the repository when no custom name is given", () => {
    const mockRemoveMicrofrontends = jest
      .spyOn(SyncMicrofrontends.prototype, "removeSynchronization")
      .mockReturnValue();

    const values: OneCXValuesSpecification = {
      image: {
        repository: "org/onecx-mock",
      },
    } as OneCXValuesSpecification;

    cmd.performSync({ ...defaultData, name: undefined }, values);

    expect(mockRemoveMicrofrontends).toHaveBeenCalledWith(values, {
      ...defaultData,
      name: undefined,
      uiName: "onecx-mock",
    });
  });

  test("remove also removes the UI entry from the workspace", () => {
    const mockRemoveWorkspace = jest
      .spyOn(SyncWorkspace.prototype, "removeSynchronization")
      .mockReturnValue();

    const values: OneCXValuesSpecification = {
      image: {
        repository: "onecx-mock",
      },
    } as OneCXValuesSpecification;

    cmd.performSync({ ...defaultData }, values);

    // The workspace step must remove this UI's microfrontend entry as well
    // (including stale appIds created from the old remote name), otherwise
    // the remove command leaves stale entries that have to be deleted by
    // hand. The product is only dropped when it was the last entry.
    expect(mockRemoveWorkspace).toHaveBeenCalledWith(values, {
      ...defaultData,
      uiName: "onecx-custom",
    });
  });
});