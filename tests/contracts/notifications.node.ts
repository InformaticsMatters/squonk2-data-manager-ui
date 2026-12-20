import { expect, test } from "@playwright/test";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const root = path.join(process.cwd(), "src");
const typescriptSource = /\.(?:mdx|tsx?)$/u;

/** Every module this repository writes, as a path under `src/`. */
const sources = () =>
  readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && typescriptSource.test(entry.name))
    .map((entry) =>
      path.relative(root, path.join(entry.parentPath, entry.name)).split(path.sep).join("/"),
    )
    .toSorted();

const importing = (module: string) =>
  sources().filter((file) =>
    readFileSync(path.join(root, file), "utf8").includes(`from "${module}"`),
  );

test.describe("notifications", () => {
  test("only the notifications adapter knows which library draws them", () => {
    expect(importing("sonner")).toEqual(["notifications/sonner.tsx"]);
  });

  test("the library notifications replaced is gone", () => {
    expect(importing("notistack")).toEqual([]);
    const manifest = JSON.parse(readFileSync(path.join(process.cwd(), "package.json"), "utf8")) as {
      dependencies: Record<string, string>;
    };
    expect(manifest.dependencies).not.toHaveProperty("notistack");
  });
});
