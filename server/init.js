import pg from "pg";
import { initialize } from "./db.js";
process.loadEnvFile();
const { DATABASE_URL, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
if (!DATABASE_URL) throw Error("Falta DATABASE_URL");
const pool = new pg.Pool({ connectionString: DATABASE_URL });
try {
  await initialize(pool, ADMIN_EMAIL, ADMIN_PASSWORD);
  console.log("Base y administrador listos.");
} finally {
  await pool.end();
}
