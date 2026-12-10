import { useEffect, useState } from "react";

import { setAuthToken as setASAuthToken } from "@/api/account-server";
import { setAuthToken as setDMAuthToken } from "@/api/data-manager";

import { captureException } from "@sentry/nextjs";

import {
  AccessTokenUnavailableError,
  createAccessTokenRenewal,
  isTransientTokenFailure,
} from "../api/runtime/accessTokenRenewal";
import { authClient } from "../lib/auth-client";
import { releaseTokenGate } from "../utils/api/tokenGate";

const lapseListeners = new Set<() => void>();

const accessToken = createAccessTokenRenewal({
  issue: async () => {
    const { data, error } = await authClient.getAccessToken({
      useAccountCookie: true,
      // Lets a server that missed Keycloak's discovery at startup retry it; see `getKeycloakTokens`.
      fetchOptions: { query: { provider: "keycloak" } },
    });
    const token = data?.accessToken;
    if (!token) {
      // The client resolves HTTP failures rather than rejecting them, so the server's answer
      // arrives here beside an absent token rather than in the catch.
      throw new AccessTokenUnavailableError(error ?? undefined);
    }
    return {
      token,
      expiresAt: data.accessTokenExpiresAt
        ? new Date(data.accessTokenExpiresAt).getTime()
        : undefined,
    };
  },
  install: (token) => {
    setDMAuthToken(token);
    setASAuthToken(token);
  },
  lapse: (error) => {
    captureException(error);
    console.error("Could not obtain an access token for this session", error);
    // A page that was already working can lose its token here, so every mounted boundary has to
    // hear it and take the same re-authentication path a failure at setup takes.
    lapseListeners.forEach((notify) => notify());
  },
  transient: isTransientTokenFailure,
});

/** How long setup waits before asking again after a transient failure, doubling up to the last. */
const SETUP_RETRY_DELAYS_MS = [1000, 2000, 4000, 8000, 16_000, 30_000];

/** The session the held token was issued for. */
let tokenSessionId: string | undefined;

/** A new access token for a caller who already holds one, shared by everyone asking at once. */
export const renewAccessToken = accessToken.renewHeld;
/** Renews the access token when it is about to expire, so a long-open page keeps working. */
export const renewAccessTokenIfDue = accessToken.renewIfDue;

export const useSetupApiClients = () => {
  const { data: session, isPending } = authClient.useSession();
  const [status, setStatus] = useState<"error" | "pending" | "ready">("pending");

  useEffect(() => {
    const onLapse = () => setStatus("error");
    lapseListeners.add(onLapse);
    return () => {
      lapseListeners.delete(onLapse);
    };
  }, []);

  // The session is fetched again whenever the window regains focus, as a new object each time. Only
  // a different session needs a different token; asking again on every focus would put each one at
  // the mercy of whatever the network is doing at that moment.
  const sessionId = session?.session.id;

  useEffect(() => {
    let isCurrent = true;
    let retry: ReturnType<typeof setTimeout> | undefined;
    setStatus("pending");

    if (isPending) {
      return () => {
        isCurrent = false;
      };
    }

    const completeSetup = (result: "error" | "ready") => {
      releaseTokenGate();
      if (isCurrent) {
        setStatus(result);
      }
    };

    if (sessionId !== tokenSessionId) {
      accessToken.forget();
      tokenSessionId = sessionId;
    }

    if (!sessionId) {
      completeSetup("ready");
      return () => {
        isCurrent = false;
      };
    }

    const attempt = (failures: number) => {
      accessToken.obtain().then(
        () => {
          if (isCurrent) {
            completeSetup("ready");
          }
        },
        (error: unknown) => {
          if (!isCurrent) {
            return;
          }
          if (!isTransientTokenFailure(error)) {
            completeSetup("error");
            return;
          }
          // Nothing says the session is over, so the page waits for an answer rather than signing
          // the caller out because their network was not ready.
          const delay = SETUP_RETRY_DELAYS_MS[Math.min(failures, SETUP_RETRY_DELAYS_MS.length - 1)];
          retry = setTimeout(() => attempt(failures + 1), delay);
        },
      );
    };
    attempt(0);

    return () => {
      isCurrent = false;
      clearTimeout(retry);
    };
  }, [sessionId, isPending]);

  return status;
};
