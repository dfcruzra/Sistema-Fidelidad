import { poster, tilt } from "./posters.js";
import "./booking.css";
import { portrait, team } from "./team.js";
import "@fontsource-variable/dm-sans";
import "@fontsource/cormorant-garamond/latin-500.css";
import "@fontsource/cormorant-garamond/latin-500-italic.css";
import "./style.css";
import { esc as e, logo, card, icon, style, craft } from "./art.js";
import { defaults, money, days, dateCO } from "./defaults.js";
import { animate } from "./motion.js";
import { legal } from "./legal.js";
import { admin } from "./panel.js";
import QRCode from "qrcode";
const $ = (s) => document.querySelector(s),
  app = $("#app"),
  dialog = $("dialog"),
  route = location.pathname.split("/")[1],
  params = new URLSearchParams(location.search);
let state, c, u, delay;
const ref = params.get("ref");
if (ref && /^[0-9A-F]{14}$/.test(ref))
  sessionStorage.setItem("invitation", ref);
const when = (t) =>
  new Date(t).toLocaleString("es-CO", {
    timeZone: "America/Bogota",
    dateStyle: "medium",
    timeStyle: "short",
  });
const clock = (t) =>
  new Date(t).toLocaleTimeString("es-CO", {
    timeZone: "America/Bogota",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
export const statuses = {
  confirmed: "Confirmada",
  pending: "Pendiente",
  completed: "Completada",
  cancelled: "Cancelada",
  expired: "Vencida",
};
function say(text) {
  const el = $("[role=status]");
  el.hidden = false;
  el.textContent = text;
  clearTimeout(delay);
  delay = setTimeout(() => (el.hidden = true), 6500);
}
window.onunhandledrejection = (ev) => say(ev.reason.message);
async function api(action, body = {}) {
  const r = await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, ...body }),
  });
  const data = await r
    .json()
    .catch(() => ({ error: "Respuesta inválida del servidor" }));
  if (!r.ok || data.error) throw Error(data.error || "Algo salió mal");
  return data;
}
function modal(html) {
  dialog.innerHTML =
    '<button class="close" aria-label="Cerrar" type="button">×</button>' + html;
  $(".close").onclick = () => dialog.close();
  if (!dialog.open) dialog.showModal();
}
function submit(form, fn) {
  form.onsubmit = async (ev) => {
    ev.preventDefault();
    const btn = form.querySelector("button[type=submit]");
    if (btn) btn.disabled = true;
    try {
      await fn(Object.fromEntries(new FormData(form)));
    } catch (err) {
      let out = form.querySelector("output");
      if (!out) {
        out = document.createElement("output");
        form.append(out);
      }
      out.textContent = err.message;
    } finally {
      if (btn) btn.disabled = false;
    }
  };
}
function header() {
  return `<header><a class="brand" href="/">${logo(c, c.variant === "mark")}${e(c.name)}</a><nav>${c.sections
    .filter((x) => !c.hidden.includes(x))
    .map(
      (x) =>
        `<a href="/#${x}">${{ servicios: "Servicios", oficio: "El estudio", club: "Club", visita: "Barberos" }[x]}</a>`,
    )
    .join("")}</nav>
 <div class="actions"><button class="menu" aria-label="Menú" aria-expanded="false">☰</button>${u?.admin ? '<a href="/admin">Panel</a>' : ""}<a aria-label="Mi cuenta" class="user" href="/cuenta">${icon("user")}<span>${u ? "Mi cuenta" : "Ingresar"}</span></a><button class="light magnetic" data-book="">Reservar ${icon("arrow")}</button></div></header>`;
}
const footer = () =>
  `<footer><span class="credit">© 2027 · Diseño y creación por <a href="https://facebook.com/novawebstudio.dcruz" target="_blank" rel="noopener noreferrer">Daniel Cruz</a></span><a href="/privacidad">Privacidad</a><a href="/terminos">Términos</a><a href="/datos">Datos y cookies</a><a href="/admin">Administración</a></footer>`;
