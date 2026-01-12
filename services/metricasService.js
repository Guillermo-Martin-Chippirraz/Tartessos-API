const db = require("../db");

module.exports = {
    async registrarMetrica(id_usuario, accion, valor) {
        await db.query(
            "INSERT INTO metrica_uso (id_usuario, accion, valor) VALUES (?, ?, ?)",
            [id_usuario, accion, valor]
        );

        return { ok: true };
    },

    async obtenerMetricasUsuario(id_usuario) {
        const [rows] = await db.query(
            "SELECT * FROM metrica_uso WHERE id_usuario = ? ORDER BY timestamp DESC",
            [id_usuario]
        );
        return rows;
    }
};