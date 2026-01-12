const mongoose = require("mongoose");

const CombateSchema = new mongoose.Schema({
    partida_id: { type: String, required: true },
    modo: { type: String, enum: ["sigilo", "directo"], default: "sigilo" },

    estado_actual: {
        fase: { type: String, enum: ["sigilo", "directo", "finalizado"], default: "sigilo" },
        agro: { type: Boolean, default: false },
        resultado: { type: String, default: null },

        personajes: [
            {
                id_personaje: String,
                nombre: String,
                pv_actual: Number,
                pv_max: Number,
                mana_actual: Number,
                mana_max: Number,
                estado: String,
                buffs: [String],
                debuffs: [String]
            }
        ],

        enemigos: [
            {
                id_enemigo: String,
                tipo: String,
                pv_actual: Number,
                pv_max: Number,
                estado: String,
                agro: Boolean,
                buffs: [String],
                debuffs: [String]
            }
        ]
    },

    snapshot_estadisticas: {
        personajes: { type: Array, default: [] },
        enemigos: { type: Array, default: [] }
    },

    acciones: { type: Array, default: [] },

    evento_final: {
        tipo: { type: String, default: null },
        motivo: { type: String, default: null },
        timestamp: { type: Date, default: null }
    },

    fecha_inicio: { type: Date, default: Date.now }
});

module.exports = mongoose.model("Combate", CombateSchema);