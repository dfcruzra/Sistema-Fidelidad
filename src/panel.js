import { roster } from "./team.js";
import { style, card, esc as e, logo, icon } from "./art.js";
import { days, icons, dateCO } from "./defaults.js";
const $ = (s) => document.querySelector(s);
function exportCSV(list) {
  const values = list.map((x) => Object.values(x));
  const csv = [Object.keys(list[0]), ...values]
    .map((row) =>
      row
        .map((v) => {
          const t = String(v ?? "");
          return (
            '"' +
            (
              (typeof v === "string" && /^\s*[=+@-]/.test(t) ? "'" : "") + t
            ).replaceAll('"', '""') +
            '"'
          );
        })
        .join(";"),
    )
    .join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }),
  );
  a.download = "gasca-" + dateCO() + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export async function admin({
  api,
  c,
  state,
  when,
  say,
  submit,
  modal,
  dialog,
  statuses,
}) {
  const page = decodeURIComponent(location.hash.slice(1)) || "Agenda";
  const tabs = ["Agenda", "Barberos", "Socios", "Auditoría", "Editor"];
  $("main").innerHTML =
    `<section class="admin"><div class="row"><h1>Estudio</h1><button data-logout>Salir</button></div><div class="tabs">${tabs.map((t) => `<a class="${page === t ? "light" : ""}" href="#${encodeURIComponent(t)}">${t}</a>`).join("")}</div><div id="work"></div></section>`;
  window.onhashchange = () => location.reload();
  const work = $("#work");
  if (page === "Editor") return editor(work, c, api, state, submit, say);
  if (page === "Barberos") return roster(work, c, api, state, submit, say);
  let data = await api("admin");
  if (page === "Agenda") {
    work.innerHTML = `<div class="row"><label>Barbero<select id="filter"><option value="">Todos</option>${c.barbers.map((b) => `<option value="${b.id}">${e(b.name)}</option>`).join("")}</select></label><label>Fecha<input type="date" id="date"></label><button id="today">Hoy</button><button id="all">Todas</button></div><div id="active"></div><div id="list"></div>`;
    const draw = () => {
      const day = $("#date").value,
        person = $("#filter").value;
      const appointments = data.appointments.filter(
        (a) => !person || a.barber === person,
      );
      $("#active").innerHTML = appointments
        .filter((a) => a.pin && a.until > Date.now())
        .map(
          (a) =>
            `<div class="entry active"><small>${e(a.barber_name)} · Código · ${e(a.name)} · ${when(a.starts)}</small><strong>${a.pin}</strong><p>Vence en ${Math.ceil((a.until - Date.now()) / 1000)} s · Solo díselo al cliente tras el servicio.</p></div>`,
        )
        .join("");
      $("#list").innerHTML =
        appointments
          .filter((a) => !day || dateCO(a.starts) === day)
          .sort((a, b) => a.starts - b.starts)
          .map(
            (a) =>
              `<div class="slotrow"><div><small>${e(a.barber_name)} · ${statuses[a.status]} · ${when(a.starts)}</small><h3>${e(a.name)} · ${e(a.service)}</h3>${e(a.email)} · ${e(a.code)}</div>${["pending", "confirmed"].includes(a.status) ? `<button data-cancel="${a.id}">Cancelar</button>` : ""}</div>`,
          )
          .join("") || "<p>Sin citas para esta fecha.</p>";
    };
    $("#filter").onchange = draw;
    $("#today").onclick = () => {
      $("#date").value = dateCO();
      draw();
    };
    $("#all").onclick = () => {
      $("#date").value = "";
      draw();
    };
    $("#date").onchange = draw;
    $("#today").click();
    setInterval(async () => {
      if (!document.hidden) {
        try {
          data = await api("admin");
          draw();
        } catch {
          $("#active").textContent = "Actualización interrumpida. Recarga.";
        }
      }
    }, 10000);
  } else if (page === "Socios") {
    work.innerHTML = `<label>Buscar por nombre o código de socio<input type="search" id="find"></label><div id="list"></div>`;
    $("#find").oninput = () => {
      const term = $("#find").value.toLowerCase().trim();
      $("#list").innerHTML =
        data.members
          .filter((m) => (m.name + " " + m.code).toLowerCase().includes(term))
          .map(
            (m) =>
              `<div class="slotrow"><div><h3>${e(m.name)}</h3>${m.code} · ${m.balance}/${c.goal} sellos</div><button data-member="${m.id}" ${m.balance < c.goal ? "disabled" : ""}>Canjear</button></div>`,
          )
          .join("") || "<p>Sin coincidencias.</p>";
    };
    $("#find").oninput();
    work.onclick = async (ev) => {
      const m = data.members.find((m) => m.id === ev.target.dataset.member);
      if (!m) return;
      modal(
        `<h2>Canjear premio</h2><p>Verifica el código ${m.code} de ${e(m.name)}. Se descontarán ${c.goal} sellos por ${e(c.reward)}.</p><form><button type="submit">Confirmar entrega</button></form>`,
      );
      const request = crypto.randomUUID();
      submit($("dialog form"), async () => {
        await api("redeem", {
          id: m.id,
          balance: m.balance,
          revision: state.revision,
          request,
        });
        dialog.close();
        location.reload();
      });
    };
  } else {
    work.innerHTML =
      `<button id="export" ${data.events.length ? "" : "disabled"}>Descargar CSV</button><p>Hasta 1000 movimientos recientes</p>` +
      data.events
        .map(
          (a) =>
            `<div class="slotrow"><div>${e(a.name)} · ${e(a.kind)}<p>${when(a.created)} · ${a.code}</p></div><b>${a.delta > 0 ? "+" : ""}${a.delta} → ${a.balance}</b></div>`,
        )
        .join("");
    $("#export").onclick = () => exportCSV(data.events);
  }
}
function editor(work, c, api, state, submit, say) {
  const model = structuredClone(c);
  const field = (k, label, type = "text", obj = model) =>
    `<label>${label}${Array.isArray(type) ? `<select name="${k}">${type.map((x) => `<option value="${x}" ${obj[k] === x ? "selected" : ""}>${e({ black: "Negro", steel: "Acero", carbon: "Carbón", modern: "Moderna", classic: "Clásica", light: "Luz", mist: "Niebla", still: "Fijo", paper: "Papel", plain: "Liso", shield: "Escudo", mark: "Isotipo", scissors: "Tijeras", razor: "Navaja", brush: "Brocha", spray: "Atomizador", chair: "Silla", stamp: "Sello" }[x] || x)}</option>`).join("")}</select>` : type === "area" ? `<textarea name="${k}">${e(obj[k])}</textarea>` : `<input name="${k}" type="${type}" value="${e(obj[k])}">`}</label>`;
  const group = (name, html, open = false) =>
    `<details ${open ? "open" : ""}><summary>${name}</summary>${html}</details>`;
  work.innerHTML = `<div class="split designer"><form id="editor">
 ${group("Marca y textos", field("name", "Nombre") + field("headline", "Título") + field("tagline", "Eslogan") + field("about", "Historia", "area") + field("variant", "Logo visible", ["shield", "mark"]) + ["logo", "symbol"].map((k) => `<label>${k === "logo" ? "Escudo" : "Isotipo"} · imagen de hasta 120 KB<input type="file" data-image="${k}" accept="image/png,image/jpeg,image/webp"></label><button type="button" data-clear="${k}">Restaurar original</button>`).join(""), true)}
 ${group("Servicios y precios", '<div id="catalog"></div><button type="button" id="add">Añadir servicio</button>')}
 ${group("Agenda y descansos", days.map((d, i) => `<div class="hours" data-day="${i}"><b>${d}</b><input type="time" aria-label="Inicio" value="${c.hours[i].slice(0, 5)}"><input type="time" aria-label="Fin" value="${c.hours[i].slice(6)}"><button type="button" data-off="${i}">Cerrar</button></div>`).join("") + '<label>Días bloqueados, separados por coma (AAAA-MM-DD)<textarea id="blocks">' + c.blocked.join(", ") + "</textarea></label><p>Los cambios afectan las reservas nuevas. Revisa las ya confirmadas.</p>")}
 ${group("Apariencia y secciones", field("theme", "Contraste", ["carbon", "black", "steel"]) + field("font", "Letra", ["editorial", "classic", "modern"]) + field("radius", "Radio 0–35", "number") + field("columns", "Columnas 1–4", "number") + field("effect", "Fondo", ["light", "mist", "still"]) + field("brightness", "Luminosidad 30–120", "number") + '<div id="order"></div>')}
 ${group("Tarjeta y premio", field("card", "Fondo", "color") + field("ink", "Texto", "color") + field("edge", "Borde", "color") + field("texture", "Textura", ["metal", "paper", "plain"]) + field("goal", "Meta 1–30", "number") + field("reward", "Premio · p. ej. 50% de descuento") + field("message", "Mensaje con {{nombre}} y {{sellos}}", "area") + `<label class="check"><input type="checkbox" name="invite" ${c.invite ? "checked" : ""}>Bonificar referidos</label><p>El cambio aplica a saldos actuales. Respeta los beneficios ya prometidos.</p>`)}
 ${group("Contacto y documentos", field("responsible", "Responsable") + field("location", "Dirección") + field("contact", "Correo de atención", "email") + field("phone", "Teléfono") + field("privacy", "Información adicional de privacidad", "area") + field("terms", "Condiciones adicionales", "area") + field("cookies", "Tratamiento adicional", "area"))}
 <button class="light" type="submit">Guardar cambios</button></form><div id="preview"></div></div>`;
  const form = $("#editor");
  function preview() {
    style(model);
    $("#preview").innerHTML =
      `<div class="mini">${logo(model, model.variant === "mark")}<h2>${e(model.headline)}</h2>${e(model.tagline)}</div>${card({ ...model, goal: Math.max(1, Math.min(30, model.goal)) }, { name: "Vista previa", balance: 1 })}<p>${model.sections.filter((x) => !model.hidden.includes(x)).join(" · ")}</p>`;
  }
  function catalog() {
    $("#catalog").innerHTML = model.services
      .map(
        (x, i) =>
          `<fieldset data-index="${i}">${field("name", "Servicio", "text", x) + field("detail", "Descripción", "text", x) + field("duration", "Minutos · múltiplo de 15", "number", x) + field("price", "Precio COP", "number", x) + field("icon", "Ilustración", icons, x)}<button type="button" data-remove="${i}">Eliminar</button></fieldset>`,
      )
      .join("");
  }
  function order() {
    $("#order").innerHTML = model.sections
      .map(
        (k, i) =>
          `<div class="row"><label class="check"><input type="checkbox" data-show="${k}" ${model.hidden.includes(k) ? "" : "checked"}>${k}</label><button type="button" data-up="${i}" ${i ? "" : "disabled"}>↑ Subir</button></div>`,
      )
      .join("");
  }
  catalog();
  order();
  preview();
  form.oninput = (ev) => {
    const t = ev.target,
      group = t.closest("fieldset"),
      k = t.name;
    if (group)
      model.services[group.dataset.index][k] =
        t.type === "number" ? +t.value : t.value;
    else if (k)
      model[k] =
        t.type === "number"
          ? +t.value
          : t.type === "checkbox"
            ? t.checked
            : t.value;
    if (t.dataset.show) {
      const x = t.dataset.show;
      model.hidden = t.checked
        ? model.hidden.filter((y) => y !== x)
        : [...model.hidden, x];
    }
    preview();
  };
  form.onchange = (ev) => {
    const t = ev.target,
      k = t.dataset.image;
    if (!k || !t.files.length) return;
    if (t.files[0].size > 120000) {
      say("Máximo 120 KB");
      t.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      model[k] = reader.result;
      preview();
    };
    reader.readAsDataURL(t.files[0]);
  };
  form.onclick = (ev) => {
    const t = ev.target,
      d = t.dataset;
    if (t.id === "add") {
      model.services.push({ ...defaultsForService(), id: crypto.randomUUID() });
      catalog();
    }
    if (d.remove !== undefined && model.services.length > 1) {
      model.services.splice(+d.remove, 1);
      catalog();
    }
    if (d.up) {
      const a = model.sections,
        i = +d.up;
      [a[i], a[i - 1]] = [a[i - 1], a[i]];
      order();
    }
    if (d.clear) model[d.clear] = "";
    if (d.off !== undefined)
      t.closest(".hours")
        .querySelectorAll("input")
        .forEach((el) => (el.value = ""));
    preview();
  };
  submit(form, async () => {
    model.blocked = $("#blocks")
      .value.split(",")
      .map((x) => x.trim())
      .filter(Boolean);
    model.hours = Array.from(form.querySelectorAll(".hours"), (el) =>
      Array.from(el.querySelectorAll("input"), (x) => x.value)
        .join("-")
        .replace(/^-$|^ $/, ""),
    );
    await api("save", { config: model, revision: state.revision });
    location.reload();
  });
}
function defaultsForService() {
  return {
    name: "Nuevo servicio",
    detail: "",
    price: 0,
    duration: 30,
    icon: "chair",
  };
}
