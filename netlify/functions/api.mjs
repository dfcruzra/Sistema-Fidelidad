import pg from "pg";
import nodemailer from "nodemailer";
import { postgres } from "../../server/db.js";
import { makeApi } from "../../server/api.js";
let api;
export default async (request, context) => {
  const {
    DATABASE_URL,
    OTP_SECRET,
    SITE_ORIGIN = process.env.URL,
    SMTP_HOST,
    SMTP_USER,
    SMTP_PASS,
    MAIL_FROM,
  } = process.env;
  if (!DATABASE_URL || !OTP_SECRET || OTP_SECRET.length < 32 || !SITE_ORIGIN)
    return Response.json(
      {
        error: "Falta configuración de la API.",
      },
      { status: 503 },
    );
  if (!api) {
    const db = postgres(
      new pg.Pool({
        connectionString: DATABASE_URL,
        max: 3,
        connectionTimeoutMillis: 6500,
        idleTimeoutMillis: 10000,
      }),
    );
    const smtp = nodemailer.createTransport({
      host: SMTP_HOST,
      port: 465,
      secure: true,
      auth: { user: SMTP_USER, pass: SMTP_PASS },
      connectionTimeout: 6000,
      greetingTimeout: 5000,
      socketTimeout: 8500,
      disableFileAccess: true,
      disableUrlAccess: true,
    });
    api = makeApi({
      db,
      key: OTP_SECRET,
      origin: SITE_ORIGIN,
      send:
        SMTP_HOST && SMTP_USER && SMTP_PASS && MAIL_FROM
          ? (message) => {
              if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS || !MAIL_FROM)
                throw Error("SMTP");
              return smtp.sendMail({ ...message, from: MAIL_FROM });
            }
          : null,
    });
  }
  return api(request, context.ip);
};
