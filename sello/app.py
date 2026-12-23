import asyncio, logging, qrcode, uuid
from contextlib import asynccontextmanager
from email.utils import formatdate
from qrcode.image.svg import SvgPathImage
from fastapi import FastAPI, Request, Response, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, RedirectResponse, JSONResponse
from fastapi.exceptions import RequestValidationError
import secrets, sqlite3, io, re
from PIL import Image, ImageOps
from typing import Literal
from pydantic import Field
from core import (
    init,
    reminders,
    now,
    BASE,
    APPLE,
    GOOGLE,
    one,
    digest,
    check,
    tx,
    brand,
    Brand,
    Model,
    event,
    token,
    card,
)
from wallet import TYPE, deliver, art, png, invite, apple, google, stamped


async def worker():
    next_check = 0
    while True:
        try:
            if now() >= next_check:
                await asyncio.to_thread(reminders, now())
                next_check = now() + 60
            await asyncio.sleep(0.1 if await asyncio.to_thread(deliver) else 2)
        except Exception:
            logging.exception("Worker")
            await asyncio.sleep(10)


@asynccontextmanager
async def life(app):
    init()
    task = asyncio.create_task(worker())
    yield
    task.cancel()


app = FastAPI(lifespan=life, docs_url=None, redoc_url=None, openapi_url=None)
app.mount("/static", StaticFiles(directory="static"))


@app.exception_handler(RequestValidationError)
async def invalid(req, e):
    return JSONResponse(
        {"detail": "Revise el campo " + str(e.errors()[0]["loc"][-1])}, 422
    )


hits = {}


