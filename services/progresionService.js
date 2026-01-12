const db = require("../db");
const {
  calcularNivelAventura,
  calcularNivelPersonaje
} = require("../utils/xp_formulas");

module.exports = {
  /* ============================================================
     XP DE AVENTURA
     ============================================================ */
  async agregarExperienciaAventura(id_usuario, xpGanada) {
    const [rows] = await db.query(
      "SELECT xp_aventura FROM progresion_aventura WHERE id_usuario=?",
      [id_usuario]
    );

    let xp = rows.length === 0 ? 0 : rows[0].xp_aventura;
    xp += xpGanada;

    const { nivel, xp_restante } = calcularNivelAventura(xp);

    await db.query(
      "REPLACE INTO progresion_aventura (id_usuario, nivel_aventura, xp_aventura) VALUES (?, ?, ?)",
      [id_usuario, nivel, xp_restante]
    );

    return { nivel_aventura: nivel, xp_aventura: xp_restante };
  },

  /* ============================================================
     XP DE PERSONAJE
     ============================================================ */
  async agregarExperienciaPersonaje(id_usuario, id_personaje, xpGanada) {
    const [rows] = await db.query(
      "SELECT xp_personaje FROM progresion_personaje WHERE id_usuario=? AND id_personaje=?",
      [id_usuario, id_personaje]
    );

    let xp = rows.length === 0 ? 0 : rows[0].xp_personaje;
    xp += xpGanada;

    const { nivel, xp_restante } = calcularNivelPersonaje(xp);

    await db.query(
      "REPLACE INTO progresion_personaje (id_usuario, id_personaje, nivel_personaje, xp_personaje) VALUES (?, ?, ?, ?)",
      [id_usuario, id_personaje, nivel, xp_restante]
    );

    return { nivel_personaje: nivel, xp_personaje: xp_restante };
  },

  /* ============================================================
     DESBLOQUEAR HABILIDAD
     ============================================================ */
  async desbloquearHabilidad(id_usuario, id_personaje, codigo_habilidad) {
    const [[habilidad]] = await db.query(
      "SELECT id_habilidad, nivel_requerido FROM habilidad WHERE codigo=?",
      [codigo_habilidad]
    );

    if (!habilidad) throw new Error("Habilidad no existe");

    const [[progreso]] = await db.query(
      "SELECT nivel_personaje FROM progresion_personaje WHERE id_usuario=? AND id_personaje=?",
      [id_usuario, id_personaje]
    );

    if (!progreso) throw new Error("El personaje no tiene progresión");

    if (progreso.nivel_personaje < habilidad.nivel_requerido) {
      throw new Error("Nivel insuficiente para desbloquear esta habilidad");
    }

    await db.query(
      "INSERT IGNORE INTO habilidad_personaje (id_usuario, id_personaje, id_habilidad) VALUES (?, ?, ?)",
      [id_usuario, id_personaje, habilidad.id_habilidad]
    );

    return { ok: true, habilidad: codigo_habilidad };
  },

  /* ============================================================
     DESBLOQUEAR LOGRO
     ============================================================ */
  async desbloquearLogro(id_usuario, codigo_logro, id_personaje) {
    const [[logro]] = await db.query(
      "SELECT id_logro, xp_aventura, xp_personaje FROM logro WHERE codigo=?",
      [codigo_logro]
    );

    if (!logro) throw new Error("Logro no existe");

    await db.query(
      "INSERT IGNORE INTO logro_usuario (id_usuario, id_logro) VALUES (?, ?)",
      [id_usuario, logro.id_logro]
    );

    let aventura = null;
    if (logro.xp_aventura > 0) {
      aventura = await this.agregarExperienciaAventura(id_usuario, logro.xp_aventura);
    }

    let personaje = null;
    if (logro.xp_personaje > 0 && id_personaje) {
      personaje = await this.agregarExperienciaPersonaje(id_usuario, id_personaje, logro.xp_personaje);
    }

    return { ok: true, aventura, personaje };
  }
};
