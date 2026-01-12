const preferenciasService = require("../services/preferenciasService");

module.exports = {
    async obtener(req, res) {
        try {
            const prefs = await preferenciasService.obtenerPreferencias(req.params.jugadorId);
            res.status(200).send(prefs);
        } catch (err) {
            res.status(500).send({ error: err.message });
        }
    },

    async actualizar(req, res) {
        try {
            const prefs = await preferenciasService.actualizarPreferencias(
                req.params.jugadorId,
                req.body
            );
            res.status(200).send({ error: err.message });
        } catch (err) {
            res.status(500).send({ error: err.message });
        }
    }
};