@app.middleware("http")
async def guard(r: Request, call_next):
    if r.method == "POST":
        size = r.headers.get("content-length", "")
        if not size.isdigit() or int(size) > 3000000:
            return Response(status_code=413)
        if r.url.path.startswith("/api/"):
            if r.headers.get("origin", BASE) != BASE:
                return JSONResponse({"detail": "Origen distinto de BASE_URL"}, 403)
            key = (r.client.host, now() // 60)
            if len(hits) > 5000:
                hits.clear()
            hits[key] = hits.get(key, 0) + 1
            if hits[key] > 80:
                return JSONResponse({"detail": "Espere un minuto"}, 429)
    res = await call_next(r)
    res.headers.update(
        {
            "Cache-Control": "no-store",
            "Referrer-Policy": "no-referrer",
            "X-Content-Type-Options": "nosniff",
            "Content-Security-Policy": "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'",
        }
    )
    return res


@app.get("/panel/{s}")
@app.get("/alta/{s}")
@app.get("/tarjeta/{s}")
@app.get("/")
def page():
    return FileResponse("static/index.html")


def role(d, s, r):
    shop = one(d, "SELECT * FROM shops WHERE slug=?", s)
    check(shop)
    h = digest(r.headers.get("x-key", ""))
    for k in ("admin", "staff"):
        if secrets.compare_digest(h, shop[k]):
            return k
    check(False, "Clave incorrecta", 401)


def view(c, b):
    return dict(
        nombre=c["name"],
        sellos=c["balance"],
        meta=b.meta,
        premio=b.reward,
        disponible=c["balance"] >= b.meta,
        code=c["code"],
        version=c["version"],
    )


@app.get("/api/shop/{s}")
def shop(s: str):
    with tx() as d:
        b = brand(d, s)
        return dict(
            **b.model_dump(),
            **dict(one(d, "SELECT logo IS NOT NULL AS hasLogo, strip IS NOT NULL AS hasStrip FROM shops WHERE slug=?", s)),
            reward=b.reward,
            url=f"{BASE}/alta/{s}",
            apple=APPLE,
            google=GOOGLE,
        )


@app.get("/api/admin/{s}")
def dashboard(s: str, r: Request):
    with tx() as d:
        return dict(
            role=role(d, s, r),
            cards=one(d, "SELECT count(*) FROM cards WHERE shop=?", s)[0],
            events=[
                dict(x)
                for x in d.execute(
                    "SELECT at,name,kind,delta,total,actor,note FROM events JOIN cards ON cards.id=events.card WHERE shop=? ORDER BY n DESC LIMIT 50",
                    (s,),
                )
            ],
            jobs=[
                dict(x)
                for x in d.execute(
                    "SELECT platform,tries,error FROM jobs JOIN cards ON jobs.card=cards.id WHERE shop=? LIMIT 50",
                    (s,),
                )
            ],
        )


def changed(d, s):
    for row in d.execute("SELECT id FROM cards WHERE shop=?", (s,)).fetchall():
        event(d, row[0], "diseño", actor="admin")


@app.post("/api/admin/{s}")
def edit(s: str, r: Request, b: Brand):
    with tx() as d:
        check(role(d, s, r) == "admin", "Solo administración", 403)
        d.execute("UPDATE shops SET config=? WHERE slug=?", (b.model_dump_json(), s))
        changed(d, s)
    return True


@app.get("/art/{s}/{k}")
def artwork(s: str, k: Literal["logo", "strip"], level: int | None = None):
    with tx() as d:
        im = art(d, s, k)
        if level is not None and k == "strip":
            im = stamped(im, brand(d, s), level)
        return Response(png(im), media_type="image/png")


@app.post("/api/art/{s}/{k}")
async def upload(s: str, k: Literal["logo", "strip"], r: Request):
    with tx() as d:
        check(role(d, s, r) == "admin", "Solo administración", 403)
    raw = await r.body()
    try:
        im = Image.open(io.BytesIO(raw), formats=["PNG", "JPEG", "WEBP"])
        if im.width * im.height > 16000000:
            raise ValueError()
        data = png(
            ImageOps.fit(
                ImageOps.exif_transpose(im).convert("RGBA"),
                (512, 512) if k == "logo" else (1125, 432),
            )
        )
    except Exception:
        raise HTTPException(422, "Imagen inválida o mayor de 16 MP")
    with tx() as d:
        d.execute(f"UPDATE shops SET {k}=? WHERE slug=?", (data, s))
        changed(d, s)
    return True


class Join(Model):
    nombre: str = Field(min_length=2, max_length=60)
    telefono: str = ""
    email: str = ""
    ref: str = ""


@app.post("/api/join/{s}")
def join(s: str, j: Join):
    phone = re.sub(r"[ +()-]", "", j.telefono) or None
    email = j.email.lower() or None
    check(not phone or re.fullmatch("[0-9]{7,15}", phone), "Teléfono inválido", 422)
    check(
        not email or re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email),
        "Correo inválido",
        422,
    )
    with tx() as d:
        brand(d, s)
        parent = None
        if j.ref:
            p = one(d, "SELECT * FROM cards WHERE ref=? AND shop=?", j.ref, s)
            check(p, "Invitación inválida", 422)
            parent = p["id"]
        i, owner = uuid.uuid4().hex, token()
        try:
            d.execute(
                "INSERT INTO cards(id,shop,owner,auth,code,ref,parent,name,phone,email) VALUES(?,?,?,?,?,?,?,?,?,?)",
                (
                    i,
                    s,
                    owner,
                    token(),
                    secrets.token_hex(8),
                    secrets.token_urlsafe(10),
                    parent,
                    j.nombre,
                    phone,
                    email,
                ),
            )
        except sqlite3.IntegrityError:
            raise HTTPException(409, "Contacto registrado. Use su tarjeta original.")
        event(d, i, "alta", actor="cliente")
        return dict(owner=owner, passId=i)


def owned(d, o):
    c = one(d, "SELECT * FROM cards WHERE owner=?", o)
    check(c)
    return c


@app.get("/api/card/{o}")
def read(o: str):
    with tx() as d:
        c = owned(d, o)
        return dict(
            **view(c, brand(d, c["shop"])),
            shop=c["shop"],
            passId=c["id"],
            referralCode=c["ref"],
            invite=invite(c),
            aviso=c["message"],
        )


def qr(data, fmt):
    obj = qrcode.QRCode(box_size=14, border=4)
    obj.add_data(data, optimize=0)
    obj.make()
    if fmt == "svg":
        return Response(
            obj.make_image(image_factory=SvgPathImage).to_string(),
            media_type="image/svg+xml",
        )
    return Response(png(obj.make_image()), media_type="image/png")


@app.get("/qr/{s}.{fmt}")
def signupqr(s: str, fmt: Literal["png", "svg"]):
    with tx() as d:
        brand(d, s)
    return qr(f"{BASE}/alta/{s}", fmt)


@app.get("/barcode/{o}")
def barcode(o: str):
    with tx() as d:
        return qr(owned(d, o)["code"], "png")


class Action(Model):
    code: str
    action: Literal["ver", "visita", "canje"]
    version: int = 0
    requestId: uuid.UUID | None = None


