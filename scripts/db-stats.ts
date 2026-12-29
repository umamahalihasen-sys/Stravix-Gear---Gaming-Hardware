import "dotenv/config";
import { db } from "../src/db";
import { sql } from "drizzle-orm";

async function main() {
  const products = await db.execute(sql`select count(*)::int as n from products where deleted_at is null`);
  const orders = await db.execute(sql`select count(*)::int as n from orders`);
  const images = await db.execute(sql`select count(*)::int as n from product_images`);
  const verified = await db.execute(sql`select count(*)::int as n from products where image_status='verified' and deleted_at is null`);
  console.log({
    products: (products.rows[0] as { n: number }).n,
    orders: (orders.rows[0] as { n: number }).n,
    images: (images.rows[0] as { n: number }).n,
    imageVerified: (verified.rows[0] as { n: number }).n,
  });
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
