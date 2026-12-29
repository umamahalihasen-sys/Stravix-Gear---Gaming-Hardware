import "dotenv/config";
import { seedIfEmpty } from "../src/db/seed";

seedIfEmpty().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
