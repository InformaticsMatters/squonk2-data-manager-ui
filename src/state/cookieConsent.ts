/* eslint-disable import-x/no-duplicates -- resolver misreads jotai's types@>=5.5 condition: https://github.com/import-js/eslint-import-resolver-typescript/issues/487 */
import { useAtom } from "jotai";
import { atomWithStorage } from "jotai/utils";

import { type BaseValue, COOKIE_CONSENT_STORAGE_KEY } from "../utils/next/localStorage";

// State saved to localStorage so we need to know if its old data if we update logic here
const VERSION = 1;

export interface Consent extends BaseValue {
  consent: boolean;
}

const initialConsent: Consent = { version: VERSION, consent: false };

const cookieConsent = atomWithStorage(COOKIE_CONSENT_STORAGE_KEY, initialConsent);

/**
 * Hook to access and update the persisted cookie consent value
 */
export const useCookieConsent = () => {
  const [{ consent }, setConsent] = useAtom(cookieConsent);
  return [
    consent,
    (consent: Consent["consent"]) => setConsent({ version: VERSION, consent }),
  ] as const;
};
