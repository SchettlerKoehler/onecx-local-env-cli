import { getSyncFileName } from "./naming";

describe("getSyncFileName", () => {
  test("returns productName_appName.json without a key", () => {
    expect(getSyncFileName("test", "onecx-mock")).toBe(
      "test_onecx-mock.json"
    );
  });

  test("returns productName_appName_key.json with a key", () => {
    expect(getSyncFileName("test", "onecx-mock", "shell-toast")).toBe(
      "test_onecx-mock_shell-toast.json"
    );
  });

  test("throws for a product name with a path separator", () => {
    expect(() => getSyncFileName("../etc", "app")).toThrow(
      /Invalid product name/
    );
  });

  test("throws for an app name with traversal segments", () => {
    expect(() => getSyncFileName("test", "../../evil")).toThrow(
      /Invalid app name/
    );
  });

  test("throws for an empty product name", () => {
    expect(() => getSyncFileName("", "app")).toThrow(/Invalid product name/);
  });

  test("throws for an empty app name", () => {
    expect(() => getSyncFileName("test", "")).toThrow(/Invalid app name/);
  });

  test("throws for a spec key with a path separator", () => {
    expect(() => getSyncFileName("test", "app", "a/b")).toThrow(
      /Invalid spec key/
    );
  });

  test("accepts dots, dashes and underscores", () => {
    expect(getSyncFileName("test-product", "onecx.mock_ui", "shell_toast.v2")).toBe(
      "test-product_onecx.mock_ui_shell_toast.v2.json"
    );
  });
});
