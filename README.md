# Barber Gasca

Sitio editorial y club digital para un estudio con una silla en Colombia. No requiere Wallet, aplicación móvil ni CDN. El catálogo inicial, los horarios, las tarifas y la fotografía editorial generada son ejemplos. La fotografía no documenta el establecimiento real.

## Árbol

```text
.
├── .env.example
├── .gitignore
├── README.md
├── index.html
├── netlify.toml
├── netlify/functions/api.mjs
├── package.json
├── package-lock.json
├── public/
│   ├── escudo.svg
│   ├── isotipo.svg
│   └── studio.webp
├── server/
│   ├── api.js
│   ├── db.js
│   ├── dev.js
│   ├── init.js
│   ├── mail.js
│   ├── schema.sql
│   ├── settings.js
│   └── setup.js
├── src/
│   ├── art.js
│   ├── defaults.js
│   ├── legal.js
│   ├── main.js
│   ├── motion.js
│   ├── panel.js
│   └── style.css
└── tests/flow.test.js
```

## 1. Obtener la versión nueva sin tocar los datos anteriores

La aplicación anterior está en el historial de Git en dcac6a40422ababd83ac2959d727dc3d2a5366cd. No migra SQLite ni acepta las claves de la versión Wallet. Conserve la carpeta anterior, sobre todo sello/data, sello/.env y las claves. Use otra carpeta para evitar perder datos. No ejecute git clean -fdx.

En Windows con Node 24 y Git, abra PowerShell.

```powershell
Set-Location "$HOME\Documents\GitHub"
git clone https://github.com/dfcruzra/Sistema-Fidelidad.git Gasca-Web
Set-Location Gasca-Web
npm ci
npm test
npm run build
npm run dev
```

Si ya clonó Gasca-Web, reemplace el comando de clonación por entrar a la carpeta y ejecutar git pull --ff-only origin main. Trabaje siempre desde la raíz nueva. Para futuras ediciones, en una terminal diferente dentro de Gasca-Web:

```powershell
git switch main
git pull --ff-only origin main
git switch -c mejora-estudio
# Después de editar
npm test
npm run build
git add src public server netlify tests netlify.toml index.html package.json package-lock.json README.md
git diff --cached --stat
git commit -m "Actualiza Barber Gasca"
git push -u origin mejora-estudio
```

Abra la solicitud en GitHub y revise los cambios antes de integrarlos en main. El sitio de Netlify está vinculado a esa rama.

### Entorno local

Abra http://127.0.0.1:5173 y http://127.0.0.1:5173/admin en perfiles de navegador distintos. Use exactamente esa dirección para que coincida el origen. La terminal muestra el usuario de prueba y una contraseña aleatoria nueva en cada inicio. No publique el servidor de desarrollo. PGlite conserva los datos en .local/pg. Las cartas de confirmación se imprimen en la terminal y no se envían a terceros. Los códigos de corte pendientes dejan de ser válidos al reiniciar. La prueba automatizada avanza el reloj de forma interna para verificar el flujo sin esperar una cita. No hay ruta pública para adelantarlo.

## 2. Publicar en Netlify

El proyecto espera el directorio base vacío, la rama main y el archivo netlify.toml de la raíz. El build ejecuta node server/setup.js y npm run build. Se publican solo dist/ y la función /api. Se sirven las rutas /cuenta, /admin, /cita, /privacidad, /terminos y /datos. Mantenga el nombre de proyecto barber-gasca o adapte SITE_ORIGIN. Sin base y secreto se puede ver el diseño. La cuenta y la reserva quedan bloqueadas. No existe una cuenta administrativa predeterminada en producción.

