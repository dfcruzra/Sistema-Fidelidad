import json, zipfile, ssl, httpx, jwt
from PIL import ImageDraw, ImageColor
from cryptography import x509
from cryptography.hazmat.primitives import serialization, hashes
from cryptography.hazmat.primitives.serialization import pkcs7
import os, io, hashlib
from pathlib import Path
from urllib.parse import urlsplit
from PIL import Image, ImageOps
from core import BASE, APPLE, GOOGLE, brand, one, render, now, tx, card

TYPE = os.getenv("APPLE_TYPE", "pass.com.example.sello")
env = os.environ


def png(im):
    out = io.BytesIO()
    im.save(out, "PNG")
    return out.getvalue()


def art(d, s, k):
    b = brand(d, s)
    data = one(d, "SELECT logo,strip FROM shops WHERE slug=?", s)[k]
    if data:
        return Image.open(io.BytesIO(data)).convert("RGBA")
    size = (512, 512) if k == "logo" else (1125, 432)
    im = Image.new("RGB", size, b.fondo)
    pen = ImageDraw.Draw(im)
    if k == "logo":
        pen.ellipse((60, 60, 452, 452), outline=b.acento, width=30)
        pen.line([(154, 250), (225, 322), (366, 174)], fill=b.acento, width=34)
    else:
        for i in range(24):
            pen.arc((-480 + i * 48, -420, 320 + i * 48, 840), -85, 80, b.acento, 4)
    return im


