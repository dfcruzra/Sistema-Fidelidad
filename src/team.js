import { esc as e } from "./art.js";
import { days, shift } from "./defaults.js";
export function portrait(b) {
  return b?.photo
    ? `<img class="portrait" src="${e(b.photo)}" alt="">`
    : `<span class="portrait" aria-hidden="true">${e(
        b?.name
          .split(" ")
          .map((x) => x[0])
          .join("")
          .slice(0, 2) || "BG",
      )}</span>`;
}
export function team(c) {
  return `<div class="team">${c.barbers
    .filter((b) => b.active)
    .map(
      (b) =>
        `<article><h3>${portrait(b)}${e(b.name)}</h3><details><summary>Horario semanal</summary>${[1, 2, 3, 4, 5, 6, 0].map((i) => `<div class="slotrow">${days[i]}<span>${shift(c, b, i) || "Descanso"}</span></div>`).join("")}</details><button data-book="" data-person="${b.id}">Ver disponibilidad ↗</button></article>`,
    )
    .join("")}</div>`;
}
async function photo(file) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 12000000)
    throw Error("Usa JPG, PNG o WebP de hasta 12 MB.");
  const img = await createImageBitmap(file);
  const box = document.createElement("canvas"),
    s = Math.min(img.width, img.height);
  box.width = box.height = 320;
  box
    .getContext("2d")
    .drawImage(
      img,
      (img.width - s) / 2,
      (img.height - s) / 2,
      s,
      s,
      0,
      0,
      320,
      320,
    );
  img.close();
  for (const q of [0.88, 0.72, 0.5]) {
    const data = box.toDataURL("image/jpeg", q);
    if (data.length < 170000) return data;
  }
  throw Error("Prueba con una imagen más sencilla.");
}
export function roster(work, c, api, state, submit, say) {
  const model = structuredClone(c),
    list = model.barbers;
  work.innerHTML =
    '<form id="roster"><h2>Barberos</h2><p>Los turnos se limitan al horario del local. Desactivar un perfil impide nuevas reservas y conserva su historial.</p><div id="people"></div><button type="button" id="hire">Añadir barbero</button> <button type="submit" class="light">Guardar equipo</button></form>';
  const form = work.querySelector("form"),
    people = form.querySelector("#people");
  let uploading = 0;
  function append(b, open = false) {
    const el = document.createElement("details");
    el.open = open;
    el.innerHTML = `<summary>${portrait(b)} <b>${e(b.name)}</b></summary>
 <label>Nombre público<input maxlength="50" data-name value="${e(b.name)}"></label>
 <label>Foto · recorte cuadrado<input type="file" accept="image/png,image/jpeg,image/webp"></label>
 <button type="button" data-clear>Quitar foto</button>
 <label class="check"><input type="checkbox" data-active ${b.active ? "checked" : ""}>Aceptar reservas</label>
 <label class="check"><input type="checkbox" data-common ${!b.hours ? "checked" : ""}>Usar horario del local</label>
 <div data-week ${b.hours ? "" : "hidden"}>${[1, 2, 3, 4, 5, 6, 0]
   .map((i) => {
     const h = (b.hours || c.hours)[i];
     return `<div class="hours" data-index="${i}"><b>${days[i]}</b><input type="time" aria-label="Desde ${days[i]}" value="${h.slice(0, 5)}"><input type="time" aria-label="Hasta ${days[i]}" value="${h.slice(6)}"><button type="button">Descanso</button></div>`;
   })
   .join("")}</div>
 <label>Fechas libres · AAAA-MM-DD, separadas por coma<textarea>${b.blocked.join(", ")}</textarea></label>`;
    const get = (s) => el.querySelector(s);
    get("[data-common]").onchange = (ev) =>
      (get("[data-week]").hidden = ev.target.checked);
    get("[data-name]").oninput = (ev) =>
      (get("summary b").textContent = ev.target.value);
    el.querySelectorAll(".hours button").forEach(
      (btn) =>
        (btn.onclick = () =>
          btn.parentNode
            .querySelectorAll("input")
            .forEach((x) => (x.value = ""))),
    );
    const picker = get("[type=file]");
    function setPhoto(value) {
      b.photo = value;
      get(".portrait").outerHTML = portrait(b);
    }
    get("[data-clear]").onclick = () => {
      picker.value = "";
      setPhoto("");
    };
    picker.onchange = async () => {
      if (!picker.files.length) return;
      uploading++;
      picker.disabled = get("[data-clear]").disabled = true;
      try {
        setPhoto(await photo(picker.files[0]));
      } catch (err) {
        say(err.message);
      } finally {
        uploading--;
        picker.disabled = get("[data-clear]").disabled = false;
      }
    };
    people.append(el);
  }
  list.forEach((b) => append(b));
  form.querySelector("#hire").onclick = () => {
    if (list.length >= 10) return say("Máximo diez perfiles.");
    const b = {
      id: crypto.randomUUID(),
      name: "Barbero " + (list.length + 1),
      photo: "",
      hours: null,
      active: true,
      blocked: [],
    };
    list.push(b);
    append(b, true);
  };
  submit(form, async () => {
    if (uploading) throw Error("Espera a que se prepare la foto.");
    Array.from(people.children).forEach((el, i) => {
      const b = list[i],
        get = (s) => el.querySelector(s);
      b.name = get("[data-name]").value.trim();
      b.active = get("[data-active]").checked;
      b.blocked = get("textarea")
        .value.split(",")
        .map((x) => x.trim())
        .filter(Boolean);
      b.hours = null;
      if (!get("[data-common]").checked) {
        b.hours = Array(7).fill("");
        el.querySelectorAll(".hours").forEach((row) => {
          const [a, z] = Array.from(
            row.querySelectorAll("input"),
            (x) => x.value,
          );
          if (!a && !z) return;
          if (!a || !z || a >= z)
            throw Error(
              "Revisa el turno de " + b.name + " · " + days[row.dataset.index],
            );
          b.hours[row.dataset.index] = a + "-" + z;
        });
      }
    });
    const result = await api("save", {
      config: model,
      revision: state.revision,
    });
    state.revision = result.revision;
    say("Equipo guardado");
  });
}
