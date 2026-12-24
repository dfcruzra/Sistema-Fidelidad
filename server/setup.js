// Run on production builds only. No credentials are written into static output.
import pg from "pg";
import { initialize } from "./db.js";
const { CONTEXT, DATABASE_URL, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
if (CONTEXT === "production" && DATABASE_URL && ADMIN_EMAIL && ADMIN_PASSWORD) {
  const db = new pg.Pool({
    connectionString: DATABASE_URL,
    connectionTimeoutMillis: 10000,
  });
  try {
    await initialize(db, ADMIN_EMAIL, ADMIN_PASSWORD);
    console.log("Esquema de Barber Gasca verificado");
  } catch {
    console.error("Revisa acceso PostgreSQL y datos de inicialización.");
    process.exitCode = 1;
  } finally {
    await db.end();
  }
}
