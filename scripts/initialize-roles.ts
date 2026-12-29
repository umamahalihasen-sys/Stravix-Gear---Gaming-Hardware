import { loadEnvConfig } from "@next/env";
import { confirmOperation, getDatabaseTarget } from "./operator-prompts";

loadEnvConfig(process.cwd());

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is required.");

  const [{ db, pool }, { initializeRoles }, { sql }] = await Promise.all([
    import("../src/db"),
    import("../src/db/initialize-roles"),
    import("drizzle-orm"),
  ]);

  try {
    const result = await db.execute(
      sql`select current_database() as database, current_schema() as schema`,
    );
    const identity = result.rows[0] as
      | { database: string; schema: string }
      | undefined;
    if (!identity) throw new Error("Could not verify the connected database.");

    await confirmOperation(
      "INITIALIZE ROLES",
      getDatabaseTarget(connectionString, identity.database, identity.schema),
    );
    const names = await initializeRoles();
    console.log(`Verified ${names.length} system roles: ${names.join(", ")}`);
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Role initialization failed.");
  process.exitCode = 1;
});
