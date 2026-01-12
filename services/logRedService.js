const db = require("../db");
const EstadoMultijugador = require("../models/Estado_multijugador");

module.exports = {
    async registrarLog(id_sesion, evento) {
        await db.query(
            "INSERT INTO log_red (id_sesion, evento) VALUES (?, ?)",
            [id_sesion, evento]
        );

        await EstadoMultijugador.findByIdAndUpdate(
            id_sesion.toString(),
            {
                $push: {
                    logs_red: {
                        evento,
                        timestamp: new Date()
                    }
                }
            }
        );

        return { ok: true };
    }
};