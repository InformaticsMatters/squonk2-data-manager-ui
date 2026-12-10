import { type AxiosInstance, isAxiosError } from "axios";

import { classifyTransportFailure } from "./classifyTransportFailure";

/**
 * The auth server only refreshes a token with less than five seconds left to live (better-auth's
 * `getAccessToken`), so asking any earlier just hands back the same token.
 */
const RENEWAL_MARGIN_MS = 5000;

/**
 * Why a signed-in caller has no access token, in the terms the auth server used.
 *
 * Recovery is the same whatever the answer — the session cannot authorise anything, so Keycloak is
 * asked again — but the answers are not the same thing at all: a rejected refresh means Keycloak
 * has ended this identity's session, an unreadable account means this deployment could not present
 * one, and an unauthorised call means the session went while it was being used. None of that can
 * be told apart after the fact, so the reason is carried here rather than swallowed.
 */
export class AccessTokenUnavailableError extends Error {
  readonly code?: string;
  readonly status?: number;

  constructor(reason?: { code?: string; message?: string; status?: number }) {
    super(reason?.message ?? "The auth server returned no access token");
    this.name = "AccessTokenUnavailableError";
    this.code = reason?.code;
    this.status = reason?.status;
  }
}

/**
 * Whether a failure to obtain a token says nothing about the session: the request never reached the
 * auth server — a laptop waking before its network, a dropped connection — or the server could not
 * answer it just then, as during a deploy. Only the auth server refusing outright ends a session.
 */
export const isTransientTokenFailure = (error: unknown) => {
  if (!(error instanceof AccessTokenUnavailableError)) {
    return true;
  }
  const { status } = error;
  return (
    status === 0 || status === 408 || status === 429 || (status !== undefined && status >= 500)
  );
};

export interface IssuedAccessToken {
  token: string;
  /** Milliseconds since the epoch, when the auth server said. */
  expiresAt?: number;
}

/**
 * Keeps the API clients' access token alive for a page left open longer than one token lives.
 *
 * `issue` asks the auth server for a token, `install` hands it to the clients, and `lapse` hears
 * that the session can no longer produce one. A `transient` failure is not that: the token already
 * held is kept, since it may well still be good, and the next caller asks again. Every caller that
 * wants a token at the same moment shares a single request. An answer that arrives after `forget` — the session ended while it was in
 * flight — is neither installed nor reported, so it cannot revive or condemn the session after it.
 */
export const createAccessTokenRenewal = ({
  issue,
  install,
  lapse,
  transient = () => false,
  now = Date.now,
}: {
  issue: () => Promise<IssuedAccessToken>;
  install: (token: string) => void;
  lapse: (error: unknown) => void;
  transient?: (error: unknown) => boolean;
  now?: () => number;
}) => {
  let generation = 0;
  let held = false;
  let expiresAt: number | undefined;
  let pending: Promise<string> | undefined;

  const renew = () => {
    const asked = generation;
    const isCurrent = () => asked === generation;
    pending ??= issue()
      .then(
        (issued) => {
          if (isCurrent()) {
            held = true;
            expiresAt = issued.expiresAt;
            install(issued.token);
          }
          return issued.token;
        },
        (error: unknown) => {
          if (isCurrent() && !transient(error)) {
            held = false;
            expiresAt = undefined;
            lapse(error);
          }
          throw error;
        },
      )
      .finally(() => {
        if (isCurrent()) {
          pending = undefined;
        }
      });
    return pending;
  };

  return {
    renew,
    /**
     * A token for a caller setting up: the one held, otherwise a new one. A held token that has
     * expired is renewed ahead of the next request that needs it, so it is not asked for here.
     */
    obtain: () => (held ? Promise.resolve() : renew().then(() => undefined)),
    /** Renews a token already held. A caller who never had one has nothing to renew. */
    renewHeld: () => (held ? renew() : Promise.reject(new Error("No access token is held"))),
    /** The session ended: drop the token and disown any request still in flight for it. */
    forget: () => {
      generation += 1;
      held = false;
      expiresAt = undefined;
      pending = undefined;
      install("");
    },
    /**
     * Renews ahead of a request when the token is about to expire. A failure is left for the request
     * to meet: `lapse` has already heard it.
     */
    renewIfDue: async () => {
      if (expiresAt === undefined || now() < expiresAt - RENEWAL_MARGIN_MS) {
        return;
      }
      await renew().catch(() => undefined);
    },
  };
};

const RENEWED = "tokenRenewed";

/**
 * Answers a refusal of the token presented — never of the resource addressed — by renewing the token
 * once and repeating the request. If no new token can be had, or the new one is refused as well, the
 * original refusal is the answer.
 */
export const renewOnTokenRefusal = (instance: AxiosInstance, renew: () => Promise<unknown>) =>
  instance.interceptors.response.use(undefined, async (error: unknown) => {
    if (
      !isAxiosError(error) ||
      !error.config ||
      RENEWED in error.config ||
      classifyTransportFailure(error).kind !== "token-refused"
    ) {
      throw error;
    }
    try {
      await renew();
    } catch {
      throw error;
    }
    const config = { ...error.config, [RENEWED]: true };
    // Presented explicitly, the refused token would win over the renewed default.
    config.headers.delete("Authorization");
    return instance.request(config);
  });
