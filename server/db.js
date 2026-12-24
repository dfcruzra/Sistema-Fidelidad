import {
  randomBytes,
  scrypt,
  timingSafeEqual,
  randomUUID,
  createHash,
} from "node:crypto";
import { promisify } from "node:util";
import { readFile } from "node:fs/promises";
import { defaults } from "../src/defaults.js";
export const secret = () => randomBytes(32).toString("hex");
export const hash = (s) => createHash("sha256").update(s).digest("hex");
export const code = () => randomBytes(7).toString("hex").toUpperCase();
export const equal = (a, b) =>
  timingSafeEqual(Buffer.from(hash(a)), Buffer.from(hash(b)));
export async function password(value, salt = secret()) {
  const key = await promisify(scrypt)(value, salt, 64, {
    N: 32768,
    r: 8,
    p: 3,
    maxmem: 67108864,
  });
  return salt + ":" + key.toString("hex");
}
export function postgres(pool) {
  return {
    query: (...args) => pool.query(...args),
    transaction: async (fn) => {
      const db = await pool.connect();
      try {
        await db.query("BEGIN");
        const out = await fn(db);
        await db.query("COMMIT");
        return out;
      } catch (e) {
        await db.query("ROLLBACK");
        throw e;
      } finally {
        db.release();
      }
    },
  };
}
export async function initialize(db, email, pass) {
  if (!email?.includes("@") || !pass || pass.length < 14 || pass.length > 128)
    throw Error("Define ADMIN_EMAIL y ADMIN_PASSWORD (14–128 caracteres).");
  const sql = await readFile(new URL("./schema.sql", import.meta.url), "utf8");
  if (db.exec) await db.exec(sql);
  else await db.query(sql);
  await db.query(
    "INSERT INTO studio(id,config) VALUES(1,$1) ON CONFLICT DO NOTHING",
    [JSON.stringify(defaults)],
  );
  if (
    !(await db.query("SELECT id FROM members WHERE admin LIMIT 1")).rows.length
  )
    await db.query(
      "INSERT INTO members(id,name,email,password,code,admin) VALUES($1,$2,$3,$4,$5,true)",
      [
        randomUUID(),
        "Barbero",
        email.trim().toLowerCase(),
        await password(pass),
        code(),
      ],
    );
}
