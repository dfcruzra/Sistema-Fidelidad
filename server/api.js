import { defaults as initial, shift } from "../src/defaults.js";
const barber = z
  .string()
  .regex(/^[a-z0-9-]{1,40}$/)
  .default("b1");
import { z } from "zod";
import { randomUUID, createHmac } from "node:crypto";
import { equal, hash, code, secret, password } from "./db.js";
import { settings, day } from "./settings.js";
import { letter } from "./mail.js";
import { dateCO } from "../src/defaults.js";
const minute = 60000,
  dayMs = 86400000;
const id = z.uuid(),
  pin = z.string().regex(/^\d{6}$/),
  ticket = z.string().regex(/^[0-9a-f]{64}$/);
const credentials = {
  email: z.email().max(200).toLowerCase(),
  password: z.string().min(10).max(128),
};
const name = z
  .string()
  .trim()
  .min(2)
  .max(70)
  .regex(/^[\p{L}\p{M} .'-]+$/u);
const shapes = {
  state: {},
  register: {
    ...credentials,
    name,
    consent: z.literal(true),
    ref: z.string().regex(/^([0-9A-F]{14})?$/),
  },
  login: credentials,
  logout: {},
  profile: { name },
  slots: { barber, date: day, service: z.string().max(40) },
  book: {
    barber,
    service: z.string().max(40),
    starts: z.int().positive().max(4102444800000),
  },
  answer: { ticket, confirm: z.boolean() },
  confirm: { id },
  cancel: { id },
  resend: { id },
  request: { id },
  verify: { id, pin },
  admin: {},
  save: { config: settings, revision: z.int() },
  redeem: { id, balance: z.int(), revision: z.int(), request: id },
};
class Problem extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}
function ok(condition, message = "Acción no permitida", status = 403) {
  if (!condition) throw new Problem(message, status);
}
const one = async (db, sql, args = []) => (await db.query(sql, args)).rows[0];
const rows = async (db, sql, args = []) => (await db.query(sql, args)).rows;
async function limit(db, bucket, n, time, span = 15 * minute) {
  const hit = await one(
    db,
    `INSERT INTO limits AS l VALUES($1,1,$2) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN l.expires<=$3 THEN 1 ELSE l.count+1 END,expires=CASE WHEN l.expires<=$3 THEN $2 ELSE l.expires END RETURNING count`,
    [hash(bucket), time + span, time],
  );
  ok(hit.count <= n, "Demasiados intentos. Espera unos minutos.", 429);
}
function normalize(c) {
  if (!c.barbers) {
    c.barbers = initial.barbers;
    if (c.edge === "#b3b0a5") c.edge = initial.edge;
    if (c.card === "#232529") c.card = initial.card;
  }
  return c;
}
async function available(db, c, date, service, now, person, member) {
  const b = c.barbers.find((x) => x.id === person && x.active);
  if (!b || b.blocked.includes(date)) return [];
  const item = c.services.find((x) => x.id === service);
  ok(item, "Servicio no disponible", 400);
  if (
    date < dateCO(now) ||
    date > dateCO(now + 60 * dayMs) ||
    c.blocked.includes(date)
  )
    return [];
  const hours = shift(c, b, new Date(date + "T12:00:00Z").getUTCDay());
  if (!hours) return [];
  const [start, end] = hours
    .split("-")
    .map((t) => Date.parse(date + "T" + t + ":00-05:00"));
  const busy = await rows(
    db,
    "SELECT starts,ends FROM bookings WHERE (barber=$4 OR member=$5) AND starts<$1 AND ends>$2 AND (status IN ('confirmed','completed') OR (status='pending' AND hold>$3))",
    [end, start, now, person, member],
  );
  const out = [];
  for (let t = start; t + item.duration * minute <= end; t += 15 * minute)
    if (
      t >= now + 15 * minute &&
      !busy.some((b) => b.starts < t + item.duration * minute && b.ends > t)
    )
      out.push(t);
  return out;
}
async function add(
  db,
  member,
  booking,
  actor,
  kind,
  delta,
  request = randomUUID(),
) {
  const m = await one(
    db,
    "UPDATE members SET balance=balance+$2 WHERE id=$1 AND balance+$2>=0 RETURNING balance",
    [member, delta],
  );
  ok(m, "No hay suficientes sellos.", 409);
  await db.query(
    "INSERT INTO ledger(id,member,booking,actor,kind,delta,balance) VALUES($1,$2,$3,$4,$5,$6,$7)",
    [request, member, booking, actor, kind, delta, m.balance],
  );
  return m.balance;
}
const visible = `id,barber,barber_name,service,price,starts::float8,ends::float8,status,hold::float8,until_ms::float8`;
export function makeApi({
  db,
  origin,
  key,
  send,
  clock = Date.now,
  local = false,
}) {
  if (!key || key.length < 32 || (!local && !origin?.startsWith("https://")))
    throw Error("Configuración incompleta");
  const cookie = local ? "gasca" : "__Host-gasca";
  function otp(a) {
    const data = [a.member, a.id, a.nonce, a.until_ms].join(":");
    return String(
      createHmac("sha256", key).update(data).digest().readUInt32BE() % 1000000,
    ).padStart(6, "0");
  }
  return async function api(req, ip = "local") {
    const now = clock(),
      headers = {
        "Cache-Control": "private, no-store",
        "Content-Type": "application/json",
      };
    const response = (data, status = 200) =>
      new Response(JSON.stringify(data), { headers, status });
    try {
      ok(
        req.method === "POST" &&
          req.headers.get("origin") === origin &&
          req.headers.get("content-type")?.split(";")[0] === "application/json",
        "Origen o formato inválido",
        403,
      );
      const text = await req.text();
      ok(text.length <= 2400000, "Carga demasiado grande", 413);
      const { action, ...body } = JSON.parse(text);
      ok(
        typeof action === "string" && Object.hasOwn(shapes, action),
        "Operación desconocida",
        400,
      );
      const p = z.strictObject(shapes[action]).parse(body);
      const sid =
        (req.headers.get("cookie") || "")
          .split(";")
          .map((x) => x.trim())
          .find((x) => x.startsWith(cookie + "="))
          ?.slice(cookie.length + 1) || "";
      const user = sid
        ? await one(
            db,
            "SELECT m.id,m.name,m.email,m.admin,m.balance,m.code FROM sessions s JOIN members m ON s.member=m.id WHERE s.hash=$1 AND s.expires>$2",
            [hash(sid), now],
          )
        : null;
      function session(value) {
        headers["Set-Cookie"] =
          cookie +
          "=" +
          value +
          "; Path=/; HttpOnly; SameSite=Lax; Max-Age=" +
          (value ? 2592000 : 0) +
          (local ? "" : "; Secure");
      }
      if (action === "logout") {
        await db.query("DELETE FROM sessions WHERE hash=$1", [hash(sid)]);
        session("");
        return response({});
      }
      const { config: c, revision } = await one(
        db,
        "SELECT config,revision FROM studio WHERE id=1",
      );
      normalize(c);
      if (action === "state") {
        const appointments = user
          ? await rows(
              db,
              `SELECT ${visible} FROM bookings WHERE member=$1 ORDER BY starts DESC LIMIT 150`,
              [user.id],
            )
          : [];
        for (const a of appointments)
          if (a.status === "pending" && a.hold <= now) a.status = "expired";
        const events = user
          ? await rows(
              db,
              "SELECT kind,delta,balance,created FROM ledger WHERE member=$1 ORDER BY created DESC LIMIT 100",
              [user.id],
            )
          : [];
        return response({
          emailEnabled: Boolean(send),
          config: user?.admin
            ? c
            : { ...c, barbers: c.barbers.filter((b) => b.active) },
          revision,
          user,
          appointments,
          events,
          now,
          local,
        });
      }
      if (action === "login" || action === "register") {
        await limit(db, "auth-ip:" + ip, 20, now);
        await limit(db, "auth:" + p.email, 10, now);
        let account = await one(
          db,
          "SELECT id,password FROM members WHERE email=$1",
          [p.email],
        );
        if (action === "register") {
          ok(
            !account,
            "No se pudo registrar. Si ya tienes cuenta, inicia sesión.",
            409,
          );
          const sponsor =
            c.invite && p.ref
              ? await one(
                  db,
                  "SELECT id FROM members WHERE code=$1 AND NOT admin",
                  [p.ref],
                )
              : null;
          ok(!p.ref || sponsor, "Invitación inválida", 400);
          account = await one(
            db,
            "INSERT INTO members(id,name,email,password,code,sponsor,consent_at) VALUES($1,$2,$3,$4,$5,$6,now()) RETURNING id",
            [
              randomUUID(),
              p.name,
              p.email,
              await password(p.password),
              code(),
              sponsor?.id || null,
            ],
          );
        } else {
          const result = await password(
            p.password,
            account?.password.split(":")[0],
          );
          ok(
            account && equal(account.password, result),
            "Correo o contraseña incorrectos.",
            401,
          );
        }
        const sessionKey = secret();
        await db.query("DELETE FROM sessions WHERE expires<=$1 OR hash=$2", [
          now,
          hash(sid),
        ]);
        await db.query("DELETE FROM limits WHERE expires<=$1", [now]);
        await db.query("INSERT INTO sessions VALUES($1,$2,$3)", [
          hash(sessionKey),
          account.id,
          now + 30 * dayMs,
        ]);
        session(sessionKey);
        return response({ ok: true });
      }
      if (action === "answer") {
        await limit(db, "mail:" + ip, 30, now);
        const a = await one(
          db,
          `UPDATE bookings SET status=$1,ticket=NULL WHERE ticket=$2 AND status='pending' AND hold>$3 RETURNING service,barber_name,starts::float8,status`,
          [p.confirm ? "confirmed" : "cancelled", hash(p.ticket), now],
        );
        ok(a, "Enlace usado o vencido. Revisa tus citas.", 409);
        return response(a);
      }
      if (action === "slots")
        return response({
          slots: await available(
            db,
            c,
            p.date,
            p.service,
            now,
            p.barber,
            user?.id ?? null,
          ),
        });
      ok(user, "Inicia sesión para continuar.", 401);
      const uid = user.id;
      if (action === "confirm") {
        const confirmed = await one(
          db,
          "UPDATE bookings SET status='confirmed',ticket=NULL WHERE member=$1 AND id=$2 AND status='pending' AND hold>$3 RETURNING id",
          [uid, p.id, now],
        );
        ok(confirmed, "La reserva venció o ya fue atendida.", 409);
        return response({ confirmed: true });
      }
      if (action === "profile") {
        await db.query("UPDATE members SET name=$1 WHERE id=$2", [p.name, uid]);
        return response({});
      }
      if (action === "book" || action === "resend") {
        await limit(db, "booking:" + uid, 8, now);
        await limit(db, "book-ip:" + ip, 25, now);
        const token = secret();
        const a = await db.transaction(async (t) => {
          const { config } = await one(
            t,
            "SELECT config FROM studio WHERE id=1 FOR UPDATE",
          );
          if (action === "resend") {
            const row = await one(
              t,
              `UPDATE bookings SET ticket=$1 WHERE id=$2 AND member=$3 AND status='pending' AND hold>$4 RETURNING ${visible}`,
              [hash(token), p.id, uid, now],
            );
            ok(row, "La reserva ya no está pendiente.", 409);
            return row;
          }
          normalize(config);
          const item = config.services.find((x) => x.id === p.service);
          const free = await available(
            t,
            config,
            dateCO(p.starts),
            p.service,
            now,
            p.barber,
            uid,
          );
          ok(
            free.includes(p.starts),
            "Horario ocupado o fuera de agenda.",
            409,
          );
          const count = await one(
            t,
            "SELECT COUNT(*) AS n FROM bookings WHERE member=$1 AND ends>$2 AND (status='confirmed' OR (status='pending' AND hold>$2))",
            [uid, now],
          );
          ok(+count.n < 3, "Ya tienes tres reservas activas.", 409);
          return one(
            t,
            `INSERT INTO bookings(id,member,service,price,starts,ends,status,hold,ticket,barber,barber_name) VALUES($1,$2,$3,$4,$5,$6,'pending',$7,$8,$9,$10) RETURNING ${visible}`,
            [
              randomUUID(),
              uid,
              item.name,
              item.price,
              p.starts,
              p.starts + item.duration * minute,
              Math.min(now + 15 * minute, p.starts),
              hash(token),
              p.barber,
              config.barbers.find((b) => b.id === p.barber).name,
            ],
          );
        });
        if (!send) return response({ sent: false, id: a.id });
        try {
          await send(
            letter(
              {
                ...a,
                email: user.email,
                name: user.name,
                brand: c.name,
                location: c.location,
              },
              origin,
              token,
            ),
          );
        } catch {
          return response({ sent: false, id: a.id });
        }
        return response({ sent: true, id: a.id });
      }
      if (action === "cancel") {
        const a = await one(
          db,
          "UPDATE bookings SET status='cancelled',nonce=NULL,until_ms=NULL,ticket=NULL WHERE id=$1 AND (member=$2 OR $3) AND status IN ('pending','confirmed') AND (starts>$4 OR $3) RETURNING id",
          [p.id, uid, user.admin, now],
        );
        ok(a, "Esta cita no admite cancelación.", 409);
        return response({});
      }
      if (action === "request" || action === "verify") {
        await limit(db, "otp-ip:" + ip, 50, now);
        await limit(db, "otp:" + uid, 16, now);
        const result = await db.transaction(async (t) => {
          const a = await one(
            t,
            "SELECT * FROM bookings WHERE id=$1 AND member=$2 FOR UPDATE",
            [p.id, uid],
          );
          ok(
            a &&
              a.status === "confirmed" &&
              now >= +a.ends &&
              now < +a.ends + dayMs,
            "Necesitas una cita confirmada y terminada en las últimas 24 horas.",
            409,
          );
          if (action === "request") {
            if (a.nonce && a.until_ms > now) return { until: +a.until_ms };
            ok(a.issues < 3, "Se agotaron los códigos para esta cita.", 429);
            const until = now + 7 * minute;
            await t.query(
              "UPDATE bookings SET nonce=$1,until_ms=$2,issues=issues+1,attempts=0 WHERE id=$3",
              [secret(), until, p.id],
            );
            return { until };
          }
          ok(
            a.nonce && a.until_ms > now && a.attempts < 5,
            "Código vencido o bloqueado. Solicita otro.",
            409,
          );
          if (!equal(otp(a), p.pin)) {
            await t.query(
              "UPDATE bookings SET attempts=attempts+1,until_ms=CASE WHEN attempts>=4 THEN NULL ELSE until_ms END WHERE id=$1",
              [p.id],
            );
            return {
              error:
                "Código incorrecto. Intentos restantes: " + (4 - a.attempts),
            };
          }
          const m = await one(
            t,
            "SELECT sponsor FROM members WHERE id=$1 FOR UPDATE",
            [uid],
          );
          const first = !(await one(
            t,
            "SELECT id FROM bookings WHERE member=$1 AND status='completed' LIMIT 1",
            [uid],
          ));
          await t.query(
            "UPDATE bookings SET status='completed',nonce=NULL,until_ms=NULL WHERE id=$1",
            [p.id],
          );
          let balance = await add(t, uid, p.id, uid, "Corte", 1);
          if (first && m.sponsor && c.invite) {
            balance = await add(t, uid, p.id, uid, "Bienvenida", 1);
            await add(t, m.sponsor, p.id, uid, "Referido", 1);
          }
          return { balance };
        });
        return response(result, result.error ? 400 : 200);
      }
      ok(user.admin);
      if (action === "admin") {
        const appointments = await rows(
          db,
          `SELECT b.*,m.name,m.email,m.code FROM bookings b JOIN members m ON m.id=b.member WHERE b.starts>=$1 OR b.status IN ('confirmed','pending') ORDER BY b.starts DESC LIMIT 500`,
          [now - 90 * dayMs],
        );
        const members = await rows(
          db,
          "SELECT id,name,code,balance FROM members WHERE NOT admin ORDER BY name",
        );
        const events = await rows(
          db,
          "SELECT l.id,l.created,l.kind,l.delta,l.balance,m.name,m.code,l.booking,l.actor FROM ledger l JOIN members m ON m.id=l.member ORDER BY l.created DESC LIMIT 1000",
        );
        return response({
          members,
          events,
          appointments: appointments.map((a) => ({
            id: a.id,
            name: a.name,
            code: a.code,
            email: a.email,
            starts: +a.starts,
            ends: +a.ends,
            service: a.service,
            barber: a.barber,
            barber_name: a.barber_name,
            price: a.price,
            status:
              a.status === "pending" && a.hold <= now ? "expired" : a.status,
            until: +a.until_ms,
            pin:
              a.status === "confirmed" && a.nonce && a.until_ms > now
                ? otp(a)
                : null,
          })),
        });
      }
      if (action === "save") {
        const saved = await one(
          db,
          "UPDATE studio SET config=$1,revision=revision+1 WHERE id=1 AND revision=$2 RETURNING revision",
          [JSON.stringify(p.config), p.revision],
        );
        ok(saved, "Otro cambio se guardó antes. Recarga el panel.", 409);
        return response(saved);
      }
      if (action === "redeem") {
        const balance = await db.transaction(async (t) => {
          const studio = await one(
            t,
            "SELECT * FROM studio WHERE id=1 FOR UPDATE",
          );
          const m = await one(
            t,
            "SELECT balance FROM members WHERE id=$1 AND NOT admin FOR UPDATE",
            [p.id],
          );
          ok(
            studio.revision === p.revision && m?.balance === p.balance,
            "El saldo o la regla cambiaron. Recarga.",
            409,
          );
          return add(
            t,
            p.id,
            null,
            uid,
            "Canje · " + studio.config.reward,
            -studio.config.goal,
            p.request,
          );
        });
        return response({ balance });
      }
      return response({ error: "Solicitud inválida" }, 400);
    } catch (e) {
      if (e instanceof Problem) return response({ error: e.message }, e.status);
      if (e instanceof z.ZodError || e instanceof SyntaxError)
        return response(
          {
            error:
              "Verifica los datos de " +
              (e.issues?.[0]?.path.join(".") || "la solicitud"),
          },
          400,
        );
      if (e.code === "23505")
        return response({ error: "La operación ya existe." }, 409);
      console.error("API", e.code || e.name);
      return response({ error: "Servicio temporalmente no disponible." }, 503);
    }
  };
}
