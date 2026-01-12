const db = require("../db");
const EstadoMultijugador = require("../models/Estado_multijugador");

module.exports = {
    async crearSesion(data) {
        const [result] = await db.query(
            "INSERT INTO sesion_multijugador (id_partida, jugadores_conectados) VALUES (?, ?)",
            [data.id_partida, data.jugadores_conectados || 0]
        );

        const id_sesion = result.insertId.toString();

        await EstadoMultijjugador.create({
            _id: id_sesion,
            jugadores: data.jugadores || [],
            estado_partida: "sincronizando",
            chat: [],
            logs_red: []
        });

        return { id_sesion: result.insertId };
    },

    async actualizarSesion(id_sesion, data) {
        await db.query(
            "UPDATE sesion_multijugador SET id_partida = ?, jugadores_conectados = ? WHERE id_sesion = ?",
            [data.id_partida, data.jugadores_conectados, id_sesion]
        );

        if (data.jugadores || data.estado_partida) {
            const update = {};
            if (data.jugadores) update.jugadores = data.jugadores;
            if (data.estado_partida) update.estado_partida = data.estado_partida;

            await EstadoMultijugador.findByIdAndUpdate(id_sesion.toString(), update);
        }

        return { ok: true };
    },

    async obtenerSesion(id_sesion) {
        const [rows] = await db.query(
            "SELECT * FROM sesion_multijugador WHERE id_session = ?",
            [id_sesion]
        );
        return rows[0] || null;
    }
};