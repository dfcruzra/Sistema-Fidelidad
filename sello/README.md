# Sello · Club de visitas

## 1. Arquitectura y viabilidad

El negocio imprime el QR de alta una vez por dominio y slug. El cliente visita `/alta/norte`, deja su nombre y, si quiere, correo y teléfono. El navegador conserva una URL privada que permite volver a descargar la tarjeta. En un móvil compatible, con el emisor en live, se abre la descarga o la página de guardado al completar el alta. Si el navegador la bloquea, queda el botón manual. Desde la web, el cliente confirma el guardado en Wallet. No hace falta instalar una app del negocio.

El QR de caja contiene un código aleatorio distinto del passId, del enlace privado, de la invitación y del token de Apple. Una cámara con permiso o un lector que escriba el código en el campo permiten consultar el saldo. El empleado confirma la visita o el canje con su clave. Escanear nunca acredita por sí solo.

FastAPI sirve la interfaz y la API. SQLite guarda negocios, tarjetas, movimientos, altas de dispositivos y una cola persistente. Un proceso por volumen. Cada transacción de caja comprueba negocio, versión del saldo y UUID de operación. Hay una pausa de 60 segundos entre visitas de la misma tarjeta. El primer servicio confirmado da un sello al invitado y otro adicional a cada participante. El canje resta la meta vigente y mantiene el excedente. El editor puede cambiar las condiciones de todas las tarjetas existentes, sin eliminar saldos.

Cada minuto el proceso revisa si ha vencido el intervalo desde la última visita. Emite un único recordatorio por ciclo, incluso después de reiniciar. La siguiente visita inicia otro ciclo. La tarjeta web consulta cambios cada diez segundos mientras está visible. La cola agrupa por tarjeta y plataforma, reintenta errores con espera creciente hasta una hora y muestra fallos en Historial. Una actualización posterior puede sustituir mensajes pendientes. No se envían SMS ni correos.

| Plataforma | Implementación y límites |
|---|---|
| Apple | Pase storeCard con manifest, firma CMS separada, QR, strip con sellos y enlace de invitación al reverso. Wallet registra el dispositivo. APNs recibe un JSON vacío y el teléfono pide los números de serie modificados y el pase firmado. El campo changeMessage sugiere un aviso. La pantalla bloqueada depende de relevancia, permisos y decisiones del sistema. locations y maxDistance expresan una sugerencia, sin garantía de radio ni entrega. |
| Google | LoyaltyClass por negocio y LoyaltyObject por tarjeta. OAuth de cuenta de servicio, enlace JWT firmado, PATCH y addMessage con TEXT_AND_NOTIFY. Las ubicaciones van en merchantLocations. Google controla la distancia y la presentación del aviso cercano. La documentación establece un límite de tres notificaciones por pase en 24 horas. |
| Ambas | El negocio no recibe la ubicación del cliente. El diseño nativo puede recortar textos e imágenes y limitar colores. No se puede garantizar una alerta exactamente al pasar por la puerta ni reproducir cada detalle visual de los videos. |

## 2. Estructura

- `app.py` sirve páginas, QR, registro, editor, caja, descargas y servicio PassKit.
- `core.py` define modelos, esquema, validaciones, eventos, negocio y recordatorios.
- `wallet.py` genera archivos, imágenes de progreso, firmas y llamadas a proveedores.
- `static/` contiene index.html, style.css, ui.js y jsQR 1.4.0 con licencia Apache 2.0. El lector procesa fotogramas en el navegador.
- `simulate.py` y `test_mvp.py` permiten comprobar el ciclo y las integraciones.
- `.env.example`, `requirements.txt`, `Dockerfile` y `compose.yaml` configuran la instalación.
- `data/` se crea al iniciar. `secrets/` es privado y se prepara solo para emisión nativa.

## 3. Código y API

El proyecto se ejecuta directamente desde esta carpeta. Use UTF-8 y el mismo origen que BASE_URL. La clave se mantiene en memoria de la pestaña y viaja como X-Key. Salir recarga el panel. Guarde las dos claves impresas por el comando de creación en un gestor seguro. En SQLite solo quedan sus hashes. Cada nuevo negocio recibe otras claves. Use slugs de 2 a 48 caracteres entre a-z, 0-9 y guion.

