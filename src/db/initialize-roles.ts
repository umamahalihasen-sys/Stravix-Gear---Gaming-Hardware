import { sql } from "drizzle-orm";
import { db } from "./index";
import { roles } from "./schema";
import { ROLE_DEFINITIONS } from "./role-definitions";
import { ROLE_NAMES } from "@/lib/utils";

export async function initializeRoles() {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(777002)`);
    await tx
      .insert(roles)
      .values(ROLE_DEFINITIONS)
      .onConflictDoNothing({ target: roles.name });

    const storedRoles = await tx.select({ name: roles.name }).from(roles);
    const storedNames = new Set(storedRoles.map((role) => role.name));
    const missing = ROLE_NAMES.filter((name) => !storedNames.has(name));
    if (missing.length > 0) {
      throw new Error(`Role initialization did not create: ${missing.join(", ")}`);
    }

    return [...ROLE_NAMES];
  });
}
