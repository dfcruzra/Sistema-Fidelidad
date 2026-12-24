const paths = {
  scissors:
    "M24 37 52 9Q54 14 32 32L12 52M40 37 12 9Q10 14 32 32L52 52M26 46a9 9 0 1 1-18 0 9 9 0 1 1 18 0M56 46a9 9 0 1 1-18 0 9 9 0 1 1 18 0M53 52q1 7 7 7",
  razor:
    "M11 49 42 6 55 14 28 43 18 43M10 49q-4 6 4 7l43-8-2-7zM26 38l21-26M16 50h1",
  brush:
    "M21 31 13 13Q32-1 51 13L43 31ZM21 31v6h22v-6M22 37q6 10-2 16v4h24v-4q-8-6-2-16M26 29l-4-13m9 11V10m6 19 4-14",
  spray:
    "M27 22h14v9q10 4 10 13v12H17V44q0-9 10-13zM30 22V12h8v10M26 12V7h17v5ZM19 9h-4M20 5 15 2M20 13l-5 3M23 44h21",
  chair:
    "M14 10h25v7H14zM18 17v6m16-6v6M10 23h31v17H14zM14 40h36v6H14zM44 31h10v9M21 31h22M31 46v10m-13 1h26m6-11 5 7h6",
  stamp:
    "M9 32a23 23 0 1 1 46 0 23 23 0 1 1-46 0M14 32a18 18 0 1 1 36 0 18 18 0 1 1-36 0M23 32l6 6 13-14",
  arrow: "M13 51 50 14M14 14h36v36",
  user: "M20 19a12 12 0 1 1 24 0 12 12 0 1 1-24 0M9 55c0-23 46-23 46 0",
  calendar: "M9 15h46v40H9zM8 26h48M20 9v11M44 9v11M19 36h7m7 0h7M19 45h7",
};
export const icon = (k) =>
  `<svg viewBox="0 0 64 64" class="ico" aria-hidden="true"><path d="${paths[k] || paths.stamp}"/></svg>`;
export const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export function logo(c, mini = false) {
  return `<img class="logo" src="${esc(mini ? c.symbol || "/isotipo.svg" : c.logo || "/escudo.svg")}" alt="">`;
}
export const style = (c, el = document.documentElement) => {
  el.dataset.theme = c.theme;
  el.dataset.font = c.font;
  for (const k of ["card", "edge", "ink", "columns", "radius", "brightness"])
    el.style.setProperty(
      "--" + k,
      c[k] + (k === "radius" ? "px" : k === "brightness" ? "%" : ""),
    );
};
export function card(c, u = {}, impact = false) {
  return `<article class="member ${c.texture} ${impact ? "impact" : ""}"><div class="row">${logo(c, c.variant === "mark")}<strong>${esc(c.name)}</strong><small>${u.balance || 0} / ${c.goal}</small></div><div class="coins" style="--cols:${Math.min(c.goal, c.goal > 15 ? 8 : 5)}">${Array.from({ length: c.goal }, (_, i) => `<i class="${i < (u.balance || 0) ? "done" : ""}">${i < (u.balance || 0) ? icon("stamp") : i + 1}</i>`).join("")}</div><div class="row"><span>${esc(u.name || "Club de fidelidad")}</span><b>${esc(c.reward)}</b></div></article>`;
}
export function craft() {
  const hair = Array.from(
    { length: 27 },
    (_, i) =>
      `<path d="M${339 + i * 1.5} 164q${i - 15} -30 ${Math.sin(i) * 12} -83" />`,
  ).join("");
  const blade = `<path d="M170 170Q107 103 59 143Q25 178 69 197Q113 212 134 178Q149 158 191 184L243 184Q376 192 484 158Q406 166 241 160Z" fill="url(#steel)" fill-rule="evenodd"/><ellipse cx="91" cy="169" rx="32" ry="21" fill="#121314" stroke="#bbb"/><path d="M235 178L452 164" stroke="white"/>`;
  return `<svg class="tools" aria-hidden="true" viewBox="0 0 600 340"><defs><linearGradient id="steel" x2=".1" y2="1"><stop stop-color="#444"/><stop offset=".4" stop-color="#fff"/><stop offset=".72" stop-color="#666"/><stop offset="1" stop-color="#eee"/></linearGradient></defs>
 <g stroke="#aaa" fill="none" stroke-width="1.25"><g id="tips">${hair}</g><g transform="translate(0 328) scale(1 -1)">${hair}</g></g>
 <g id="blades"><g id="topBlade" transform="rotate(-17 235 170)">${blade}</g><g id="lowBlade" transform="rotate(17 235 170)">${blade}</g><circle cx="235" cy="170" r="10" fill="url(#steel)" stroke="#222"/></g>
 <g id="bottle" opacity="0"><path d="M415 149h46v26q56 22 56 67v70H359v-70q0-45 56-67z" fill="url(#steel)"/><path d="M428 150V97h20v53" fill="#aaa"/><g id="pump" fill="url(#steel)"><rect x="390" y="64" width="88" height="47" rx="8"/><rect x="373" y="77" width="22" height="16"/></g><path d="M361 226h154v61H361z" fill="#171719"/><text x="438" y="266" fill="white" font-size="30" text-anchor="middle">BG</text></g><g fill="white">${Array.from({ length: 90 }, () => '<circle class="drop" cx="372" cy="96" r="1.3" opacity="0"/>').join("")}</g></svg>`;
}
