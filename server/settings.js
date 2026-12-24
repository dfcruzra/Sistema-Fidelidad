import { z } from "zod";
import { defaults, icons } from "../src/defaults.js";
const txt = (n = 250, min = 0) => z.string().trim().min(min).max(n);
const hex = z.string().regex(/^#[0-9a-f]{6}$/i);
const picture = z.union([
  z.literal(""),
  z
    .string()
    .max(180000)
    .regex(/^data:image\/(?:png|webp|jpeg);base64,[A-Za-z0-9+/]+=*$/),
]);
export const day = z.iso.date();
const unique = (a) => new Set(a).size === a.length;
const sections = z.array(z.enum(defaults.sections)).refine(unique);
const week = z
  .array(
    z
      .string()
      .regex(/^$|^(?:[01]\d|2[0-3]):[0-5]\d-(?:[01]\d|2[0-3]):[0-5]\d$/)
      .refine((h) => !h || h.slice(0, 5) < h.slice(6)),
  )
  .length(7);
export const settings = z.strictObject({
  name: txt(50, 2),
  logo: picture,
  symbol: picture,
  variant: z.enum(["shield", "mark"]),
  headline: txt(70, 2),
  tagline: txt(200, 2),
  about: txt(900),
  location: txt(200),
  contact: z.union([z.literal(""), z.email()]),
  phone: txt(30),
  responsible: txt(120),
  services: z
    .array(
      z.strictObject({
        id: z.string().regex(/^[a-z0-9-]{1,40}$/),
        name: txt(70, 2),
        icon: z.enum(icons),
        detail: txt(220),
        price: z.int().min(0).max(10000000),
        duration: z.int().min(15).max(300).multipleOf(15),
      }),
    )
    .min(1)
    .max(20)
    .refine((a) => unique(a.map((x) => x.id))),
  hours: week,
  barbers: z
    .array(
      z.strictObject({
        id: z.string().regex(/^[a-z0-9-]{1,40}$/),
        name: txt(50, 2),
        photo: picture,
        active: z.boolean(),
        hours: week.nullable(),
        blocked: z.array(day).max(365),
      }),
    )
    .min(1)
    .max(10)
    .refine((a) => unique(a.map((b) => b.id))),
  blocked: z.array(day).max(365),
  theme: z.enum(["carbon", "black", "steel"]),
  font: z.enum(["editorial", "classic", "modern"]),
  radius: z.int().min(0).max(35),
  columns: z.int().min(1).max(4),
  brightness: z.int().min(30).max(120),
  effect: z.enum(["light", "mist", "still"]),
  sections: sections.refine((a) => a.length === 4),
  hidden: sections,
  card: hex,
  ink: hex,
  edge: hex,
  texture: z.enum(["metal", "paper", "plain"]),
  goal: z.int().min(1).max(30),
  reward: txt(80, 2),
  message: txt(260, 1),
  invite: z.boolean(),
  privacy: txt(4000),
  terms: txt(4000),
  cookies: txt(4000),
});
