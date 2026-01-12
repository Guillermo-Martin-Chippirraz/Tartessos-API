const mongoose = require("mongoose");

const EventoSchema = new mongoose.Schema({
    _id: String,
    nombre: String,
    condiciones: [String],
    dialogo: [String],
    acciones: [String]
});

module.exports = mongoose.model("Evento", EventoSchema);