@app.post("/api/caja/{s}")
def scan(s: str, a: Action, r: Request):
    with tx() as d:
        actor = role(d, s, r)
        b = brand(d, s)
        c = one(d, "SELECT * FROM cards WHERE shop=? AND code=?", s, a.code)
        check(c, "Tarjeta inválida para este negocio")
        i = c["id"]
        if a.action != "ver":
            check(a.requestId, "Falta identificador", 422)
            req = i + ":" + str(a.requestId)
            if one(d, "SELECT n FROM events WHERE request=?", req):
                return view(c, b)
            check(
                a.version == c["version"], "Saldo actualizado. Consulte otra vez.", 409
            )
            if a.action == "visita":
                check(
                    not c["last"] or now() - c["last"] >= 60,
                    "Visita ya registrada. Espere un minuto.",
                    409,
                )
                d.execute("UPDATE cards SET last=?,message='' WHERE id=?", (now(), i))
                event(d, i, "visita", 1, actor, req=req)
                if c["parent"] and not c["last"]:
                    event(d, i, "bienvenida", 1, actor)
                    event(d, c["parent"], "referido", 1, actor, note=i[:8])
            else:
                check(c["balance"] >= b.meta, "Saldo insuficiente", 409)
                event(d, i, "canje", -b.meta, actor, b.reward, req)
        return view(card(d, i), b)


@app.get("/wallet/{platform}/{o}")
def issue(platform: Literal["apple", "google"], o: str):
    with tx() as d:
        c = owned(d, o)
        if (APPLE if platform == "apple" else GOOGLE) == "mock":
            return RedirectResponse("/tarjeta/" + o + "?demo=" + platform)
        if platform == "apple":
            return package(d, c)
        b = brand(d, c["shop"])
        d.execute("UPDATE cards SET goog=1 WHERE id=?", (c["id"],))
    try:
        return RedirectResponse(google(c, b))
    except Exception as e:
        raise HTTPException(502, "Google Wallet · " + type(e).__name__) from None


def package(d, c):
    t = one(d, "SELECT at FROM events WHERE n=?", c["version"])[0]
    return Response(
        apple(d, c),
        media_type="application/vnd.apple.pkpass",
        headers={
            "Content-Disposition": 'attachment; filename="club.pkpass"',
            "Last-Modified": formatdate(t, usegmt=True),
        },
    )


def authorized(d, r, pt, i):
    c = card(d, i)
    check(
        APPLE == "live"
        and pt == TYPE
        and c
        and secrets.compare_digest(
            r.headers.get("authorization", "").encode(),
            ("ApplePass " + c["auth"]).encode(),
        ),
        "ApplePass inválido",
        401,
    )
    return c


class Registration(Model):
    pushToken: str = Field(pattern="^[a-fA-F0-9]{32,256}$")


REG = "/apple/v1/devices/{device}/registrations/{pt}"


@app.post(REG + "/{i}")
def register(device: str, pt: str, i: str, r: Request, body: Registration):
    with tx() as d:
        authorized(d, r, pt, i)
        existed = one(d, "SELECT 1 FROM devices WHERE device=? AND card=?", device, i)
        d.execute(
            "INSERT OR REPLACE INTO devices VALUES(?,?,?)", (device, i, body.pushToken)
        )
        return Response(status_code=200 if existed else 201)


@app.delete(REG + "/{i}")
def unregister(device: str, pt: str, i: str, r: Request):
    with tx() as d:
        authorized(d, r, pt, i)
        d.execute("DELETE FROM devices WHERE device=? AND card=?", (device, i))
    return Response(status_code=200)


@app.get(REG)
def updates(device: str, pt: str, passesUpdatedSince: int = 0):
    check(APPLE == "live" and pt == TYPE)
    with tx() as d:
        rows = d.execute(
            "SELECT id,version FROM cards JOIN devices ON card=id WHERE device=? AND version>?",
            (device, passesUpdatedSince),
        ).fetchall()
        if not rows:
            return Response(status_code=204)
        return dict(
            serialNumbers=[r[0] for r in rows], lastUpdated=str(max(r[1] for r in rows))
        )


@app.get("/apple/v1/passes/{pt}/{i}")
def latest(pt: str, i: str, r: Request):
    with tx() as d:
        return package(d, authorized(d, r, pt, i))


@app.post("/apple/v1/log")
def logs():
    return Response(status_code=200)
