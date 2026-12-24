import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { defaults } from "../src/defaults.js";
import { roster, team } from "../src/team.js";
import { card } from "../src/art.js";
import { settings } from "../server/settings.js";

test("editor, horarios propios, perfiles inactivos y dos caras", async () => {
  const dom = new JSDOM("<main></main>");
  global.document = dom.window.document;
  const work = document.querySelector("main");
  let save, result;
  roster(
    work,
    defaults,
    async (_, data) => {
      result = settings.parse(data.config);
      return { revision: 2 };
    },
    { revision: 1 },
    (_, callback) => (save = callback),
    () => {},
  );
  const people = work.querySelectorAll("details");
  assert.equal(people.length, 3);
  people[0].querySelector("[data-name]").value = "Felipe";
  people[1].querySelector("[data-common]").click();
  people[1].querySelector(".hours button").click();
  people[2].querySelector("[data-active]").click();
  await save();
  assert.equal(result.barbers[1].hours[1], "");
  work.innerHTML = team(result) + card(defaults);
  assert.equal(work.querySelectorAll("[data-book]").length, 2);
  assert.match(work.textContent, /Felipe/);
  assert.equal(work.querySelectorAll(".face").length, 2);
  assert.equal(work.querySelectorAll(".coins i").length, 10);
  dom.window.close();
  delete global.document;
});
