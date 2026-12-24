export function letter(a, origin, token) {
  const when = new Date(+a.starts).toLocaleString("es-CO", {
    timeZone: "America/Bogota",
    dateStyle: "long",
    timeStyle: "short",
  });
  const url = origin + "/cita#" + token;
  return {
    subject: "Confirma tu cita · " + a.brand.replace(/[\r\n]/g, " "),
    to: a.email,
    text: `Hola, ${a.name}.\n\n${a.service} con ${a.barber_name} · ${when} (Colombia)\n${a.brand} · ${a.location}\n\nConfirma o cancela aquí en los próximos 15 minutos o antes del inicio, lo que ocurra primero.\n${url}\n\nPara cancelar después de confirmar, entra a tu cuenta. Si no solicitaste la reserva puedes ignorar el mensaje.`,
  };
}
