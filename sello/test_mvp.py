import os, tempfile, uuid, io, json, zipfile, unittest, datetime as dt
from unittest.mock import patch
from pathlib import Path

tmp = tempfile.TemporaryDirectory()
os.environ.update(
    DB=tmp.name + "/test.db",
    APPLE_MODE="mock",
    GOOGLE_MODE="mock",
    BASE_URL="http://localhost:8000",
)
import app, core, wallet
from fastapi.testclient import TestClient
from cryptography import x509
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.hazmat.primitives import serialization as ser, hashes
import httpx, jwt


class Club(unittest.TestCase):
    def setUp(self):
        core.init()
        self.s = uuid.uuid4().hex[:8]
        self.a, self.t = core.create(self.s, "Norte")
        self.c = TestClient(app.app)
        app.hits.clear()

    def post(self, path, data, key=None):
        return self.c.post(
            "/api/" + path + "/" + self.s, json=data, headers={"x-key": key or self.t}
        )

    def join(self, name="Daniel", **kw):
        j = self.post("join", dict(nombre=name, **kw))
        assert j.status_code == 200, j.text
        return self.get(j.json()["owner"]) | {"owner": j.json()["owner"]}

    def get(self, o):
        return self.c.get("/api/card/" + o).json()

    def act(self, c, action="visita", rid=None):
        return self.post(
            "caja",
            dict(
                code=c["code"],
                action=action,
                version=c["version"],
                requestId=rid or str(uuid.uuid4()),
            ),
        )

    def test_qr(self):
        for fmt, prefix in [("png", b"\x89PNG"), ("svg", b"<svg")]:
            assert self.c.get(f"/qr/{self.s}." + fmt).content.startswith(prefix)
        c = self.join()
        for p in ["apple", "google"]:
            r = self.c.get("/wallet/" + p + "/" + c["owner"])
            assert "demo=" + p in str(r.url)

    def test_referral(self):
        assert self.post("admin", {"meta": 2}, self.a).is_success
        a = self.join(email="d@example.com")
        assert (
            self.post(
                "join",
                dict(nombre="Otro", email="D@example.com", ref=a["referralCode"]),
            ).status_code
            == 409
        )
        b = self.join("José", ref=a["referralCode"])
        rid = str(uuid.uuid4())
        for _ in range(2):
            assert self.act(b, rid=rid).json()["sellos"] == 2
        assert self.get(a["owner"])["sellos"] == 1
        assert self.act(b).status_code == 409
        fresh = self.get(b["owner"])
        assert self.act(fresh).status_code == 409
        assert self.act(fresh, "canje").json()["sellos"] == 0
        assert self.act(self.get(b["owner"]), "canje").status_code == 409
        with core.tx() as d:
            d.execute("UPDATE cards SET last=last-120 WHERE id=?", (b["passId"],))
        assert self.act(self.get(b["owner"])).json()["sellos"] == 1
        assert self.get(a["owner"])["sellos"] == 1

    def test_time(self):
        a = self.join()
        self.act(a)
        with core.tx() as d:
            t = core.card(d, a["passId"])["last"]
        core.reminders(t + 21 * 86400 - 1)
        assert not self.get(a["owner"])["aviso"]
        core.reminders(t + 21 * 86400)
        assert "Daniel" in self.get(a["owner"])["aviso"]
        assert core.reminders(t + 21 * 86400) == 0

    def test_access(self):
        assert self.post("admin", {}, self.t).status_code == 403
        assert self.post("admin", {"lat": 1}, self.a).status_code == 422
        a = self.join()
        self.s += "x"
        self.a, self.t = core.create(self.s, "Sur")
        assert self.act(a).status_code == 404
        assert (
            self.post("join", dict(nombre="Juan", ref=a["referralCode"])).status_code
            == 422
        )
        assert (
            self.post("caja", {"code": a["code"], "action": "ver"}, "bad").status_code
            == 401
        )

    def keys(self):
        key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
        name = x509.Name([x509.NameAttribute(x509.NameOID.COMMON_NAME, "Test")])
        t = dt.datetime.now(dt.timezone.utc)
        for n in [1, 2]:
            cert = (
                x509.CertificateBuilder()
                .subject_name(name)
                .issuer_name(name)
                .public_key(key.public_key())
                .serial_number(n)
                .not_valid_before(t)
                .not_valid_after(t + dt.timedelta(days=1))
                .sign(key, hashes.SHA256())
            )
            Path(tmp.name, f"{n}.pem").write_bytes(cert.public_bytes(ser.Encoding.PEM))
        pem = key.private_bytes(
            ser.Encoding.PEM, ser.PrivateFormat.PKCS8, ser.NoEncryption()
        )
        Path(tmp.name, "key").write_bytes(pem)
        Path(tmp.name, "google").write_text(
            json.dumps(
                {"private_key": pem.decode(), "client_email": "test@example.com"}
            )
        )
        os.environ.update(
            APPLE_TEAM="TEST",
            APPLE_CERT=tmp.name + "/1.pem",
            APPLE_WWDR=tmp.name + "/2.pem",
            APPLE_PASSWORD="",
            APPLE_KEY=tmp.name + "/key",
            GOOGLE_ISSUER="123",
            GOOGLE_KEY=tmp.name + "/google",
        )
        return key

    @patch.object(app, "APPLE", "live")
    def test_apple(self):
        self.keys()
        a = self.join()
        data = self.c.get("/wallet/apple/" + a["owner"]).content
        z = zipfile.ZipFile(io.BytesIO(data))
        p = json.loads(z.read("pass.json"))
        assert p["barcodes"][0]["message"] == a["code"]
        assert z.read("signature")
        import shutil, subprocess

        if shutil.which("openssl"):
            for f in ["signature", "manifest.json"]:
                z.extract(f, tmp.name)
            subprocess.run(
                [
                    "openssl",
                    "cms",
                    "-verify",
                    "-binary",
                    "-inform",
                    "DER",
                    "-in",
                    "signature",
                    "-content",
                    "manifest.json",
                    "-noverify",
                ],
                cwd=tmp.name,
                stdout=subprocess.DEVNULL,
                check=True,
            )
        url = "/apple/v1/devices/abc/registrations/" + app.TYPE
        full = url + "/" + a["passId"]
        h = {"authorization": "ApplePass " + p["authenticationToken"]}
        data = {"pushToken": "a" * 64}
        assert self.c.post(full, json=data).status_code == 401
        for status in (201, 200):
            assert self.c.post(full, json=data, headers=h).status_code == status
        v = self.c.get(url).json()["lastUpdated"]
        assert self.c.get(url + "?passesUpdatedSince=" + v).status_code == 204
        self.act(a)
        assert self.c.get(url + "?passesUpdatedSince=" + v).json()["serialNumbers"] == [
            a["passId"]
        ]
        assert self.c.delete(full, headers=h).is_success

    def test_queue(self):
        a = self.join()
        with core.tx() as d:
            d.execute(
                "INSERT INTO devices VALUES(?,?,?)", ("local", a["passId"], "b" * 64)
            )
            d.execute("DELETE FROM jobs")
        self.act(a)
        with patch.object(wallet, "APPLE", "live"), patch.object(
            wallet, "push", side_effect=TimeoutError
        ) as sender:
            assert wallet.deliver()
            sender.assert_called_once()
            with core.tx() as d:
                assert core.one(d, "SELECT tries FROM jobs")[0] == 1
                d.execute("UPDATE jobs SET due=0")
            sender.side_effect = None
            assert wallet.deliver()
            assert not wallet.deliver()

    def test_google(self):
        key = self.keys()
        a = self.join()
        calls = []

        def mock(req):
            calls.append((req.method, req.url.path))
            if req.url.host == "oauth2.googleapis.com":
                return httpx.Response(200, json={"access_token": "local"})
            if req.method == "GET":
                return httpx.Response(
                    404 if len(calls) < 6 else 200, json={"id": "existing"}
                )
            return httpx.Response(200, json={})

        orig = httpx.Client
        with patch.object(
            httpx, "Client", lambda **kw: orig(transport=httpx.MockTransport(mock))
        ):
            with core.tx() as d:
                c = dict(core.card(d, a["passId"]))
                b = core.brand(d, self.s)
            url = wallet.google(c, b)
            payload = jwt.decode(
                url.split("/")[-1],
                key.public_key(),
                algorithms=["RS256"],
                audience="google",
            )
            assert payload["payload"]["loyaltyObjects"][0]["id"].endswith(a["passId"])
            c.update(message="Recordatorio", last=1)
            wallet.google(c, b)
            assert any(m == "PATCH" for m, _ in calls) and calls[-1][1].endswith(
                "addMessage"
            )


if __name__ == "__main__":
    unittest.main(verbosity=2)
