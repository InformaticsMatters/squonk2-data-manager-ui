import { expect, test } from "@playwright/test";
import { createServer } from "node:http";
import { type AddressInfo } from "node:net";

// A Keycloak whose discovery document fails until it is brought up.
const startKeycloak = async () => {
  let up = false;
  let issuer = "";
  const server = createServer((_req, res) => {
    if (!up) {
      res.writeHead(503).end();
      return;
    }
    res.setHeader("content-type", "application/json");
    res.end(
      JSON.stringify({
        issuer,
        authorization_endpoint: `${issuer}/auth`,
        token_endpoint: `${issuer}/token`,
        userinfo_endpoint: `${issuer}/userinfo`,
        jwks_uri: `${issuer}/certs`,
      }),
    );
  });
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });
  issuer = `http://127.0.0.1:${String((server.address() as AddressInfo).port)}/realms/r`;
  return {
    issuer,
    bringUp: () => {
      up = true;
    },
    close: () => server.close(),
  };
};

test("a server that started while Keycloak was unreachable recovers it on the next token request", async () => {
  const keycloak = await startKeycloak();
  const environment = {
    KEYCLOAK_ISSUER_URL: keycloak.issuer,
    KEYCLOAK_CLIENT_ID: "client",
    KEYCLOAK_CLIENT_SECRET: "secret",
    BETTER_AUTH_SECRET: "a-test-secret-that-is-long-enough-for-better-auth",
    BETTER_AUTH_BASE_URL: "http://localhost:3000",
  };
  const previous = Object.fromEntries(Object.keys(environment).map((k) => [k, process.env[k]]));
  try {
    Object.assign(process.env, environment);
    // `auth` is configured when its module is first imported, so it starts with Keycloak down.
    const { auth, getKeycloakTokens } = await import("../../src/lib/auth");
    const providers = async () => (await auth.$context).socialProviders.map(({ id }) => id);

    expect(await providers()).not.toContain("keycloak");

    keycloak.bringUp();
    // Nobody is signed in, so the request itself is refused; recovering Keycloak is the point.
    await expect(getKeycloakTokens(new Headers())).rejects.toThrow();

    expect(await providers()).toContain("keycloak");
  } finally {
    for (const [name, value] of Object.entries(previous)) {
      if (value === undefined) {
        delete process.env[name];
      } else {
        process.env[name] = value;
      }
    }
    keycloak.close();
  }
});
