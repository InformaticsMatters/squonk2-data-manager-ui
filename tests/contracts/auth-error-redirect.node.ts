import { expect, test } from "@playwright/test";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const environment = {
  NEXT_PUBLIC_BASE_PATH: "/data-manager-ui",
  BETTER_AUTH_BASE_URL: "https://squonk.example",
  BETTER_AUTH_SECRET: "a-test-secret-that-is-long-enough-for-better-auth",
  // Nothing listens here: these failures are decided before Keycloak is ever asked anything.
  KEYCLOAK_ISSUER_URL: "http://127.0.0.1:9/realms/r",
  KEYCLOAK_CLIENT_ID: "client",
  KEYCLOAK_CLIENT_SECRET: "secret",
};

// `auth` reads its addresses when its module is first evaluated, and another contract evaluates it
// in this worker under an environment of its own, so the redirects are asked of a process that
// evaluates it under this one.
const locationsOf = async (...paths: string[]) => {
  const { stdout } = await promisify(execFile)(
    process.execPath,
    [
      "--import",
      "tsx",
      "-e",
      `const { auth } = require("./src/lib/auth");
      Promise.all(process.argv.slice(1).map((path) =>
        auth.handler(new Request("https://squonk.example" + path)).then((response) =>
          response.headers.get("location"))))
        .then((locations) => console.log(JSON.stringify(locations)));`,
      ...paths,
    ],
    { env: { ...process.env, ...environment } },
  );
  return JSON.parse(stdout.trim().split("\n").at(-1) ?? "null") as unknown;
};

test("a failed sign-in lands inside the application rather than at the host root", async () => {
  expect(
    await locationsOf(
      // A login completed after the ten-minute state cookie expired arrives without it.
      "/api/auth/callback/keycloak?state=stale&code=c",
      // Better Auth's own error page.
      "/api/auth/error?error=state_mismatch",
    ),
  ).toEqual([
    "https://squonk.example/data-manager-ui/?error=state_mismatch",
    "https://squonk.example/data-manager-ui/?error=state_mismatch",
  ]);
});
