import { esc as e } from "./art.js";
import { days } from "./defaults.js";
import { poster } from "./posters.js";
export { team } from "./posters.js";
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
async function photo(file) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 12000000)
    throw Error("Usa JPG, PNG o WebP de hasta 12 MB.");
  const img = await createImageBitmap(file);
  const box = document.createElement("canvas");
  for (const width of [760, 600, 440]) {
    const w = Math.min(width, img.width),
      h = Math.min(
        Math.round(w * 1.44),
        Math.round((img.height * w) / img.width),
      );
    box.width = w;
    box.height = h;
    box
      .getContext("2d")
      .drawImage(img, 0, 0, img.width, (h * img.width) / w, 0, 0, w, h);
    for (const q of [0.9, 0.76, 0.6]) {
      const data = box.toDataURL("image/webp", q);
      if (data.length < 170000) {
        img.close();
        return data;
      }
    }
  }
  img.close();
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
 <div class="poster proof">${poster(b, list.indexOf(b))}</div>
 <label>Nombre público<input maxlength="50" data-name value="${e(b.name)}"></label>
 <label>Foto vertical · PNG transparente recomendado<input type="file" accept="image/png,image/jpeg,image/webp"></label>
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
    get("[data-name]").oninput = (ev) => {
      get("summary b").textContent = b.name = ev.target.value;
      get(".proof").innerHTML = poster(b, list.indexOf(b));
    };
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
      get(".proof").innerHTML = poster(b, list.indexOf(b));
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
