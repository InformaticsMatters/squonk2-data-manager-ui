import path from "node:path";
import { defineConfig } from "orval";

const input = process.env.OPENAPI_INPUT;
const outputRoot = process.env.OPENAPI_OUTPUT;
const runtimeRoot = process.env.OPENAPI_RUNTIME;

if (!input || !outputRoot || !runtimeRoot) {
  throw new Error("OPENAPI_INPUT, OPENAPI_OUTPUT, and OPENAPI_RUNTIME must be set");
}

const generatedRoot = path.resolve(outputRoot, "generated");

// Every operation in both specs carries `x-semantic-name`; failing here beats generating `undefined`.
const semanticName = (operation: Record<string, unknown>) => {
  const name = operation["x-semantic-name"];
  if (typeof name !== "string") {
    throw new TypeError(`Operation ${String(operation.operationId)} has no x-semantic-name`);
  }
  return name;
};

export default defineConfig({
  zod: {
    input: { target: input, unsafeDisableValidation: true },
    output: { client: "zod", mode: "tags-split", target: generatedRoot, fileExtension: ".zod.ts" },
  },
  axios: {
    input: { target: input, unsafeDisableValidation: true },
    output: {
      mode: "tags-split",
      target: generatedRoot,
      schemas: path.resolve(generatedRoot, "api-schemas"),
      client: "react-query",
      httpClient: "axios",
      override: {
        operationName: semanticName,
        mutator: { path: path.resolve(runtimeRoot, "axios.ts"), name: "customInstance" },
        aliasCombinedTypes: false,
        query: { useSuspenseQuery: true, useInvalidate: true, shouldSplitQueryKey: true },
      },
    },
  },
});