function home() {
  const sections = {
    servicios: `<section id="servicios"><small>01 / Menú de servicios</small><h2 class="reveal">En la silla.</h2><div class="services">${c.services.map((x) => `<button class="service reveal" data-book="${x.id}">${icon(x.icon)}<strong>${e(x.name)}</strong><span>${e(x.detail)}</span><div class="row">${money(x.price)} · ${x.duration} min ${icon("arrow")}</div></button>`).join("")}</div></section>`,
    oficio: `<section id="oficio" class="craft"><div class="worktop"><div><small>02 / El oficio</small><h2>Al detalle.</h2></div>${craft()}<p>${e(c.about)}</p></div></section>`,
    club: `<section id="club" class="split"><div class="reveal"><small>03 / Club de fidelidad</small><h2>Cada visita cuenta.</h2><p>${c.goal} sellos, un premio. ${e(c.reward)}. Valida cada visita con el código de tu barbero.</p><a class="light" href="/cuenta">Mi tarjeta ${icon("arrow")}</a></div>${card(c, u || {})}</section>`,
    visita: `<section id="visita"><small>04 / Equipo</small><h2 class="reveal">Elige a tu barbero.</h2>${team(c)}<p>${[c.location, c.phone, c.contact].filter(Boolean).map(e).join(" · ")}</p></section>`,
  };
  const parts = c.headline.split(" "),
    end = parts
      .splice(-Math.min(2, Math.max(1, Math.floor(parts.length / 2))))
      .join(" ");
  return `<div class="hero"><div class="photo"></div><canvas aria-hidden="true"></canvas>
 <div class="intro"><small>Barbería &amp; cuidado personal</small><h1>${e(parts.join(" "))} <em>${e(end)}</em></h1><p>${e(c.tagline)}</p><button data-book="" class="light magnetic">${icon("calendar")} Reservar mi cita</button></div>
 <aside>${
   c.hidden.includes("servicios")
     ? ""
     : `<div class="glass"><small>Servicios</small>${c.services
         .slice(0, 3)
         .map(
           (x) =>
             `<button data-book="${x.id}">${icon(x.icon)}<span>${e(x.name)}</span>${icon("arrow")}</button>`,
         )
         .join("")}</div>`
 }<button data-book="" class="glass quick">${icon("chair")}<span>Agenda tu visita<small>Ver horas disponibles</small></span>${icon("arrow")}</button></aside>
 <div class="base"><a href="#${c.sections.find((x) => !c.hidden.includes(x)) || "pie"}">↓ &nbsp; Explorar</a><span>ESTUDIO &nbsp; / &nbsp; COLOMBIA</span></div></div>${c.sections.map((k) => (c.hidden.includes(k) ? "" : sections[k])).join("")}`;
}
function auth(register = false, service = null) {
  const invite = sessionStorage.getItem("invitation") || "";
  modal(`<small>${e(c.name)}</small><h2>${register ? "Crear cuenta" : "Ingresar"}</h2><form>${register ? '<label>Nombre<input name="name" required autocomplete="name" maxlength="70"></label>' : ""}
 <label>Correo<input type="email" name="email" required autocomplete="email"></label><label>Contraseña · mínimo 10 caracteres<input type="password" required name="password" minlength="10" maxlength="128" autocomplete="${register ? "new-password" : "current-password"}"></label>
 ${register ? `${c.invite ? `<label>Código de invitación (opcional)<input name="ref" value="${e(invite)}"></label>` : ""}<label class="check"><input type="checkbox" required> <span>Soy mayor de edad, acepto los <a href="/terminos" target="_blank">términos</a> y autorizo el <a href="/datos" target="_blank">tratamiento</a> conforme a la <a href="/privacidad" target="_blank">política de privacidad</a>.</span></label>` : ""}
 <button type="submit" class="light">${register ? "Registrarme" : "Entrar"}</button></form>
 <button id="switch">${register ? "Ya tengo cuenta" : "Crear cuenta de cliente"}</button>`);
  $("#switch").onclick = () => auth(!register, service);
  submit($("dialog form"), async (data) => {
    if (register) {
      data.ref = (data.ref || "").trim().toUpperCase();
      data.consent = true;
    }
    await api(register ? "register" : "login", data);
    sessionStorage.removeItem("invitation");
    location.href =
      service !== null
        ? "/cuenta?book=" + encodeURIComponent(service)
        : route === "admin"
          ? "/admin"
          : "/cuenta";
  });
}
async function book(service, person = "", date = "", selected = "") {
  const staff = c.barbers.filter((b) => b.active);
  if (!staff.length) return say("No hay barberos disponibles.");
  const index = staff.findIndex((b) => b.id === person);
  if (index < 0) {
    modal(
      `<div class="casting"><small>01 / 02　 ·　 Reserva</small><h2>Elige a tu barbero.</h2>${team(c, service)}</div>`,
    );
    dialog.scrollTop = 0;
    return;
  }
  const today = dateCO(),
    max = dateCO(Date.now() + 60 * 86400000);
  const pro = staff[index];
  modal(`<div class="schedule"><div class="poster chosen">${poster(pro, index)}</div>
  <form id="booking"><button type="button" class="back">← Cambiar barbero</button>
  <small>02 / 02　 ·　 Hora de Colombia</small><h2>Tu cita con ${e(pro.name)}</h2>
  <input type="hidden" name="barber" value="${e(person)}">
 <label>Servicio<select name="service">${c.services.map((x) => `<option value="${x.id}" ${x.id === service ? "selected" : ""}>${e(x.name)} · ${money(x.price)} · ${x.duration} min</option>`).join("")}</select></label>
 <label class="calendar">Fecha<input type="date" name="date" required min="${today}" max="${max}" value="${e(date || today)}"></label>
 <div class="dates"></div><div class="slotTitle">Horas disponibles</div><div class="times" aria-live="polite"></div><div class="summary" aria-live="polite"></div><p>Confirma desde tu cuenta en los próximos 15 minutos.${state.emailEnabled ? " También recibirás un enlace por correo." : ""}</p>
 <button type="submit" class="light">${u ? "Solicitar reserva" : "Ingresar para reservar"}</button></form></div>`);
  const f = $("#booking"),
    times = $(".times");
  dialog.scrollTop = 0;
  const dateField = f.elements.date;
  f.querySelector(".back").onclick = () => book(f.elements.service.value);
  const strip = f.querySelector(".dates");
  function dates() {
    const pivot = dateField.value || today,
      base = new Date(pivot + "T12:00Z").getTime();
    strip.innerHTML = Array.from({ length: 5 }, (_, i) => {
      const value = dateCO(base + i * 86400000);
      const d = new Date(value + "T12:00Z");
      return value > max
        ? ""
        : `<button type="button" data-day="${value}" aria-pressed="${value === pivot}">${value === today ? "Hoy" : days[d.getUTCDay()].slice(0, 3)}<b>${d.getUTCDate()}</b></button>`;
    }).join("");
  }
  strip.onclick = (ev) => {
    const btn = ev.target.closest("button");
    if (btn) {
      dateField.value = btn.dataset.day;
      refresh();
    }
  };
  function summarize() {
    const t = times.querySelector("input:checked")?.value;
    const item = c.services.find((x) => x.id === f.elements.service.value);
    f.querySelector(".summary").textContent = t
      ? when(+t) + " · " + money(item.price)
      : "";
  }
  times.onchange = summarize;
  let seq = 0;
  async function refresh() {
    const cur = ++seq;
    dates();
    times.textContent = "Consultando…";
    summarize();
    if (!f.elements.date.value) {
      times.textContent = "Elige una fecha";
      return;
    }
    let slots;
    try {
      ({ slots } = await api("slots", {
        barber: f.elements.barber.value,
        date: f.elements.date.value,
        service: f.elements.service.value,
      }));
    } catch (err) {
      if (cur === seq) times.textContent = err.message;
      return;
    }
    if (seq !== cur) return;
    times.innerHTML =
      slots
        .map(
          (t) =>
            `<label><input type="radio" required name="starts" value="${t}" ${String(t) === selected ? "checked" : ""}><span>${clock(t)}</span></label>`,
        )
        .join("") || "Sin cupos. Prueba otra fecha.";
    selected = "";
    summarize();
  }
  f.elements.date.onchange = f.elements.service.onchange = refresh;
  submit(f, async (d) => {
    if (!d.starts) throw Error("Elige un horario disponible.");
    if (!u) {
      sessionStorage.setItem(
        "choice",
        JSON.stringify([d.barber, d.date, d.starts]),
      );
      return auth(false, d.service);
    }
    const result = await api("book", {
      barber: d.barber,
      starts: +d.starts,
      service: d.service,
    }).catch(async (err) => {
      await refresh();
      throw err;
    });
    location.href =
      "/cuenta?mail=" +
      (result.sent ? "sent" : "account") +
      "#reserva-" +
      result.id;
  });
  await refresh();
}
function account(impact) {
  if (!u)
    return "<section><h1>Mi cuenta</h1><button data-login>Entrar</button></section>";
  const msg = c.message
    .replaceAll("{{nombre}}", u.name)
    .replaceAll("{{sellos}}", u.balance);
  return `<section><div class="row"><h1>Hola, ${e(u.name.split(" ")[0])}</h1><button data-logout>Salir</button></div>
 ${params.has("mail") ? '<p class="notice">' + (params.get("mail") === "sent" ? (state.local ? "Modo local. Abre el enlace que aparece en tu terminal." : "Revisa tu correo para confirmar la cita.") : "Tu turno está apartado. Pulsa Confirmar cita antes de que venza.") + "</p>" : ""}
 <div class="split dashboard"><div><div class="memberBox">${card(c, u, impact)}<div class="row"><canvas id="qr"></canvas><div><small>Código de socio</small><code>${e(u.code)}</code><p>${e(u.balance >= c.goal ? "Premio disponible · " + c.reward : msg)}</p></div></div></div>
 ${c.invite ? '<button id="share">Copiar invitación · +1 para ambos</button>' : ""}
 <details><summary>Mi perfil</summary><p>${e(u.email)}</p><form id="profile"><label>Nombre<input name="name" value="${e(u.name)}" required></label><button type="submit">Actualizar</button></form></details>
 <details><summary>Movimientos</summary>${state.events.map((a) => `<p>${e(a.kind)} · ${a.delta > 0 ? "+" : ""}${a.delta} · ${when(a.created)}</p>`).join("") || "Sin movimientos."}</details></div>
 <div><h2>Mis citas</h2><button class="light" data-book="">Reservar cita</button>${
   state.appointments
     .map(
       (
         a,
       ) => `<article id="reserva-${a.id}" class="entry"><small>${statuses[a.status]}</small><h3>${e(a.service)}</h3><div class="assigned">${portrait(c.barbers.find((b) => b.id === a.barber))}${e(a.barber_name)}</div><p>${when(a.starts)} · ${money(a.price)}</p>
 ${a.status === "pending" ? `<p>Confirma antes de las ${clock(a.hold)}</p><button class="light" data-confirm="${a.id}">Confirmar cita</button>${state.emailEnabled ? `<button data-resend="${a.id}">Reenviar</button>` : ""}` : ""}
 ${["confirmed", "pending"].includes(a.status) && a.starts > Date.now() ? `<button data-cancel="${a.id}">Cancelar</button>` : ""}
 ${a.status === "confirmed" ? `<button data-cut="${a.id}" data-end="${a.ends}">Corte hecho</button><p>Disponible al terminar, desde las ${clock(a.ends)}.</p>` : ""}</article>`,
     )
     .join("") || "<p>Aún no has agendado una visita.</p>"
 }</div></div></section>`;
}
async function start(impact = false) {
  try {
    state = await api("state");
  } catch (err) {
    state = { config: defaults, offline: true };
    if (route === "admin") say(err.message);
  }
  c = state.config;
  u = state.user;
  style(c);
  document.title = c.name + " · Barbería";
  const content =
    route === "admin"
      ? ""
      : route === "cuenta"
        ? account(impact)
        : route === "cita"
          ? '<section class="narrow"><h1>Tu reserva</h1><p>¿Confirmas tu asistencia?</p><button class="light" data-answer="yes">Confirmar cita</button><button data-answer="no">Cancelar cita</button></section>'
          : ["privacidad", "terminos", "datos"].includes(route)
            ? legal(c, route)
            : home();
  app.className = route ? "internal" : "";
  app.innerHTML =
    header() +
    "<main>" +
    content +
    '</main><div id="pie">' +
    footer() +
    "</div>";
  if (route === "admin") {
    if (u?.admin)
      return admin({
        api,
        c,
        state,
        when,
        say,
        submit,
        modal,
        dialog,
        statuses,
      });
    $("main").innerHTML =
      "<section><h1>Acceso del equipo</h1><button data-login>Ingresar como barbero</button></section>";
    if (!u) auth();
  } else if (route === "cuenta") {
    if (!u) return auth(!!ref);
    await QRCode.toCanvas($("#qr"), u.code, { width: 132, margin: 4 });
    if (location.hash.startsWith("#reserva-"))
      document
        .getElementById(location.hash.slice(1))
        ?.scrollIntoView({ block: "center" });
    submit($("#profile"), async (d) => {
      await api("profile", d);
      location.reload();
    });
    if ($("#share"))
      $("#share").onclick = async () => {
        await navigator.clipboard.writeText(
          location.origin + "/cuenta?ref=" + u.code,
        );
        say("Invitación copiada");
      };
    if (params.has("book")) {
      const service = params.get("book");
      params.delete("book");
      history.replaceState(null, "", "/cuenta");
      const choice = JSON.parse(sessionStorage.getItem("choice") || "[]");
      sessionStorage.removeItem("choice");
      book(service, ...choice);
    }
  } else if (!route) {
    animate(c.effect);
    if (c.sections.includes(location.hash.slice(1)))
      document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }
}
document.addEventListener("click", async (event) => {
  if (event.target.closest("nav a")) {
    $("nav").classList.remove("open");
    $(".menu").setAttribute("aria-expanded", "false");
  }
  const el = event.target.closest("button");
  if (!el || el.disabled) return;
  const d = el.dataset;
  if (el.classList.contains("menu")) {
    el.setAttribute("aria-expanded", $("nav").classList.toggle("open"));
    return;
  }
  if ("book" in d) return book(d.book, d.person);
  if ("login" in d) return auth();
  if ("logout" in d) {
    await api("logout");
    location.href = "/";
    return;
  }
  if (d.answer) {
    const a = await api("answer", {
      ticket: location.hash.slice(1),
      confirm: d.answer === "yes",
    });
    history.replaceState(null, "", "/cita");
    $("main").innerHTML =
      `<section><h1>Cita ${statuses[a.status].toLowerCase()}</h1><p>${e(a.service)} · ${e(a.barber_name)} · ${when(a.starts)}</p><a href="/cuenta">Ver mi cuenta</a></section>`;
  }
  if (d.confirm) {
    el.disabled = true;
    try {
      await api("confirm", { id: d.confirm });
      history.replaceState(null, "", "/cuenta#reserva-" + d.confirm);
      location.reload();
    } finally {
      el.disabled = false;
    }
    return;
  }
  if (d.resend) {
    const r = await api("resend", { id: d.resend });
    say(
      r.sent
        ? "Enlace renovado. Revisa el último mensaje."
        : "No pudimos enviar el correo.",
    );
  }
  if (d.cancel && confirm("¿Cancelar esta cita?")) {
    await api("cancel", { id: d.cancel });
    if (route === "admin") location.reload();
    else location.href = "/cuenta";
  }
  if (d.cut) {
    if (Date.now() < +d.end)
      return say("Espera hasta la hora de finalización de tu cita.");
    const { until } = await api("request", { id: d.cut });
    modal(
      `<small>Válido hasta las ${clock(until)}</small><h2>Tu sello</h2><form><label>Ingresa los seis dígitos que te dicta el barbero<input name="pin" inputmode="numeric" maxlength="6" required pattern="[0-9]{6}"></label><button class="light" type="submit">Validar corte</button></form>`,
    );
    submit($("dialog form"), async (data) => {
      await api("verify", { id: d.cut, ...data });
      dialog.close();
      await start(true);
      $(".member").scrollIntoView({ block: "center" });
      say("Visita validada. Sello acreditado.");
    });
  }
});
tilt();
start();

document.addEventListener("click", (ev) => {
  const btn = ev.target.closest(".flip,.flipNote");
  if (!btn) return;
  const holder = btn.closest(".member"),
    flip = holder.querySelector(".flip");
  const back = flip.getAttribute("aria-pressed") !== "true";
  flip.setAttribute("aria-pressed", String(back));
  holder.querySelector(".flipNote span").textContent =
    "⟳　" + (back ? "Ver portada" : "Ver sellos");
});
document.addEventListener("pointermove", (ev) => {
  const el = ev.target.closest(".flip");
  if (!el || matchMedia("(prefers-reduced-motion:reduce)").matches) return;
  const r = el.getBoundingClientRect(),
    x = (ev.clientX - r.left) / r.width,
    y = (ev.clientY - r.top) / r.height;
  el.style.setProperty("--shine", x * 135 - 17 + "%");
  el.style.setProperty("--pitch", (0.5 - y) * 12 + "deg");
  el.style.setProperty("--yaw", (x - 0.5) * 13 + "deg");
  el.onpointerleave = () =>
    ["--pitch", "--yaw", "--shine"].forEach((k) => el.style.removeProperty(k));
});