| Método y ruta | Uso |
|---|---|
| GET /qr/norte.png o /qr/norte.svg | Previsualización o impresión del enlace público |
| POST /api/join/norte | JSON con nombre, telefono, email y ref. Solo nombre obligatorio |
| GET /api/card/{owner} | Estado privado, código de referido y enlace |
| GET /wallet/apple/{owner} o /wallet/google/{owner} | Descarga o redirección. En mock vuelve a la tarjeta web marcada como simulación |
| GET /api/admin/norte | Resumen y últimos 50 movimientos. La base conserva el historial completo |
| POST /api/admin/norte | Sustituye la configuración completa con el modelo Brand. Solo administración |
| POST /api/art/norte/logo o strip | Bytes PNG, JPEG o WebP. Se recorta al centro. Máximo 3 MB y 16 MP |
| POST /api/caja/norte | JSON con code y action igual a ver, visita o canje. Para modificar, enviar también version de la consulta y requestId UUID nuevo. Reutilizar ese UUID únicamente para reintentar la misma operación |
| /apple/v1/... | Registrar, borrar, listar actualizaciones, obtener el pase y aceptar logs sin almacenarlos |

Las altas, bajas y descargas protegidas de PassKit comprueban ApplePass y el token por pase con comparación constante. La consulta de cambios usa el identificador del dispositivo según el protocolo. No se aceptan webhooks externos que modifiquen saldos. Google se integra por llamadas salientes autenticadas. El lector no ejecuta enlaces leídos.

## 4. Instalación y variables

### Windows 11 · PowerShell

Extraiga el ZIP, abra una terminal dentro de sello y ejecute con Python 3.12.

```powershell
Copy-Item .env.example .env
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe core.py norte "Barbería Norte"
.\.venv\Scripts\python.exe -m uvicorn app:app --host 0.0.0.0 --port 8000 --no-access-log
```

### Linux o macOS

```bash
cp .env.example .env
python3.12 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python core.py norte "Barbería Norte"
python -m uvicorn app:app --host 0.0.0.0 --port 8000 --no-access-log
```

