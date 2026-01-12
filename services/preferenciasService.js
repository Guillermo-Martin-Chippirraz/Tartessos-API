const Preferencias = require("../models/Preferencias");

module.exports = {
    async obtenerPreferencias(jugadorId) {
        let prefs = await Preferencias.findById(jugadorId);

        if (!prefs) {
            prefs = await Preferencias.create({
                _id: jugadorId,
                ui: { brillo: 50, tamaño_texto: "mediano", modo_daltonico: false },
                sonido: { volumen_musica: 100, volumen_efectos: 100 },
                controles: { tecla_accion: "E", tecla_inventario: "I" }
            });
        }

        return prefs;
    },

    async actualizarPreferencias(jugadorId, data) {
        return await Preferencias.findByIdAndUpdate(jugadorId, data, { new: true });
    }
};