def stamped(im, b, balance):
    # Same anonymous artwork for every member at a given level.
    canvas = im.convert("RGBA")
    canvas = Image.alpha_composite(
        canvas, Image.new("RGBA", canvas.size, (0, 0, 0, 80))
    )
    pen = ImageDraw.Draw(canvas)
    columns = 5 if b.meta <= 10 else 10
    rows = (b.meta + columns - 1) // columns
    step = min(158, 970 // columns, 370 // rows)
    r = int(0.39 * step)
    for i in range(b.meta):
        row, col = divmod(i, columns)
        width = min(columns, b.meta - row * columns)
        x = int(562 + (col - (width - 1) / 2) * step)
        y = int(216 + (row - (rows - 1) / 2) * step)
        pen.ellipse(
            (x - r, y - r, x + r, y + r),
            fill=b.acento if i < balance else b.fondo,
            outline=b.texto,
            width=3,
        )
        if i < balance:
            pen.line(
                [(x - r // 2, y), (x - r // 8, y + r // 3), (x + r // 2, y - r // 3)],
                fill=b.fondo,
                width=max(5, r // 6),
            )
    return canvas


def invite(c):
    return f"{BASE}/alta/{c['shop']}?ref={c['ref']}"


def progress(c, b):
    return f"{c['balance']}/{b.meta}"


def reward(c, b):
    return ("Disponible · " if c["balance"] >= b.meta else "") + b.reward


def rgb(value):
    return "rgb(%d, %d, %d)" % ImageColor.getrgb(value)


def apple(d, c):
    s = c["shop"]
    b = brand(d, s)
    fields = dict(
        headerFields=[
            dict(
                key="balance",
                label="SELLOS",
                value=progress(c, b),
                changeMessage="Su saldo de sellos es %@.",
            )
        ],
        secondaryFields=[
            dict(key="name", label="TITULAR", value=c["name"]),
            dict(key="reward", label="PREMIO", value=reward(c, b)),
        ],
        auxiliaryFields=[
            dict(
                key="message",
                label="NOVEDADES",
                value=c["message"] or "Bienvenido/a",
                changeMessage="%@",
            )
        ],
        backFields=[
            dict(
                key="ref",
                label="Invite a alguien y ambos recibirán un sello en su primera visita",
                value=invite(c),
                dataDetectorTypes=["PKDataDetectorTypeLink"],
            )
        ],
    )
    p = dict(
        formatVersion=1,
        passTypeIdentifier=TYPE,
        teamIdentifier=env["APPLE_TEAM"],
        organizationName=b.negocio,
        description="Tarjeta de fidelidad · " + b.negocio,
        serialNumber=c["id"],
        webServiceURL=BASE + "/apple/",
        authenticationToken=c["auth"],
        backgroundColor=rgb(b.fondo),
        foregroundColor=rgb(b.texto),
        labelColor=rgb(b.acento),
        logoText=b.negocio,
        storeCard=fields,
        barcodes=[
            dict(
                format="PKBarcodeFormatQR",
                message=c["code"],
                messageEncoding="iso-8859-1",
                altText=c["code"],
            )
        ],
    )
    if b.lat is not None:
        p.update(
            locations=[
                dict(
                    latitude=b.lat, longitude=b.lng, relevantText=render(b.cerca, c, b)
                )
            ],
            maxDistance=b.radio,
        )
    files = {"pass.json": json.dumps(p).encode()}
    for k, w, h in [("logo", 50, 50), ("icon", 29, 29), ("strip", 375, 144)]:
        im = art(d, s, "logo" if k == "icon" else k)
        if k == "strip":
            im = stamped(im, b, c["balance"])
        for scale in (1, 2, 3):
            suffix = "" if scale == 1 else f"@{scale}x"
            files[k + suffix + ".png"] = png(
                ImageOps.fit(im, (w * scale, h * scale), Image.Resampling.LANCZOS)
            )
    files["manifest.json"] = json.dumps(
        {k: hashlib.sha1(v).hexdigest() for k, v in files.items()}
    ).encode()
    cert = lambda k: x509.load_pem_x509_certificate(Path(env[k]).read_bytes())
    key = serialization.load_pem_private_key(
        Path(env["APPLE_KEY"]).read_bytes(),
        env.get("APPLE_PASSWORD", "").encode() or None,
    )
    files["signature"] = (
        pkcs7.PKCS7SignatureBuilder()
        .set_data(files["manifest.json"])
        .add_signer(cert("APPLE_CERT"), key, hashes.SHA256())
        .add_certificate(cert("APPLE_WWDR"))
        .sign(
            serialization.Encoding.DER,
            [pkcs7.PKCS7Options.DetachedSignature, pkcs7.PKCS7Options.Binary],
        )
    )
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        for name, data in files.items():
            z.writestr(name, data)
    return buf.getvalue()


def push(did, uid, push_token):
    ctx = ssl.create_default_context()
    ctx.load_cert_chain(
        env["APPLE_CERT"], env["APPLE_KEY"], env.get("APPLE_PASSWORD") or None
    )
    with httpx.Client(http2=True, verify=ctx, timeout=10) as client:
        res = client.post(
            "https://api.push.apple.com/3/device/" + push_token,
            json={},
            headers={
                "apns-topic": TYPE,
                "apns-push-type": "background",
                "apns-priority": "5",
            },
        )
        if res.status_code == 410:
            with tx() as d:
                d.execute(
                    "DELETE FROM devices WHERE device=? AND card=? AND push=?",
                    (did, uid, push_token),
                )
        else:
            res.raise_for_status()


API = "https://walletobjects.googleapis.com/walletobjects/v1/"


def google(c, b):
    sa = json.loads(Path(env["GOOGLE_KEY"]).read_text())

    def sign(**payload):
        return jwt.encode(
            dict(iss=sa["client_email"], iat=now(), **payload),
            sa["private_key"],
            algorithm="RS256",
        )

    oauth = "https://oauth2.googleapis.com/token"
    assertion = sign(
        aud=oauth,
        scope="https://www.googleapis.com/auth/wallet_object.issuer",
        exp=now() + 3300,
    )
    issuer = env["GOOGLE_ISSUER"]
    cid = issuer + ".club_" + c["shop"]
    oid = issuer + ".card_" + c["id"]

    with tx() as db:
        assets = one(db, "SELECT logo,strip FROM shops WHERE slug=?", c["shop"])

    def image(k):
        version = hashlib.sha256(
            (assets[k] or b"") + b.model_dump_json().encode()
        ).hexdigest()[:16]
        extra = f"&level={min(b.meta,c['balance'])}" if k == "strip" else ""
        return dict(
            sourceUri=dict(uri=f"{BASE}/art/{c['shop']}/{k}?v={version}{extra}")
        )

    cls = dict(
        id=cid,
        issuerName=b.negocio,
        programName=b.negocio,
        programLogo=image("logo"),
        reviewStatus="UNDER_REVIEW",
        hexBackgroundColor=b.fondo,
        merchantLocations=(
            [] if b.lat is None else [dict(latitude=b.lat, longitude=b.lng)]
        ),
    )
    obj = dict(
        id=oid,
        classId=cid,
        state="ACTIVE",
        accountName=c["name"],
        accountId=c["code"],
        barcode=dict(type="QR_CODE", value=c["code"], alternateText=c["code"]),
        heroImage=image("strip"),
        loyaltyPoints=dict(label="Sellos", balance=dict(string=progress(c, b))),
        linksModuleData=dict(
            uris=[dict(uri=invite(c), description="Invitar a un amigo", id="invite")]
        ),
        textModulesData=[
            dict(id="reward", header="Premio", body=reward(c, b)),
            dict(id="news", header="Novedades", body=c["message"] or "Bienvenido/a"),
        ],
    )
    with httpx.Client(timeout=12) as client:
        r = client.post(
            oauth,
            data=dict(
                grant_type="urn:ietf:params:oauth:grant-type:jwt-bearer",
                assertion=assertion,
            ),
        )
        r.raise_for_status()
        client.headers["Authorization"] = "Bearer " + r.json()["access_token"]

        def upsert(kind, data):
            url = API + kind + "/" + data["id"]
            old = client.get(url)
            if old.status_code == 404:
                client.post(API + kind, json=data).raise_for_status()
                return {}
            old.raise_for_status()
            patch = {
                k: v
                for k, v in data.items()
                if k not in ("id", "classId") and old.json().get(k) != v
            }
            if kind == "loyaltyClass":
                patch.pop("reviewStatus", None)
                if patch:
                    patch["reviewStatus"] = "UNDER_REVIEW"
            if patch:
                client.patch(url, json=patch).raise_for_status()
            return old.json()

        upsert("loyaltyClass", cls)
        old = upsert("loyaltyObject", obj)
        if c["message"] and old:
            mid = "visit_" + str(c["last"])
            if not any(m.get("id") == mid for m in old.get("messages", [])):
                client.post(
                    API + "loyaltyObject/" + oid + "/addMessage",
                    json=dict(
                        message=dict(
                            header=b.negocio,
                            body=c["message"],
                            id=mid,
                            messageType="TEXT_AND_NOTIFY",
                        )
                    ),
                ).raise_for_status()
    return "https://pay.google.com/gp/v/save/" + sign(
        aud="google",
        typ="savetowallet",
        origins=[urlsplit(BASE).netloc],
        payload={"loyaltyObjects": [dict(id=oid, classId=cid)]},
    )


def deliver():
    with tx() as d:
        j = one(d, "SELECT * FROM jobs WHERE due<=? ORDER BY due LIMIT 1", now())
        if not j:
            return False
        i, p, v = j["card"], j["platform"], j["version"]
        c = card(d, i)
        b = brand(d, c["shop"])
        devices = d.execute("SELECT * FROM devices WHERE card=?", (i,)).fetchall()
    try:
        if p == "google" and GOOGLE == "live":
            google(c, b)
        if p == "apple" and APPLE == "live":
            for r in devices:
                push(r["device"], i, r["push"])
    except Exception as e:
        error = type(e).__name__ + (
            " " + str(e.response.status_code)
            if isinstance(e, httpx.HTTPStatusError)
            else ""
        )
        with tx() as d:
            d.execute(
                "UPDATE jobs SET tries=tries+1,due=?,error=? WHERE card=? AND platform=? AND version=?",
                (now() + min(3600, 30 * 2 ** min(7, j["tries"])), error, i, p, v),
            )
    else:
        with tx() as d:
            d.execute(
                "DELETE FROM jobs WHERE card=? AND platform=? AND version=?", (i, p, v)
            )
    return True
