import { esc } from "./art.js";
export function legal(c, path) {
  const owner = c.responsible || c.name;
  const info = {
    privacidad: [
      "Política de privacidad",
      "privacy",
      [
        [
          "Responsable y alcance",
          owner +
            " administra los datos de las personas que se registran, reservan o participan en el club. Esta política aplica a la web y a los correos de servicio.",
        ],
        [
          "Qué recogemos",
          "Nombre, correo, credencial protegida, fecha de autorización, identificador de socio, relación de invitación, reservas, estado de asistencias, sellos y canjes. Para limitar abusos se registran temporalmente identificadores derivados de las solicitudes. Evita incluir datos sensibles en los formularios.",
        ],
        [
          "Finalidades y autorización",
          "Usamos los datos para identificarte, gestionar horarios y avisos, confirmar la asistencia, reconocer beneficios, atender solicitudes y proteger las cuentas. Puedes abstenerte de crear una cuenta. Sin los datos obligatorios no podemos prestar el servicio de reserva en línea. No usamos esta autorización para publicidad.",
        ],
        [
          "Proveedores y seguridad",
          "El alojamiento, la base de datos y el correo pueden estar a cargo de proveedores tecnológicos que procesan información fuera de Colombia. Limitamos los accesos por rol y protegemos las sesiones. No vendemos tus datos. Si sospechas uso indebido, comunícalo al responsable.",
        ],
        [
          "Conservación",
          "Conservamos la información durante la relación de servicio y mientras sea necesaria para resolver reclamaciones o deberes legales. Después debe eliminarse o anonimizarse. Puedes solicitar el cierre de la cuenta por los canales indicados.",
        ],
        [
          "Titulares",
          "Aplicamos los principios de la Ley 1581 de 2012 y sus normas reglamentarias. Consulta la página de tratamiento para conocer cómo ejercer tus derechos. La reserva autónoma está dirigida a mayores de edad.",
        ],
      ],
    ],
    terminos: [
      "Términos y condiciones",
      "terms",
      [
        [
          "Servicio y alcance",
          "La web permite solicitar turnos presenciales en " +
            c.name +
            ". Las fechas y horas corresponden a Colombia y los precios se expresan en pesos colombianos. El pago se acuerda en el establecimiento. Esta web no cobra ni almacena datos de tarjetas bancarias.",
        ],
        [
          "Reservas y cambios",
          "Elige servicio y hora. Debes confirmar en tu cuenta o, si el servicio de correo está activo, mediante el enlace enviado a tu correo dentro de los 15 minutos siguientes y antes del inicio. Las reservas sin confirmar expiran. Puedes cancelar en tu cuenta antes de la cita y reservar otro horario. Si el establecimiento necesita cambiar la cita, deberá contactarte.",
        ],
        [
          "Cuenta",
          "Usa tu propio correo, mantén en secreto tu contraseña y cierra la sesión en equipos compartidos. No está permitido automatizar reservas, interferir con el servicio ni usar códigos ajenos. Comunica errores para su revisión.",
        ],
        [
          "Club de visitas",
          "Cada servicio confirmado y completado aporta un sello tras validar el código de siete minutos entregado por el barbero. Puedes solicitarlo durante las 24 horas siguientes al final previsto. La regla publicada es " +
            c.goal +
            " sellos por " +
            c.reward +
            ". El equipo verifica la cuenta y descuenta los sellos al entregar el premio. Se conserva el excedente. Los sellos no equivalen a dinero.",
        ],
        [
          "Invitaciones y beneficios",
          "Cuando esté activo el programa, cada cliente invitado y su patrocinador reciben un sello adicional después de la primera visita validada. No se admiten autorreferidos ni cuentas duplicadas para simular visitas. Los cambios deben comunicarse respetando los derechos adquiridos y las condiciones ofrecidas.",
        ],
        [
          "Atención",
          "Para dudas, correcciones o reclamos indica la fecha y el servicio por los canales del establecimiento. Estas condiciones no limitan los derechos irrenunciables del consumidor.",
        ],
      ],
    ],
    datos: [
      "Tratamiento de datos y cookies",
      "cookies",
      [
        [
          "Autorización",
          "Al marcar la casilla de registro autorizas el tratamiento descrito en la política de privacidad. Registramos la fecha de aceptación. Las consultas al catálogo no exigen registro. Los avisos de reserva se limitan al servicio solicitado.",
        ],
        [
          "Tus derechos",
          "Puedes conocer, actualizar y rectificar tus datos, solicitar prueba de la autorización, conocer su uso, acceder gratuitamente a ellos y, cuando proceda, pedir su supresión o revocar la autorización. Los deberes legales o contractuales pueden limitar la supresión.",
        ],
        [
          "Cómo solicitarlo",
          "Contacta a " +
            owner +
            " con tu nombre, correo de cuenta, descripción de la solicitud y forma de respuesta. Para un reclamo adjunta los soportes pertinentes. Verificaremos tu identidad de manera proporcional. No envíes claves ni códigos de corte.",
        ],
        [
          "Plazos y reclamaciones",
          "Según los artículos 14 y 15 de la Ley 1581 de 2012, las consultas se atienden en hasta diez días hábiles y los reclamos completos en hasta quince. Si se requiere prórroga, se informarán el motivo y la fecha de respuesta dentro del límite adicional de cinco y ocho días hábiles, respectivamente. Agotado el trámite ante el responsable o encargado, puedes acudir a la Superintendencia de Industria y Comercio.",
        ],
        [
          "Tecnologías necesarias",
          "La cookie de sesión de primera parte dura hasta 30 días. Es inaccesible para los scripts de la página y se invalida al cerrar sesión. El navegador guarda temporalmente la invitación de registro en la pestaña. No incorporamos píxeles publicitarios ni analítica de terceros.",
        ],
        [
          "Control y cambios",
          "Puedes borrar o bloquear cookies en tu navegador. En ese caso no podrás mantener la sesión. Se comunicarán cambios sustanciales y se solicitará una nueva autorización cuando corresponda.",
        ],
      ],
    ],
  };
  const [title, key, parts] = info[path];
  return `<article class="legal narrow"><a href="/">← Inicio</a><h1>${title}</h1><p>Versión del 24 de diciembre de 2026</p>${parts.map(([h, p]) => "<h2>" + esc(h) + "</h2><p>" + esc(p) + "</p>").join("")}<p class="lines">${esc(c[key])}</p><h2>Contacto del responsable</h2><p>${[owner, c.contact, c.phone, c.location].filter(Boolean).map(esc).join("<br>")}</p><a href="https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=49981">Consultar la Ley 1581 de 2012 ↗</a></article>`;
}
