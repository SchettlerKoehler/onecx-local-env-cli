import fs from "fs";
import os from "os";
import path from "path";
import { SyncProducts } from "./sync-products";

describe("SyncProducts", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.restoreAllMocks();
  });

  test("checkProductInUse returns false without throwing when assignments file is absent", () => {
    const envDir = fs.mkdtempSync(path.join(os.tmpdir(), "sync-products-"));
    fs.mkdirSync(path.join(envDir, "onecx-data", "permission-assignment"), {
      recursive: true,
    });

    try {
      const products = new SyncProducts();
      expect(() =>
        products.checkProductInUse("test-product", envDir),
      ).not.toThrow();
      expect(products.checkProductInUse("test-product", envDir)).toBe(false);
    } finally {
      fs.rmSync(envDir, { recursive: true, force: true });
    }
  });

  test("checkProductInUse returns true when per-product assignments file contains the product", () => {
    const envDir = fs.mkdtempSync(path.join(os.tmpdir(), "sync-products-"));
    const assignmentsDir = path.join(
      envDir,
      "onecx-data",
      "permission-assignment",
    );
    fs.mkdirSync(assignmentsDir, { recursive: true });
    fs.writeFileSync(
      path.join(assignmentsDir, "test-product.json"),
      JSON.stringify({
        id: "onecx-local-env-import-assignments-test-product",
        assignments: {
          "test-product": {
            "onecx-mock": {
              "onecx-admin": {
                "user-management": ["read"],
              },
            },
          },
        },
      }),
    );

    try {
      expect(new SyncProducts().checkProductInUse("test-product", envDir)).toBe(
        true,
      );
    } finally {
      fs.rmSync(envDir, { recursive: true, force: true });
    }
  });
});