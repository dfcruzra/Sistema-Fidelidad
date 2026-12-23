const $ = (s) => document.querySelector(s),
  main = $("main"),
  [, route, id] = location.pathname.split("/"),
  params = new URLSearchParams(location.search);
const esc = (v) =>
  String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
let s = id,
  b,
  key = "",
  stream,
  timer,
  section = "Caja",
  last;
function toast(msg) {
  let el = $("[role=alert]");
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => (el.hidden = true), 4200);
}
window.onunhandledrejection = (e) => toast(e.reason.message);
async function api(path, data) {
  let file = data instanceof File;
  let r = await fetch("/api/" + path, {
    method: data ? "POST" : "GET",
    headers: {
      "X-Key": key,
      ...(file ? {} : { "Content-Type": "application/json" }),
    },
    body: file ? data : JSON.stringify(data),
  });
  let json = await r.json().catch(() => ({}));
  if (!r.ok) throw Error(json.detail || "Operación fallida · " + r.status);
  return json;
}
function header(sub) {
  return `<header><img src="/art/${s}/logo" alt=""><div><small>${sub}</small><b>${esc(b.negocio)}</b></div></header>`;
}
function card(c) {
  let n = c?.sellos ?? 0;
  return `<article style="--bg:${b.fondo};--fg:${b.texto};--ac:${b.acento}"><img class="cover" src="/art/${s}/strip" alt=""><div class="row"><b>${esc(c?.nombre || b.negocio)}</b><strong style="text-align:right">${n}/${b.meta}</strong></div><div class="stamps">${Array.from({ length: b.meta }, (_, i) => (i < n ? '<i class="done">✓</i>' : "<i>" + (i + 1) + "</i>")).join("")}</div>${n >= b.meta ? "Premio disponible · " : ""}${esc(b.reward)}${c ? `<div class="qr"><img alt="QR de caja" src="/barcode/${id}"><code>${esc(c.code)}</code></div>` : ""}</article>`;
}
function landing() {
  main.innerHTML =
    header("CLUB DE VISITAS") +
    "<h1>Tu próxima visita suma.</h1>" +
    card() +
    `<section>${params.get("ref") ? "<p>En tu primera visita, tú y quien te invitó reciben un sello extra.</p>" : ""}<form><label>Nombre<input required name="nombre" autocomplete="given-name" minlength="2" maxlength="60"></label><details><summary>Datos de contacto (opcional)</summary><label>Teléfono<input type="tel" name="telefono"></label><label>Correo<input type="email" name="email"></label></details><small>El negocio guardará estos datos y tus visitas para gestionar tu tarjeta y sus recordatorios.</small><br><button>Crear mi tarjeta →</button></form></section>`;
  $("form").onsubmit = async (e) => {
    e.preventDefault();
    $("button").disabled = true;
    try {
      let c = await api("join/" + s, {
        ...Object.fromEntries(new FormData(e.target)),
        ref: params.get("ref") || "",
      });
      location.replace("/tarjeta/" + c.owner + "?new=1");
    } finally {
      $("button").disabled = false;
    }
  };
}
async function holder() {
  const c = await api("card/" + id);
  if (last === c.version) return;
  s = c.shop;
  b = await api("shop/" + s);
  last = c.version;
  let platform = /Android/i.test(navigator.userAgent)
    ? "google"
    : /iPhone|iPad|iPod/.test(navigator.userAgent)
      ? "apple"
      : "";
  let btn = (p) =>
    `<a class="btn" href="/wallet/${p}/${id}">${b[p] == "mock" ? "Simular" : "Agregar a"} ${p === "apple" ? "Apple" : "Google"} Wallet</a>`;
  main.innerHTML =
    header("MI TARJETA") +
    (params.has("demo")
      ? '<p class="pill">Simulación web · Sin instalación nativa</p>'
      : "") +
    (c.aviso ? "<section>" + esc(c.aviso) + "</section>" : "") +
    card(c) +
    (platform ? btn(platform) : btn("apple") + btn("google")) +
    `<section><h2>Invita y suma</h2><p>Ambos ganan un sello extra en la primera visita de tu invitado.</p><input readonly value="${esc(c.invite)}"><button class="soft">Copiar invitación</button></section><small>Guarda esta página como favorita. Tu enlace de tarjeta es privado.</small>`;
  $("button").onclick = async () => {
    $("input").select();
    await navigator.clipboard.writeText(c.invite);
    toast("Enlace copiado");
  };
  if (platform && params.has("new") && b[platform] === "live") {
    params.delete("new");
    history.replaceState({}, "", location.pathname);
    location.assign("/wallet/" + platform + "/" + id);
  }
}
function stop() {
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  if ($("video")) $("video").hidden = true;
}
window.addEventListener("pagehide", stop);
async function camera() {
  stop();
  const v = $("video"),
    canvas = document.createElement("canvas"),
    ctx = canvas.getContext("2d", { willReadFrequently: true });
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: "environment" } },
    });
    if (!v.isConnected) return stop();
    v.srcObject = stream;
    v.hidden = false;
    await v.play();
  } catch {
    stop();
    return toast("Habilite la cámara por HTTPS o escriba el código");
  }
  function frame() {
    if (!stream || !v.isConnected) return;
    canvas.width = 640;
    canvas.height = Math.round((640 * v.videoHeight) / v.videoWidth);
    ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
    const result = jsQR(
      ctx.getImageData(0, 0, canvas.width, canvas.height).data,
      canvas.width,
      canvas.height,
    );
    if (result) {
      stop();
      $("#code").value = result.data;
      lookup();
    } else setTimeout(frame, 140);
  }
  frame();
}
async function lookup() {
  stop();
  $("#result").innerHTML = "";
  const code = $("#code").value.trim();
  let c = await api("caja/" + s, { action: "ver", code });
  function render() {
    $("#result").innerHTML =
      `<hr><h2>${esc(c.nombre)} · ${c.sellos}/${c.meta}</h2><p>${c.disponible ? "Disponible · " : ""}${esc(c.premio)}</p><button id="visita">+1 sello por visita</button><button class="lime" id="canje" ${c.disponible ? "" : "disabled"}>Canjear premio</button>`;
    for (let action of ["visita", "canje"])
      $("#" + action).onclick = async (e) => {
        if (
          action == "canje" &&
          !confirm("¿Confirmar el canje de " + c.premio + "?")
        )
          return;
        const rid =
          crypto.randomUUID?.() ||
          "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (x) =>
            (
              x ^
              (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (x / 4)))
            ).toString(16),
          );
        $("#result").innerHTML = "";
        c = await api("caja/" + s, {
          action,
          code,
          version: c.version,
          requestId: rid,
        });
        if (section == "Caja" && $("#code")?.value.trim() === code) render();
        toast(action == "visita" ? "Visita registrada" : "Canje registrado");
      };
  }
  if ($("#code")?.value.trim() === code) render();
}
function editor() {
  const names = {
    negocio: "Nombre del negocio",
    fondo: "Fondo",
    texto: "Texto",
    acento: "Acento",
    meta: "Sellos para el premio",
    tipo: "Tipo de premio",
    porcentaje: "Descuento (%)",
    premio: "Premio personalizado",
    lat: "Latitud",
    lng: "Longitud",
    radio: "Radio sugerido (m)",
    dias: "Días desde la última visita",
    aviso: "Recordatorio",
    cerca: "Mensaje cercano de Apple",
  };
  const numeric = ["meta", "porcentaje", "lat", "lng", "radio", "dias"];
  let fields = Object.entries(names)
    .map(([k, label]) => {
      let type = numeric.includes(k)
        ? "number"
        : ["fondo", "texto", "acento"].includes(k)
          ? "color"
          : "text";
      let input =
        k == "tipo"
          ? '<select name="tipo"><option value="corte_gratis">Corte gratis</option><option value="descuento_porcentaje">Descuento</option><option value="libre">Texto libre</option></select>'
          : ["aviso", "cerca"].includes(k)
            ? `<textarea name="${k}">${esc(b[k])}</textarea>`
            : `<input name="${k}" type="${type}" step="any" value="${esc(b[k])}">`;
      return "<label>" + label + input + "</label>";
    })
    .join("");
  $("#workspace").innerHTML =
    `<div class="grid"><section><form>${fields}<small>{{nombre}} · {{negocio}} · {{sellos}} · {{dias}}</small><hr><label>Logo cuadrado<input type="file" id="logo" accept="image/png,image/jpeg,image/webp"></label><label>Cabecera 1125 × 432<input type="file" id="strip" accept="image/png,image/jpeg,image/webp"></label><small>Máximo 2,9 MB por imagen. La regla se aplica al saldo vigente de todos los clientes.</small><button>Guardar cambios</button></form></section><div><div class="sticky"><div id="preview"></div><small>Vista web · La presentación nativa depende de cada Wallet.</small></div></div></div>`;
  const form = $("form");
  form.elements.tipo.value = b.tipo;
  function data() {
    let obj = Object.fromEntries(new FormData(form));
    for (let k of numeric) obj[k] = obj[k] === "" ? null : Number(obj[k]);
    return obj;
  }
  form.oninput = () => {
    let prev = b;
    b = data();
    b.meta = Math.max(1, Math.min(30, b.meta));
    b.reward =
      b.tipo == "libre"
        ? b.premio
        : b.tipo == "corte_gratis"
          ? "Corte gratis"
          : b.porcentaje + "% de descuento";
    $("#preview").innerHTML = card();
    b = prev;
  };
  form.oninput();
  form.onsubmit = async (e) => {
    e.preventDefault();
    form.querySelector("button").disabled = true;
    try {
      await api("admin/" + s, data());
      for (let k of ["logo", "strip"]) {
        let f = $("#" + k).files[0];
        if (f) await api("art/" + s + "/" + k, f);
      }
      await panel();
      toast("Diseño guardado");
    } finally {
      form.querySelector("button").disabled = false;
    }
  };
}
async function panel() {
  stop();
  let info = await api("admin/" + s);
  b = await api("shop/" + s);
  main.className = "panel";
  main.innerHTML =
    header(info.cards + " TARJETAS") +
    "<nav>" +
    [
      "Caja",
      "QR",
      "Historial",
      ...(info.role == "admin" ? ["Editor"] : []),
      "Salir",
    ]
      .map(
        (x) => `<button class="${section == x ? "active" : ""}">${x}</button>`,
      )
      .join("") +
    '</nav><div id="workspace"></div>';
  document.querySelectorAll("nav button").forEach(
    (btn) =>
      (btn.onclick = () => {
        section = btn.textContent;
        if (section == "Salir") return location.reload();
        panel();
      }),
  );
  let w = $("#workspace");
  if (section == "Caja") {
    w.innerHTML = `<div class="grid"><section><h2>Registrar visita</h2><video hidden muted playsinline></video><button id="camera">Escanear QR</button><hr><form><label>Código de la tarjeta<input id="code" required autocomplete="off"></label><button class="soft">Consultar saldo</button></form><div id="result"></div></section><div>${card()}<small>Confirme la visita antes de sumar el sello.</small></div></div>`;
    $("#camera").onclick = camera;
    $("#code").oninput = () => ($("#result").innerHTML = "");
    $("form").onsubmit = (e) => {
      e.preventDefault();
      lookup();
    };
  } else if (section == "QR") {
    w.innerHTML = `<section class="qr"><h2>Escanea y únete al club</h2><img alt="QR de alta" src="/qr/${s}.png"><a href="${esc(b.url)}">${esc(b.url)}</a><br><br><a download href="/qr/${s}.png">Descargar PNG</a> · <a download href="/qr/${s}.svg">Descargar SVG</a></section>`;
  } else if (section == "Historial") {
    w.innerHTML =
      "<section><h2>Últimos movimientos</h2><small>Sincronizaciones pendientes (hasta 50) · " +
      info.jobs.length +
      "</small>" +
      info.jobs
        .map((j) => esc(j.platform + " " + (j.error || "en cola")))
        .join(" · ") +
      info.events
        .map(
          (e) =>
            `<hr><b>${esc(e.name)} · ${esc(e.kind)} (${e.delta > 0 ? "+" : ""}${e.delta}) → ${e.total}</b><small>${new Date(e.at * 1000).toLocaleString("es-CO")} · ${esc(e.actor)}</small>${esc(e.note)}`,
        )
        .join("") +
      "</section>";
  } else editor();
}
async function start() {
  if (route === "tarjeta") {
    await holder();
    setInterval(() => {
      if (!document.hidden) holder();
    }, 10000);
    return;
  }
  if (!route) {
    main.innerHTML =
      "<h1>Club de visitas</h1><p>Abre el enlace de tu negocio o escanea el QR del mostrador.</p>";
    return;
  }
  b = await api("shop/" + s);
  if (route === "alta") return landing();
  main.innerHTML =
    header("ACCESO DEL EQUIPO") +
    '<section><form><label>Clave de administración o caja<input required type="password" autocomplete="current-password"></label><button>Entrar</button></form></section>';
  $("form").onsubmit = (e) => {
    e.preventDefault();
    key = $("input").value;
    panel();
  };
}
start();
