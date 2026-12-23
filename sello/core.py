import os, sqlite3, secrets, time, hashlib, re
from contextlib import contextmanager
from pathlib import Path
from urllib.parse import urlsplit
from dotenv import load_dotenv
from fastapi import HTTPException
from pydantic import BaseModel, Field, ConfigDict, model_validator
from typing import Literal

load_dotenv()
BASE = os.getenv("BASE_URL", "http://localhost:8000").rstrip("/")
DB = os.getenv("DB", "data/sello.db")
APPLE = os.getenv("APPLE_MODE", "mock")
GOOGLE = os.getenv("GOOGLE_MODE", "mock")
if APPLE not in ("live", "mock") or GOOGLE not in ("live", "mock"):
    raise ValueError("Modo inválido")
if (
    urlsplit(BASE).path
    or not urlsplit(BASE).hostname
    or urlsplit(BASE).scheme not in ("http", "https")
    or ("live" in (APPLE, GOOGLE) and not BASE.startswith("https://"))
):
    raise ValueError("BASE_URL debe ser un origen, con HTTPS para emisión real")


def now():
    return int(time.time())


def token():
    return secrets.token_urlsafe(24)


def digest(s):
    return hashlib.sha256(s.encode()).hexdigest()


def check(ok, msg="No encontrado", status=404):
    if not ok:
        raise HTTPException(status, msg)


class Model(BaseModel):
    model_config = ConfigDict(
        extra="forbid", str_strip_whitespace=True, str_max_length=400
    )


class Brand(Model):
    negocio: str = Field(default="Barbería Norte", min_length=2, max_length=40)
    fondo: str = Field(default="#163F36", pattern="^#[a-fA-F0-9]{6}$")
    texto: str = Field(default="#FFFFFF", pattern="^#[a-fA-F0-9]{6}$")
    acento: str = Field(default="#CEF477", pattern="^#[a-fA-F0-9]{6}$")
    meta: int = Field(default=10, ge=1, le=30)
    tipo: Literal["corte_gratis", "descuento_porcentaje", "libre"] = "corte_gratis"
    porcentaje: int = Field(default=50, ge=1, le=100)
    premio: str = Field(default="Servicio de cortesía", min_length=1, max_length=80)
    lat: float | None = Field(None, ge=-90, le=90)
    lng: float | None = Field(None, ge=-180, le=180)
    radio: int = Field(150, ge=1, le=10000)
    dias: int = Field(21, ge=1, le=365)
    aviso: str = Field(
        default="Estimado/a {{nombre}}, han pasado {{dias}} días desde su última visita a {{negocio}}. Será un gusto atenderle de nuevo. Lleva {{sellos}} sellos.",
        min_length=1,
    )
    cerca: str = Field(
        default="Está cerca de {{negocio}}. Recuerde presentar su tarjeta.",
        min_length=1,
    )

    @model_validator(mode="after")
    def coords(self):
        if (self.lat is None) != (self.lng is None):
            raise ValueError("Complete ambas coordenadas")
        return self

    @property
    def reward(self):
        return dict(
            corte_gratis="Corte gratis",
            descuento_porcentaje=f"{self.porcentaje}% de descuento",
            libre=self.premio,
        )[self.tipo]


@contextmanager
def tx():
    Path(DB).parent.mkdir(parents=True, exist_ok=True)
    d = sqlite3.connect(DB, timeout=10)
    d.row_factory = sqlite3.Row
    try:
        d.execute("pragma foreign_keys=ON")
        d.execute("BEGIN IMMEDIATE")
        yield d
        d.commit()
    finally:
        d.close()


