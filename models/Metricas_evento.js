const mongoose = require("mongoose");

const MetricasEventosSchema = new mongoose.Schema({
    id_usuario: Number,
    id_sesion: Number,
    tipo: String,
    payload: Object,
    timestamp: { type: Date, default: Date.now }
}, { collection: "metricass_eventos" });

module.exports = mongoose.model("MetricasEventos", MetricasEventosSchema);