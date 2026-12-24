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
        error:
          "Reservas aún no habilitadas. El equipo está configurando el servicio.",
      },
      { status: 503 },
    );
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS || !MAIL_FROM) {
    const payload = await request
      .clone()
      .json()
      .catch(() => null);
    if (["book", "resend"].includes(payload?.action))
      return Response.json(
        { error: "Reservas pausadas hasta activar el correo de confirmación." },
        { status: 503 },
      );
  }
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
      send: (message) => {
        if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS || !MAIL_FROM)
          throw Error("SMTP");
        return smtp.sendMail({ ...message, from: MAIL_FROM });
      },
    });
  }
  return api(request, context.ip);
};
