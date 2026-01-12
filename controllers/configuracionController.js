const configuracionService = require("../services/configuracionService");

module.exports = {
    async obtener(req, res) {
        try {
            const config = await configuracionService.obtenerConfiguracion();
            res.status(200).send(config);
        } catch (err) {
            res.status(500).send({ error: err.message });
        }
    },

    async actualizar(req, res) {
        try {
            await configuracionService.actualizarConfiguracion(req.body);
            res.status(200).send({ ok: true });
        } catch (err) {
            res.status(500).send({ error: err.message });
        }
    }
};