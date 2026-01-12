const mongoose = require("mongoose");

const PreferenciasSchema = new mongoose.Schema({
    _id: String,
    ui: {
        brillo: Number,
        tamaño_texto: String,
        modo_daltonico: Boolean
    },
    sonido: {
        volumen_musica: Number,
        volumen_efectos: Number
    },
    controles: {
        tecla_accion: String,
        tecla_inventario: String
    }
});

module.exports = mongoose.model("Preferencias", PreferenciasSchema);