const mongoose = require("mongoose");

const ObjetivoSchema = new mongoose.Schema({
    id: String,
    descripcion: String,
    completado: { type: Boolean, default: false }
});

const MisionSchema = new mongoose.Schema({
    jugador_id: String,
    titulo: String,
    descripcion: String,
    estado: { type: String, enum: ["activa", "completada"], default: "activa" },
    objetivos: [ObjetivoSchema],
    eventos_desbloqueados: [String],
    fecha_aceptada: { type: Date, default: Date.now }
});

module.exports = mongoose.model("Mision", MisionSchema);