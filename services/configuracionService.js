const db = require("../db");

module.exports = {
    async obtenerConfiguracion() {
        const [rows] = await db.query("SELECT * FROM configuracion_sistema LIMIT 1");
        return rows[0];
    },

    async actualizarConfiguracion(data) {
        const [rows] = await db.query("SELECT * FROM configuracion_sistema LIMIT 1");

        if (rows.length === 0) {
            await db.query(
                "INSERT INTO configuracion_sistema (controles_json, graficos, idioma) VALUES (?, ?, ?)",
                [JSON.stringify(data.controles_json), data.graficos, data.idioma]
            );
        } else {
            await db.query(
                "UPDATE configuracion_sistema SET controles_json=?, graficos=?, idioma=? WHERE id_configuracion_sistema=?",
                [
                    JSON.stringify(data.controles_json),
                    data.graficos,
                    data.idioma,
                    rows[0].id_configuracion_sistema
                ]
            );
        }

        return true;
    }
};