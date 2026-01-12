const mongoose = require("mongoose");

const EstadoMultijugadorSchema = new mongoose.Schema({
    _id: String,
    jugadores: [
        {
            id: String,
            nombre: String,
            estado: String
        }
    ],
    estado_partida: String,
    chat: [
        {
            usuario: String,
            mensaje: String,
            hora: Date
        }
    ],
    logs_red: [
        {
            evento: String,
            timestamp: Date
        }
    ]  
}, { collection: "estado_multijugador" });

module.exports = mongoose.model("EstadoMultijugador", EstadoMultijugadorSchema);