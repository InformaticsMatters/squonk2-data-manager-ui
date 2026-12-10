import { expect, test } from "@playwright/test";
import Axios, { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from "axios";

import {
  AccessTokenUnavailableError,
  createAccessTokenRenewal,
  isTransientTokenFailure,
  renewOnTokenRefusal,
} from "../../src/api/runtime/accessTokenRenewal";

const tokenRefusal = {
  detail: "Provided token does not have the required scopes. Provided: []; Required: [dm-user]",
};

// An API that accepts only `fresh` and answers anything else the way the live services answer an
// expired token.
const apiAccepting = (accepted: string, seen: string[]) => (config: InternalAxiosRequestConfig) => {
  const authorization = String(config.headers.Authorization);
  seen.push(authorization);
  const response = (status: number, data: unknown) =>
    ({ config, data, headers: {}, status, statusText: "" }) as AxiosResponse;
  if (authorization === `Bearer ${accepted}`) {
    return Promise.resolve(response(200, "ok"));
  }
  return Promise.reject(
    new AxiosError("refused", "ERR_BAD_REQUEST", config, null, response(403, tokenRefusal)),
  );
};

const renewalOf = (
  issue: () => Promise<{ token: string; expiresAt?: number }>,
  now?: () => number,
  transient?: (error: unknown) => boolean,
) => {
  const installed: string[] = [];
  let lapses = 0;
  const renewal = createAccessTokenRenewal({
    issue,
    install: (token) => installed.push(token),
    lapse: () => {
      lapses += 1;
    },
    now,
    transient,
  });
  return { renewal, installed, lapses: () => lapses };
};

test.describe("access token renewal", () => {
  test("renews a refused token and repeats the request once with the new one", async () => {
    const seen: string[] = [];
    const instance = Axios.create({ adapter: apiAccepting("fresh", seen) });
    instance.defaults.headers.common.Authorization = "Bearer expired";
    renewOnTokenRefusal(instance, () => {
      instance.defaults.headers.common.Authorization = "Bearer fresh";
      return Promise.resolve();
    });

    const { data } = await instance.get("/project");

    expect(data).toBe("ok");
    expect(seen).toEqual(["Bearer expired", "Bearer fresh"]);
  });

  test("gives up after one renewal, so a token the API never accepts cannot loop", async () => {
    const seen: string[] = [];
    const instance = Axios.create({ adapter: apiAccepting("never", seen) });
    instance.defaults.headers.common.Authorization = "Bearer expired";
    let renewals = 0;
    renewOnTokenRefusal(instance, () => {
      renewals += 1;
      return Promise.resolve();
    });

    await expect(instance.get("/project")).rejects.toMatchObject({ response: { status: 403 } });
    expect(renewals).toBe(1);
    expect(seen).toHaveLength(2);
  });

  test("answers with the refusal when no new token can be had", async () => {
    const instance = Axios.create({ adapter: apiAccepting("fresh", []) });
    renewOnTokenRefusal(instance, () => Promise.reject(new Error("signed out")));

    await expect(instance.get("/project")).rejects.toMatchObject({ response: { status: 403 } });
  });

  test("leaves a refusal of the resource itself alone", async () => {
    let renewals = 0;
    const instance = Axios.create({
      adapter: (config) =>
        Promise.reject(
          new AxiosError("refused", "ERR_BAD_REQUEST", config, null, {
            config,
            data: { error: "You are not a member of this project" },
            headers: {},
            status: 403,
            statusText: "",
          }),
        ),
    });
    renewOnTokenRefusal(instance, () => {
      renewals += 1;
      return Promise.resolve();
    });

    await expect(instance.get("/project")).rejects.toMatchObject({ response: { status: 403 } });
    expect(renewals).toBe(0);
  });

  test("asks the auth server once however many requests want a new token", async () => {
    let issued = 0;
    const { renewal, installed } = renewalOf(() => {
      issued += 1;
      return Promise.resolve({ token: `t${issued}` });
    });

    const tokens = await Promise.all([renewal.renew(), renewal.renew(), renewal.renew()]);

    expect(tokens).toEqual(["t1", "t1", "t1"]);
    expect(issued).toBe(1);
    expect(installed).toEqual(["t1"]);
  });

  test("renews ahead of a request only once the token is about to expire", async () => {
    let clock = 0;
    let issued = 0;
    const { renewal } = renewalOf(
      () => {
        issued += 1;
        return Promise.resolve({ token: `t${issued}`, expiresAt: clock + 60_000 });
      },
      () => clock,
    );
    await renewal.renew();

    clock = 50_000;
    await renewal.renewIfDue();
    expect(issued).toBe(1);

    clock = 56_000;
    await renewal.renewIfDue();
    expect(issued).toBe(2);
  });

  test("reports a session that can no longer produce a token, and lets the request meet it", async () => {
    let clock = 0;
    let fail = false;
    const { renewal, lapses } = renewalOf(
      () =>
        fail
          ? Promise.reject(new Error("signed out"))
          : Promise.resolve({ token: "t", expiresAt: clock + 1000 }),
      () => clock,
    );
    await renewal.renew();
    fail = true;
    clock = 2000;

    await expect(renewal.renewIfDue()).resolves.toBeUndefined();
    expect(lapses()).toBe(1);
  });

  test("has nothing to renew for a caller who never held a token", async () => {
    let issued = 0;
    const { renewal } = renewalOf(() => {
      issued += 1;
      return Promise.resolve({ token: "t" });
    });

    await expect(renewal.renewHeld()).rejects.toThrow();
    await renewal.renew();
    renewal.forget();
    await expect(renewal.renewHeld()).rejects.toThrow();
    expect(issued).toBe(1);
  });

  test("an answer arriving after sign-out neither revives nor condemns the session", async () => {
    const answers: { resolve: () => void; reject: () => void }[] = [];
    const { renewal, installed, lapses } = renewalOf(
      () =>
        new Promise((resolve, reject) => {
          answers.push({
            resolve: () => resolve({ token: "stale" }),
            reject: () => reject(new Error("gone")),
          });
        }),
    );

    const first = renewal.renew();
    renewal.forget();
    answers[0]?.resolve();
    await first;
    const second = renewal.renew().catch(() => undefined);
    renewal.forget();
    answers[1]?.reject();
    await second;

    expect(installed).toEqual(["", ""]);
    expect(lapses()).toBe(0);
  });

  test("keeps the token it holds through a failure that says nothing about the session", async () => {
    let clock = 0;
    let reachable = true;
    let issued = 0;
    const { renewal, installed, lapses } = renewalOf(
      () => {
        if (!reachable) {
          return Promise.reject(new TypeError("Failed to fetch"));
        }
        issued += 1;
        return Promise.resolve({ token: `t${issued}`, expiresAt: clock + 1000 });
      },
      () => clock,
      isTransientTokenFailure,
    );
    await renewal.renew();
    reachable = false;
    clock = 2000;

    await renewal.renewIfDue();
    await expect(renewal.renewHeld()).rejects.toThrow("Failed to fetch");
    expect(lapses()).toBe(0);

    reachable = true;
    await expect(renewal.renewHeld()).resolves.toBe("t2");
    expect(installed).toEqual(["t1", "t2"]);
  });

  test("asks for a token on setup only when none is held", async () => {
    let issued = 0;
    const { renewal } = renewalOf(() => {
      issued += 1;
      return Promise.resolve({ token: `t${issued}` });
    });

    await renewal.obtain();
    await renewal.obtain();
    expect(issued).toBe(1);

    renewal.forget();
    await renewal.obtain();
    expect(issued).toBe(2);
  });
});

const refusal = (status?: number) => new AccessTokenUnavailableError({ status });

test.describe("a failure to obtain a token", () => {
  test("is transient when the auth server was never reached or could not answer", () => {
    expect(isTransientTokenFailure(new TypeError("Failed to fetch"))).toBe(true);
    for (const status of [0, 408, 429, 500, 502, 503, 504]) {
      expect(isTransientTokenFailure(refusal(status))).toBe(true);
    }
  });

  test("ends the session when the auth server refuses it", () => {
    // 401: no session. 400: Keycloak rejected the refresh, or the account cannot be read.
    for (const status of [400, 401, 403, 404]) {
      expect(isTransientTokenFailure(refusal(status))).toBe(false);
    }
    expect(isTransientTokenFailure(refusal())).toBe(false);
  });
});