1. Cree una base **nueva y privada** en [Neon](https://console.neon.tech) con el plan gratuito si está disponible. No cambie el plan de Netlify. En Connect seleccione la conexión con pool para Node y copie la URL PostgreSQL con TLS. Use un rol dedicado al proyecto. No reutilice la base de otra aplicación. No exponga estas tablas mediante una API pública.
2. En el panel de [Barber Gasca](https://app.netlify.com/projects/barber-gasca/overview), abra Configuración del proyecto → Variables de entorno. Añada los valores de la tabla de abajo en el contexto Production. Evite el acceso de previews a la base y al correo de producción. Si el plan no separa contextos, deshabilite previews no confiables y restrinja quién puede modificar el repositorio.
3. Genere OTP_SECRET en su terminal y cópielo una sola vez en el panel. No lo envíe por chat. Use una contraseña diferente para ADMIN_PASSWORD.
4. Configure el correo con una cuenta SMTP transaccional con TLS en el puerto 465. Por ejemplo, en una cuenta de Gmail que admita contraseñas de aplicación, active la verificación en dos pasos y cree [una contraseña de aplicación](https://myaccount.google.com/apppasswords). Use smtp.gmail.com, el correo autorizado como usuario y remitente y la contraseña de aplicación sin espacios. Nunca use la clave principal. Compruebe cuotas y condiciones del proveedor. Sin SMTP, el cliente confirma o cancela desde su sesión en /cuenta.
5. Ejecute un despliegue de producción desde Deploys → Trigger deploy. El primer build con las tres variables de inicialización crea tablas y el primer administrador. Compruebe el acceso en /admin. Retire ADMIN_EMAIL y ADMIN_PASSWORD de Netlify después de inicializar y vuelva a desplegar. El script no restablece una cuenta existente. No basta con registrarse con el mismo correo. Si se omite la inicialización automática, puede copiar .env.example a .env localmente, rellenar las tres variables y usar npm run db:init desde un equipo de confianza.
6. Revise en Editor el nombre del responsable, dirección, correo, teléfono, precios en COP, días y reglas. El logo y el isotipo admiten PNG, JPEG o WebP de hasta 120 KB. Los gráficos de la marca se incluyen en SVG local. Para cambiar la fotografía sustituya public/studio.webp y vuelva a compilar. Guarde cambios en Editor y compruebe otra pestaña. Las tarifas antiguas están congeladas en cada reserva. La regla de canje usa la configuración vigente.
7. Verifique que los planes y límites de alojamiento, correo y base sigan siendo adecuados. No se necesita un servicio Wallet. No hay garantía de uso ilimitado ni de coste cero si se contratan ampliaciones.

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

| Variable | Alcance | Contenido |
|---|---|---|
| DATABASE_URL | Builds y Functions | URL PostgreSQL privada con TLS |
| ADMIN_EMAIL | Primer build | Correo del barbero |
| ADMIN_PASSWORD | Primer build | Contraseña de entre 14 y 128 caracteres |
| SITE_ORIGIN | Functions | https://barber-gasca.netlify.app sin barra final. Por defecto usa URL de Netlify |
| OTP_SECRET | Functions | 64 dígitos hexadecimales aleatorios |
| SMTP_HOST | Functions | Host de correo TLS |
| SMTP_USER | Functions | Usuario SMTP |
| SMTP_PASS | Functions | Contraseña exclusiva del servicio |
| MAIL_FROM | Functions | Remitente autorizado |

No prefije secretos con VITE_. No guarde .env en Git. Si Netlify solo ofrece todos los alcances, compruebe que los builds provienen de una rama confiable. No registre cadenas de conexión ni contenidos de los correos. Revise [variables de Netlify](https://docs.netlify.com/build/environment-variables/overview/) y [pool de Neon](https://neon.com/docs/connect/connection-pooling).

## 3. Flujo y controles

El cliente se registra con nombre, correo y contraseña. El QR es un identificador de socio, no una sesión ni un permiso para sumar sellos. El panel permite buscar por el código que aparece bajo el QR. La sesión utiliza una cookie HttpOnly, Secure en producción y SameSite=Lax de 30 días. PostgreSQL conserva el hash del token, y las contraseñas usan scrypt con sal individual. El servidor valida origen, formato JSON, campos permitidos, sesión y rol por acción. La API es la única vía de acceso web a la base.

Una reserva mantiene el horario durante 15 minutos. El cliente puede confirmar en su cuenta. Si SMTP está configurado, el correo contiene un enlace con un token aleatorio en el fragmento, que el titular debe confirmar o cancelar con un botón. Reenviar invalida el enlace anterior. La sesión también permite cancelar antes del inicio. Las reservas pendientes vencidas no ocupan cupo aunque no haya un proceso programado. Los horarios corresponden a Colombia, una agenda por barbero, intervalos de 15 minutos, duración variable y horizonte de 60 días.

Tras el final programado hay 24 horas para pulsar Corte hecho. Un código válido por siete minutos aparece en la agenda del barbero con el nombre y la hora. Debe dictarlo solo al comprobar personalmente el servicio. Máximo cinco intentos por emisión y tres emisiones por cita. El valor se deriva en servidor de un secreto, un nonce, la reserva, el cliente y el vencimiento. No se devuelve al rol de cliente. Se limita también la frecuencia por dirección y cuenta. Los cambios de saldo, referido y estado se hacen en una transacción. El primer servicio validado con invitación activa da un sello adicional a ambos. Revise referidos sospechosos, ya que la identidad física no puede deducirse de una cuenta. El premio se entrega manualmente en Socios y se registra en el historial.

El panel muestra hasta 500 citas y exporta los 1000 últimos movimientos en CSV. En producción programe respaldos y una política de depuración según los plazos del negocio. Los textos de privacidad, términos y tratamiento son modelos editables para revisión antes de admitir clientes. Complete el responsable y el canal de consultas. Documente proveedores, derechos y transferencias aplicables con asesoría local. Referencia: [Ley 1581 de 2012, especialmente artículos 8, 12, 14, 15 y 16](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=49981).

## 4. Verificación en barber-gasca.netlify.app

- [ ] Abrir inicio en computador y móvil, revisar la mesa y sus nueve herramientas fotorrealistas generadas en WebP, enlaces, navegación por teclado y movimiento reducido.
- [ ] Abrir las tres páginas legales por URL y actualizar cada página. Verificar que los datos comerciales sean reales.
- [ ] Registrar dos clientes de prueba en perfiles distintos. Invitar al segundo desde la cuenta del primero. Intentar abrir /admin como cliente y verificar denegación de las acciones.
- [ ] Bloquear una fecha y comprobar que no permite reservas. Elegir un día hábil y solicitar una cita. Probar la colisión desde otra cuenta.
- [ ] Verificar recepción de correo, confirmación y rechazo de la reutilización. Probar reenvío y cancelación con una segunda reserva.
- [ ] Al finalizar el servicio pulsar Corte hecho. Revisar Agenda dentro de diez segundos. Probar un PIN incorrecto, luego el correcto, la animación y el bono de ambos miembros.
- [ ] Verificar en Socios que no se pueda canjear antes del objetivo. Al llegar a la meta, canjear una vez, revisar excedente y exportar CSV.
- [ ] Cerrar sesión y revisar que la cuenta no se abra con el botón Atrás. Comprobar que no haya secretos en el paquete público.

## Equipo y tarjeta

En /admin#Barberos, edite los tres perfiles iniciales o añada otros hasta diez. Elija foto, nombre y disponibilidad. Las fotos se comprimen al guardar. Use un retrato vertical con transparencia para conservar el fondo animado. Si no hay foto se muestra un retrato ilustrativo. Un día sin horas es descanso. Las fechas bloqueadas del local y las de cada profesional se acumulan. Use Guardar equipo. Desactivar conserva las citas y el nombre original, revise las reservas abiertas en Agenda. Los perfiles comparten la administración, no reciben permisos por aparecer en la web.

En instalaciones anteriores ejecute la sentencia ALTER TABLE del final de server/schema.sql antes de actualizar. Las reservas previas se asignan al primer perfil. El cliente puede ver cupos sin sesión y debe entrar para reservar. Toque la tarjeta para ver el reverso con sellos.
