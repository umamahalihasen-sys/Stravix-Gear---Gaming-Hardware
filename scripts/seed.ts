import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

if (process.env.NODE_ENV === "production") {
  throw new Error("The full demo seed is disabled in production.");
}

import("../src/db/seed")
  .then(({ seedIfEmpty }) => seedIfEmpty())
  .then(() => process.exitCode = 0)
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : "Demo seed failed.");
    process.exitCode = 1;
  });