def init():
    with tx() as d:
        d.executescript("""
 CREATE TABLE IF NOT EXISTS shops(slug TEXT PRIMARY KEY,admin TEXT,staff TEXT,config TEXT,logo BLOB,strip BLOB);
 CREATE TABLE IF NOT EXISTS cards(id TEXT PRIMARY KEY,shop TEXT REFERENCES shops,owner TEXT UNIQUE,auth TEXT,code TEXT UNIQUE,ref TEXT UNIQUE,parent TEXT REFERENCES cards,name TEXT,phone TEXT,email TEXT,balance INTEGER DEFAULT 0,last INTEGER,message TEXT DEFAULT '',version INTEGER,goog INTEGER DEFAULT 0,UNIQUE(shop,phone),UNIQUE(shop,email));
 CREATE TABLE IF NOT EXISTS events(n INTEGER PRIMARY KEY AUTOINCREMENT,card TEXT REFERENCES cards,at INTEGER,kind TEXT,delta INTEGER,total INTEGER,actor TEXT,note TEXT,request TEXT UNIQUE);
 CREATE TABLE IF NOT EXISTS devices(device TEXT,card TEXT REFERENCES cards,push TEXT,PRIMARY KEY(device,card));
 CREATE TABLE IF NOT EXISTS jobs(card TEXT REFERENCES cards,platform TEXT,version INTEGER,due INTEGER,tries INTEGER DEFAULT 0,error TEXT,PRIMARY KEY(card,platform));
 """)


def one(d, sql, *args):
    return d.execute(sql, args).fetchone()


def brand(d, s):
    row = one(d, "SELECT config FROM shops WHERE slug=?", s)
    check(row)
    return Brand.model_validate_json(row[0])


def card(d, i):
    return one(d, "SELECT * FROM cards WHERE id=?", i)


def render(template, c, b):
    fields = dict(nombre=c["name"], negocio=b.negocio, sellos=c["balance"], dias=b.dias)
    return re.sub(
        r"{{(nombre|negocio|sellos|dias)}}", lambda m: str(fields[m[1]]), template
    )


def event(d, i, kind, delta=0, actor="sistema", note="", req=None):
    c = card(d, i)
    total = c["balance"] + delta
    n = d.execute(
        "INSERT INTO events(card,at,kind,delta,total,actor,note,request) VALUES(?,?,?,?,?,?,?,?)",
        (i, now(), kind, delta, total, actor, note, req),
    ).lastrowid
    d.execute("UPDATE cards SET balance=?,version=? WHERE id=?", (total, n, i))
    for p in ("apple", "google"):
        if (p == "google" and c["goog"]) or (
            p == "apple" and one(d, "SELECT 1 FROM devices WHERE card=?", i)
        ):
            d.execute(
                "INSERT OR REPLACE INTO jobs(card,platform,version,due) VALUES(?,?,?,?)",
                (i, p, n, now()),
            )


def reminders(clock):
    with tx() as d:
        count = 0
        for row in d.execute("SELECT slug FROM shops").fetchall():
            b = brand(d, row[0])
            for c in d.execute(
                "SELECT * FROM cards WHERE shop=? AND last<=? AND message=''",
                (row[0], clock - b.dias * 86400),
            ).fetchall():
                msg = render(b.aviso, c, b)
                d.execute("UPDATE cards SET message=? WHERE id=?", (msg, c["id"]))
                event(d, c["id"], "recordatorio", note=msg)
                count += 1
        return count


def create(slug, name):
    if not re.fullmatch("[a-z0-9-]{2,48}", slug):
        raise ValueError("Slug inválido")
    a, t = token(), token()
    with tx() as d:
        d.execute(
            "INSERT INTO shops(slug,admin,staff,config) VALUES(?,?,?,?)",
            (slug, digest(a), digest(t), Brand(negocio=name).model_dump_json()),
        )
    return a, t


if __name__ == "__main__":
    import argparse

    p = argparse.ArgumentParser()
    p.add_argument("slug")
    p.add_argument("nombre")
    args = p.parse_args()
    init()
    a, t = create(args.slug, args.nombre)
    print(f"{BASE}/panel/{args.slug}\nAdministración: {a}\nCaja: {t}")
