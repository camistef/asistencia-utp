/**
 * Estadísticas para el "Resumen general" de los paneles (admin y docente).
 *
 * Usa la misma regla que la Consulta: por cada sesión, se esperan todos los
 * alumnos del grupo; si un alumno no se registró, cuenta como falta.
 * Solo cuenta sesiones cerradas (una sesión abierta todavía está en curso).
 * Un docente solo ve sus propias sesiones; el administrador ve todo.
 */
const pool = require('../config/db');

const UMBRAL_RIESGO = 80; // % mínimo de asistencia recomendado

/** Porcentaje con un decimal (0 si no hay datos). */
function pct(parte, total) {
  return total ? Math.round((parte / total) * 1000) / 10 : 0;
}

/** Condición y parámetros según el rol del usuario. */
function filtroUsuario(usuario) {
  return usuario.rol === 'admin'
    ? { where: "s.estado = 'cerrada'", params: [] }
    : { where: "s.estado = 'cerrada' AND s.docente_id = ?", params: [usuario.id] };
}

/**
 * Regresa todo lo necesario para el resumen y las gráficas:
 *  - global:   sesiones, esperados, asistencias, faltas, porcentaje, riesgo
 *  - porDia:   % de asistencia por día (últimos 10 días con clases)
 *  - porGrupo: % por grupo (admin) o por clase grupo·materia (docente)
 *  - metodo:   registros con tarjeta vs. captura manual
 *  - riesgo:   alumnos por debajo del umbral (los 5 más bajos)
 */
async function resumenGeneral(usuario) {
  const { where, params } = filtroUsuario(usuario);
  const esAdmin = usuario.rol === 'admin';

  // Por sesión: alumnos esperados y presentes. Es la base de todo lo demás.
  const [sesiones] = await pool.query(
    `SELECT s.id, DATE_FORMAT(s.fecha_inicio, '%Y-%m-%d') AS fecha,
            g.nombre AS grupo, m.nombre AS materia,
            (SELECT COUNT(*) FROM alumno_grupo ag WHERE ag.grupo_id = s.grupo_id) AS esperados,
            (SELECT COUNT(*) FROM asistencias a WHERE a.sesion_id = s.id)         AS presentes
     FROM sesiones s
     JOIN grupos g   ON g.id = s.grupo_id
     JOIN materias m ON m.id = s.materia_id
     WHERE ${where}
     ORDER BY s.fecha_inicio`,
    params
  );

  // Totales
  const esperados = sesiones.reduce((t, s) => t + Number(s.esperados), 0);
  const presentes = sesiones.reduce((t, s) => t + Number(s.presentes), 0);

  // Por día (últimos 10 días que tuvieron clase)
  const dias = new Map();
  sesiones.forEach((s) => {
    const d = dias.get(s.fecha) || { fecha: s.fecha, esperados: 0, presentes: 0, sesiones: 0 };
    d.esperados += Number(s.esperados);
    d.presentes += Number(s.presentes);
    d.sesiones += 1;
    dias.set(s.fecha, d);
  });
  const porDia = [...dias.values()].slice(-10).map((d) => ({ ...d, porcentaje: pct(d.presentes, d.esperados) }));

  // Por grupo (admin) o por clase (docente)
  const grupos = new Map();
  sesiones.forEach((s) => {
    const clave = esAdmin ? s.grupo : `${s.grupo} · ${s.materia}`;
    const g = grupos.get(clave) || { nombre: clave, esperados: 0, presentes: 0, sesiones: 0 };
    g.esperados += Number(s.esperados);
    g.presentes += Number(s.presentes);
    g.sesiones += 1;
    grupos.set(clave, g);
  });
  const porGrupo = [...grupos.values()]
    .map((g) => ({ ...g, porcentaje: pct(g.presentes, g.esperados) }))
    .sort((a, b) => b.porcentaje - a.porcentaje);

  // Tarjeta vs. manual
  const [[metodo]] = await pool.query(
    `SELECT COALESCE(SUM(a.metodo = 'tarjeta'), 0) AS tarjeta,
            COALESCE(SUM(a.metodo = 'manual'), 0)  AS manual
     FROM asistencias a JOIN sesiones s ON s.id = a.sesion_id
     WHERE ${where}`,
    params
  );

  // Alumnos en riesgo: % por alumno en todas sus clases
  const [alumnos] = await pool.query(
    `SELECT al.matricula, al.nombre, g.nombre AS grupo,
            COUNT(s.id) AS sesiones, COUNT(asi.id) AS asistencias
     FROM sesiones s
     JOIN grupos g        ON g.id = s.grupo_id
     JOIN alumno_grupo ag ON ag.grupo_id = s.grupo_id
     JOIN alumnos al      ON al.id = ag.alumno_id AND al.activo = 1
     LEFT JOIN asistencias asi ON asi.sesion_id = s.id AND asi.alumno_id = al.id
     WHERE ${where}
     GROUP BY al.id, g.id, al.matricula, al.nombre, g.nombre`,
    params
  );
  const conPct = alumnos.map((a) => ({ ...a, porcentaje: pct(a.asistencias, a.sesiones) }));
  const enRiesgo = conPct.filter((a) => a.porcentaje < UMBRAL_RIESGO).sort((a, b) => a.porcentaje - b.porcentaje);

  return {
    umbral: UMBRAL_RIESGO,
    global: {
      sesiones: sesiones.length,
      esperados,
      asistencias: presentes,
      faltas: esperados - presentes,
      porcentaje: pct(presentes, esperados),
      alumnos: conPct.length,
      enRiesgo: enRiesgo.length
    },
    porDia,
    porGrupo,
    metodo: {
      tarjeta: Number(metodo.tarjeta),
      manual: Number(metodo.manual),
      pctTarjeta: pct(Number(metodo.tarjeta), Number(metodo.tarjeta) + Number(metodo.manual))
    },
    riesgo: enRiesgo.slice(0, 5)
  };
}

module.exports = { resumenGeneral };
