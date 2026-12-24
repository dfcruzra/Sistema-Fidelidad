export const defaults = {
  name: "Barber Gasca",
  logo: "",
  symbol: "",
  variant: "shield",
  headline: "El arte del corte.",
  tagline: "Un corte a la medida de tu rostro, tu pelo y tu rutina.",
  about:
    "Antes de cortar, escuchamos. Definimos el largo, trabajamos las transiciones y afinamos el contorno a navaja.",
  location: "",
  contact: "",
  phone: "",
  responsible: "",
  services: [
    {
      id: "clasico",
      name: "Corte clásico",
      price: 30000,
      duration: 45,
      icon: "scissors",
      detail: "Tijera y máquina, lavado y peinado.",
    },
    {
      id: "barba",
      name: "Ritual de barba",
      price: 20000,
      duration: 30,
      icon: "razor",
      detail: "Toalla tibia, perfilado y bálsamo.",
    },
    {
      id: "completo",
      name: "Corte y barba",
      price: 45000,
      duration: 75,
      icon: "brush",
      detail: "Corte completo y contornos a navaja.",
    },
  ],
  hours: [
    "",
    "09:00-19:00",
    "09:00-19:00",
    "09:00-19:00",
    "09:00-19:00",
    "09:00-19:00",
    "09:00-17:00",
  ],
  blocked: [],
  barbers: [1, 2, 3].map((n) => ({
    id: "b" + n,
    name: "Barbero " + n,
    photo: "",
    hours: null,
    blocked: [],
    active: true,
  })),
  theme: "carbon",
  font: "editorial",
  radius: 12,
  columns: 3,
  effect: "light",
  brightness: 85,
  sections: ["servicios", "oficio", "club", "visita"],
  hidden: [],
  card: "#19191b",
  ink: "#f4eddb",
  edge: "#d2aa6a",
  texture: "metal",
  goal: 10,
  reward: "Corte gratis",
  message: "Gracias por volver, {{nombre}}. Ya llevas {{sellos}} sellos.",
  invite: true,
  privacy: "",
  terms: "",
  cookies: "",
};
export const days = [
  "Domingo",
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
];
export const icons = ["scissors", "razor", "brush", "spray", "chair", "stamp"];
export const dateCO = (ms = Date.now()) =>
  new Date(ms - 18000000).toISOString().slice(0, 10);
export const money = (n) =>
  new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(n);

export function shift(c, b, i) {
  const shop = c.hours[i],
    hours = b.hours?.[i] ?? shop;
  if (!shop || !hours) return "";
  const start = [shop.slice(0, 5), hours.slice(0, 5)].sort()[1];
  const end = [shop.slice(6), hours.slice(6)].sort()[0];
  return start < end ? start + "-" + end : "";
}
