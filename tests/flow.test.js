import { test } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { initialize, secret } from "../server/db.js";
import { makeApi } from "../server/api.js";
import { defaults } from "../src/defaults.js";
const db = new PGlite();
const origin = "https://barber-gasca.netlify.app",
  key = secret();
let now = Date.parse("2027-01-04T08:00:00-05:00"),
  letters = [];
const api = makeApi({
  db,
  key,
  origin,
  clock: () => now,
  send: async (m) => letters.push(m),
});
function actor(ip, handler = api) {
  let cookie = "";
  return async (action, args = {}, status = 200) => {
    const res = await handler(
      new Request(origin + "/api", {
        method: "POST",
        body: JSON.stringify({ action, ...args }),
        headers: { "content-type": "application/json", cookie, origin },
      }),
      ip,
    );
    const body = await res.json();
    if (status) assert.equal(res.status, status, action + " " + body.error);
    if (res.headers.has("set-cookie")) {
      cookie = res.headers.get("set-cookie").split(";")[0];
      assert.match(res.headers.get("set-cookie"), /HttpOnly.*Secure/);
    }
    return body;
  };
}
const admin = actor("barber"),
  a = actor("a"),
  b = actor("b");
const pass = "a long local testing password";
const register = (name, ref = "") => ({
  name,
  email: name + "@example.com",
  password: pass,
  ref,
  consent: true,
});
const ticket = () => letters.at(-1).text.split("/cita#")[1].split("\n")[0];
let booking;
test("alta, roles, sesión, configuración y horarios", async () => {
  await initialize(db, "admin@example.com", pass);
  await admin("login", { email: "admin@example.com", password: pass });
  await admin("save", {
    config: { ...defaults, goal: 2, blocked: ["2027-01-06"] },
    revision: 1,
  });
  await a("register", register("Alba"));
  await b("register", register("Juan", (await a("state")).user.code));
  await a("admin", {}, 403);
  await b("save", { config: defaults, revision: 2 }, 403);
  assert.equal(
    (await b("slots", { date: "2027-01-06", service: "clasico" })).slots.length,
    0,
  );
  assert.equal((await a("state")).user.name, "Alba");
  await admin("save", { config: { ...defaults, hours: [] }, revision: 2 }, 400);
});
test("colisión, correo, sesión independiente y reutilización", async () => {
  const { slots } = await b("slots", {
    date: "2027-01-04",
    service: "clasico",
  });
  await b("book", { starts: slots[0] - 1, service: "clasico" }, 409);
  booking = await b("book", { starts: slots[0], service: "clasico" });
  assert(booking.sent);
  await a("book", { starts: slots[1], service: "barba" }, 409);
  await b("request", { id: booking.id }, 409);
  await actor("guest")("answer", { ticket: ticket(), confirm: true });
  await b("answer", { ticket: ticket(), confirm: true }, 409);
  await b("request", { id: booking.id }, 409);
});
test("OTP privado, vencimiento, bloqueo, doble crédito y canje", async () => {
  now += 2 * 3600000;
  const id = booking.id;
  await a("request", { id }, 409);
  const r = await b("request", { id });
  assert(!r.pin);
  const get = async () =>
    (await admin("admin")).appointments.find((x) => x.id === id).pin;
  const first = await get();
  assert.match(first, /^\d{6}$/);
  assert(!JSON.stringify(await b("state")).includes("nonce"));
  now += 8 * 60000;
  await b("verify", { id, pin: first }, 409);
  await b("request", { id });
  const real = await get(),
    wrong = real === "000000" ? "000001" : "000000";
  for (let i = 0; i < 5; i++) await b("verify", { id, pin: wrong }, 400);
  await b("verify", { id, pin: real }, 409);
  await b("request", { id });
  const pin = await get();
  const results = await Promise.all([
    b("verify", { id, pin }, 0),
    b("verify", { id, pin }, 0),
  ]);
  assert.equal(results.filter((r) => r.balance === 2).length, 1);
  assert.equal((await a("state")).user.balance, 1);
  const m = (await b("state")).user;
  assert.equal(m.balance, 2);
  const claim = {
    id: m.id,
    revision: 2,
    request: crypto.randomUUID(),
    balance: 2,
  };
  await b("redeem", claim, 403);
  assert.equal((await admin("redeem", claim)).balance, 0);
  await admin("redeem", claim, 409);
  assert.equal((await admin("admin")).events.length, 4);
});
test("cancelación, reenvío, vencimiento y dos reservas simultáneas", async () => {
  const { slots } = await a("slots", { date: "2027-01-05", service: "barba" });
  const args = { service: "barba", starts: slots[0] };
  const race = await Promise.all([a("book", args, 0), b("book", args, 0)]);
  assert.equal(race.filter((x) => x.sent).length, 1);
  const old = ticket();
  await (race[0].sent ? a : b)("resend", { id: race.find((x) => x.sent).id });
  await a("answer", { ticket: old, confirm: true }, 409);
  await a("answer", { ticket: ticket(), confirm: false });
  await b("book", args);
  now += 16 * 60000;
  await b("answer", { ticket: ticket(), confirm: true }, 409);
  await a("book", args);
});
test("reserva sin SMTP: solo el titular confirma una vez y puede cancelar", async () => {
  const noMail = makeApi({ db, key, origin, clock: () => now, send: null });
  const customer = actor("web", noMail);
  await customer("login", { email: "alba@example.com", password: pass });
  assert.equal((await customer("state")).emailEnabled, false);
  const { slots } = await customer("slots", {
    date: "2027-01-07",
    service: "barba",
  });
  const { id, sent } = await customer("book", {
    service: "barba",
    starts: slots[0],
  });
  assert.equal(sent, false);
  await b("confirm", { id }, 409);
  await customer("confirm", { id });
  await customer("confirm", { id }, 409);
  await customer("cancel", { id });
  assert.equal(
    (await customer("state")).appointments.find((a) => a.id === id).status,
    "cancelled",
  );
});
test("origen, cierre de sesión y límite por cuenta", async () => {
  assert.equal(
    (await api(new Request(origin + "/api", { method: "POST", body: "{}" })))
      .status,
    403,
  );
  await b("logout");
  assert.equal((await b("state")).user, null);
  const wrong = actor("other");
  for (let i = 0; i < 10; i++)
    await wrong("login", { email: "nobody@example.com", password: pass }, 401);
  await wrong("login", { email: "nobody@example.com", password: pass }, 429);
});

test("tres agendas, colisiones, descanso y bloqueo por profesional", async () => {
  const x = actor("x"),
    y = actor("y"),
    z = actor("z");
  for (const [user, name] of [
    [x, "Ana"],
    [y, "Luis"],
    [z, "Julio"],
  ])
    await user("register", register(name));
  const { config, revision } = await admin("state");
  const second = config.barbers[1];
  second.name = "Prueba Dos";
  second.hours = [...config.hours];
  second.hours[2] = "10:00-12:00";
  second.blocked = ["2027-01-07"];
  await admin("save", { config, revision });
  const query = { service: "clasico", barber: "b2", date: "2027-01-05" };
  const slots = (await actor("anon")("slots", query)).slots;
  assert.equal(slots.length, 6);
  assert.equal(
    (await x("slots", { ...query, date: "2027-01-07" })).slots.length,
    0,
  );
  const input = { service: "clasico", starts: slots[0], barber: "b2" };
  await x("book", input);
  await y("book", input, 409);
  await x("book", { ...input, barber: "b1" }, 409);
  await y("book", { ...input, barber: "b1" });
  await z("book", { ...input, barber: "b3" });
  assert.equal((await x("state")).appointments[0].barber_name, second.name);
  await db.close();
});
