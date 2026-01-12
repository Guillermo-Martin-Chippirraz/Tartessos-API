const db = require("../db");
const EstadoMultijugador = require("../models/Estado_multijugador");

module.exports = {
    async enviarMensaje(id_sesion, id_usuario, contenido, nombre_usuario) {
        await db.query(
            "INSERT INTO chat (id_usuario, id_sesion, contenido) VALUES (?, ?, ?)",
            [id_usuario, id_sesion, contenido]
        );

        await EstadoMultijugador.findByIdAndUpdate(
            id_sesion.toString(),
            {
                $push: {
                    chat: {
                        usuario: nombre_usuario || String(id_usuario),
                        mensaje: contenido,
                        hora: new Date()
                    }
                }
            }
        );

        return { ok: true };
    },

    async obtenerChat(id_sesion) {
        const [rows] = await db.query(
            "SELECT * FROM chat WHERE id_sesion = ? ORDER BY timestamp ASC",
            [id_sesion]
        );
        return rows;
    }
};