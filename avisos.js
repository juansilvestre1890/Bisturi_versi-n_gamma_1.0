// Qué mensajes de estado se enseñan en el aviso flotante y de qué color.
// 'malo' (rojo): algo falló o no se pudo hacer. 'ojo' (azul): falta un paso, o se hizo pero hay algo que revisar.
// 'bien' (verde): se guardó un archivo. null: informativo, no se enseña.
const MALO = /no se aplic|no se pudo|\berror(es)?\b|fall[óo]\b|no cabe|demasiado grande|rechazad|no se separaría|no atraviesa|se cruzan?\b|no pude|no es posible|no se puede\b|no válid|inválid|cancelad[oa]s?( antes[^:]*)?: |cancelada antes|descartado: |no apta|no se (modificó|separó) |sin modificar: |no contiene ningun/i;
const OJO = /^(selecciona |abre |importa |primero |marca (primero|una)|pinta primero|vuelve a la vista|regresa |desactiva |desbloquea |sal de |termina |finaliza |reúne |aplica la def|elige (un|primero)|espera a que|introduce |indica |para (unir|el bisturí booleano) hacen|toca (al menos|justo|primero|otra vez)|la (cama|pieza|selección|región|zona|holgura|malla|cuña) (no|cambió|que estabas|es muy|abarca|admite|tocada ya|debe|contiene)|las piezas no tienen|esta cama|esa (línea|parte)|esas dos|ese objeto|solo hay una|no hay |no hubo|no queda|no se encontr|ahí (no|el corte)|así el corte|el (trazo no|plano no|modelo no|espesor|borde ya no|punto sigue)|debe conservarse|ningún plano|cambiar el número|después de restar|separación limitada|se encontraron triáng|algún punto|raya: (la línea|no se)|bisturí imán: no|pincel: pieza no|pincel inteligente: (cierra|elige|esa región|espera|toca))/i;
const REVISAR = /atención:|, pero |advertencia|faltan texturas|se descartaron \d|no se incluy|se cruzan|requieren atención/i;
const HECHO = /^(separación hecha|importación completada|corte .{0,20}hech|listo:|zip |3mf con|distribución|posición act)/i;
const GUARDADO = /^(zip |3mf con colores guardado|cama exportada|stl de la malla|\d+ stl |informe general)/i;
export function tipoAviso(texto) {
  let t = String(texto || '').trim();
  if (!t || /…$/.test(t)) return null;
  t = t.replace(/\bsin (errores|defectos|fallos)[^.;]*/gi, '').replace(/aunque tengan defectos/gi, '');
  const hecho = HECHO.test(t);
  if (MALO.test(t)) return hecho ? 'ojo' : 'malo';
  if (OJO.test(t) || REVISAR.test(t)) return 'ojo';
  return GUARDADO.test(t) ? 'bien' : null;
}
