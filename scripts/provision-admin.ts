import { loadEnvConfig } from "@next/env";
import { eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import {
  confirmOperation,
  getDatabaseTarget,
  promptLine,
  promptSecret,
} from "./operator-prompts";

loadEnvConfig(process.cwd());

const emailSchema = z.string().trim().toLowerCase().email().max(255);
const fullNameSchema = z.string().trim().min(2).max(160);

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is required.");

  const [
    { db, pool },
    { users, roles, userRoles },
    { ROLE_NAMES },
    { hashPassword, passwordSchema },
  ] = await Promise.all([
    import("../src/db"),
    import("../src/db/schema"),
    import("../src/lib/utils"),
    import("../src/lib/password"),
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
      "CREATE FIRST ADMIN",
      getDatabaseTarget(connectionString, identity.database, identity.schema),
    );

    const fullName = fullNameSchema.parse(
      await promptLine("Administrator full name: "),
    );
    const email = emailSchema.parse(await promptLine("Administrator email: "));
    const password = passwordSchema.parse(await promptSecret("New password (hidden): "));
    const confirmation = await promptSecret("Confirm password (hidden): ");
    if (password !== confirmation) {
      throw new Error("Passwords do not match; no changes were made.");
    }

    const passwordHash = await hashPassword(password);
    const created = await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(777003)`);

      const initializedRoles = await tx
        .select({ name: roles.name })
        .from(roles)
        .where(inArray(roles.name, [...ROLE_NAMES]));
      const initializedNames = new Set(initializedRoles.map((role) => role.name));
      const missingRoles = ROLE_NAMES.filter((name) => !initializedNames.has(name));
      if (missingRoles.length > 0) {
        throw new Error(
          `Required roles are missing (${missingRoles.join(", ")}). Run "npm run db:roles" first.`,
        );
      }

      const [existingAdmin] = await tx
        .select({ id: users.id })
        .from(users)
        .innerJoin(userRoles, eq(userRoles.userId, users.id))
        .innerJoin(roles, eq(roles.id, userRoles.roleId))
        .where(eq(roles.name, "administrator"))
        .limit(1);
      if (existingAdmin) {
        throw new Error("An administrator already exists; no account was created.");
      }

      const [existingUser] = await tx
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, email))
        .limit(1);
      if (existingUser) {
        throw new Error("That email already belongs to an account; no account was created.");
      }

      const [adminRole] = await tx
        .select({ id: roles.id })
        .from(roles)
        .where(eq(roles.name, "administrator"))
        .limit(1);
      if (!adminRole) throw new Error("The administrator role is missing.");

      const [user] = await tx
        .insert(users)
        .values({
          fullName,
          email,
          passwordHash,
          emailVerifiedAt: new Date(),
        })
        .returning({ id: users.id });
      await tx.insert(userRoles).values({ userId: user.id, roleId: adminRole.id });
      return user;
    });

    console.log(`Created the first administrator account (${created.id}).`);
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Administrator provisioning failed.");
  process.exitCode = 1;
});