Cree cada negocio una sola vez. Para otro cliente ejecute el mismo comando con otro slug y nombre. Para reiniciar, ejecute solo la última línea. Abra [panel](http://localhost:8000/panel/norte), [alta](http://localhost:8000/alta/norte) y [QR](http://localhost:8000/qr/norte.png). El acceso con localhost solo funciona en el mismo equipo.

**Desde el celular** conecte ambos equipos a la misma Wi-Fi de confianza. Consulte la IPv4 del PC con ipconfig. En .env cambie BASE_URL por el origen del PC, por ejemplo `http://192.168.1.25:8000`. Reinicie, abra el panel con ese mismo origen y vuelva a generar el QR. Permita el puerto 8000 en la red privada si el firewall lo solicita. Use solo datos ficticios en HTTP. El celular puede abrir el alta desde su cámara nativa. Para usar la cámara dentro del panel necesita HTTPS o localhost. En HTTP por LAN use el código manual.

| Variable | Valor o función |
|---|---|
| BASE_URL | Origen sin ruta, público y HTTPS al activar cualquier emisor. No cambiar después de imprimir o distribuir pases |
| DB | data/sello.db sobre volumen persistente |
| APPLE_MODE, GOOGLE_MODE | mock o live, independientes. El mock es local y no crea archivos falsos |
| APPLE_TYPE, APPLE_TEAM | Pass Type ID y Team ID del emisor |
| APPLE_CERT, APPLE_KEY, APPLE_WWDR | Rutas PEM del certificado de Pass Type ID, su clave privada y el certificado intermedio WWDR que lo emitió |
| APPLE_PASSWORD | Contraseña de la clave PEM si está cifrada |
| GOOGLE_ISSUER, GOOGLE_KEY | ID numérico de emisor y ruta al JSON privado de la cuenta de servicio |

### Emisión real

1. Configure un dominio con HTTPS válido. El MVP comparte las cuentas de emisión entre negocios con personalización independiente. Para propiedad de credenciales por cliente use despliegues independientes.
2. En Apple Developer cree el identificador de tipo de pase y su certificado con su clave privada. Exporte el par como pass.p12 y descargue el WWDR correspondiente. Ejemplo de conversión con OpenSSL desde la raíz, con la carpeta secrets creada previamente.
   
   ```bash
   openssl pkcs12 -in pass.p12 -clcerts -nokeys -out secrets/pass.pem
   openssl pkcs12 -in pass.p12 -nocerts -out secrets/key.pem
   openssl x509 -inform DER -in wwdr.cer -out secrets/wwdr.pem
   ```

   Configure los valores de Apple, incluida la contraseña de salida. Active APPLE_MODE=live. Permita salida HTTP/2 a api.push.apple.com por 443. Compruebe el registro del dispositivo tras guardar el pase. El mock no intentará contactar APNs.
3. En Google Wallet Console cree el emisor. Active la API en Google Cloud y otorgue a la cuenta de servicio acceso de desarrollador al emisor. Guarde el JSON en secrets/service.json, configure GOOGLE_ISSUER y GOOGLE_MODE=live. Use cuentas de prueba permitidas en modo demo y solicite acceso de publicación antes de distribuir. Las imágenes deben ser accesibles públicamente por HTTPS.
4. Reinicie y valide cada plataforma en un dispositivo real. Revise los requisitos de marca de los botones oficiales antes de publicar. Aquí los botones son enlaces de texto.

### Docker Compose

Alternativa a la instalación local. Prepare .env, cree secrets y otorgue acceso de lectura al usuario 10001 si usa claves. La base de Docker está separada de la instalación local.

```bash
docker compose up -d --build
docker compose exec club python core.py norte "Barbería Norte"
docker compose logs --tail 50 club
```

Exponga el puerto local 8000 mediante un proxy HTTPS. Desactive registros de URL privadas en el proxy, limite tamaño y frecuencia de solicitudes, permita los métodos de PassKit y configure solo proxies confiables. Mantenga una réplica, copias de seguridad consistentes de SQLite y permisos restringidos. Nunca publique .env, la base ni las claves. Use una base separada por ambiente.

**Antes de un lanzamiento comercial** implemente cuentas individuales por empleado, rotación y recuperación de claves, política de privacidad, consentimiento y supresión de datos. El historial identifica rol y negocio, no personas individuales. Los contactos opcionales se deduplican por negocio pero no se verifican. Sin contacto, una misma persona puede registrarse varias veces. Verifique identidad al entregar premios de valor, porque una captura del QR se puede copiar. El enlace privado da acceso a la tarjeta. Comparta solo la invitación. Para varias réplicas migre a PostgreSQL y coordine la cola.

## 5. Checklist reproducible

En otra terminal, dentro de la carpeta, use el Python del entorno virtual. En PowerShell sustituya python por `.\.venv\Scripts\python.exe`.

- [ ] Ejecute `python test_mvp.py`. Usa base temporal, certificados efímeros y transporte de Google simulado. Si OpenSSL está disponible, verifica la firma CMS sin validar una cadena Apple real.
- [ ] En Editor configure meta 2, premio y 21 días. Descargue el QR y registre A. Compruebe 0/2.
- [ ] Abra la invitación de A y registre B. En Caja escanee B y confirme una visita. B queda en 2/2 y A en 1/2. Recargue o espere diez segundos.
- [ ] Repita la visita inmediatamente. Debe rechazarse. Canjee B y compruebe 0/2. Repita el canje y compruebe que se impide.
- [ ] Ejecute `python simulate.py 21` con ambos emisores en mock. Se evalúan todas las tarjetas de esta base con reloj adelantado y se guardan los avisos. Revise B e Historial. Repita y espere cero avisos nuevos. A aún no tiene una visita propia.
- [ ] Tras 60 segundos registre otra visita de B. Solo B recibe +1. Su recordatorio se limpia.
- [ ] Cree otro negocio y compruebe que su caja rechaza el QR de B. La clave de caja no permite editar.
- [ ] Con credenciales reales verifique guardado, cambio de saldo, canje, entrega de recordatorio, baja del pase y permisos de proximidad en iPhone y Android.

### Referencias oficiales

[Apple · distribución](https://developer.apple.com/documentation/walletpasses/distributing-and-updating-a-pass) · [Apple · actualización](https://developer.apple.com/documentation/walletpasses/adding-a-web-service-to-update-passes) · [Apple · relevancia](https://developer.apple.com/documentation/walletpasses/showing-a-pass-on-the-lock-screen) · [Google · emisión web](https://developers.google.com/wallet/retail/loyalty-cards/web) · [Google · avisos](https://developers.google.com/wallet/retail/loyalty-cards/use-cases/trigger-push-notifications)
