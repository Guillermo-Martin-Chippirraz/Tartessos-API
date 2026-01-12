const Evento = require("../models/Evento");

module.exports = {
    async obtenerEvento(id) {
        const evento = await Evento.findById(id);
        if (!evento) throw new Error("Evento no encontrado");
        return evento;
    }
}