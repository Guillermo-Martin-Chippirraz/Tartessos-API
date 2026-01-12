const combateService = require("../services/combateService");

module.exports = {
    async iniciar(req, res) {
        try {
            const combate = await combateService.iniciarCombate(req.body);
            res.status(201).send(combate);
        } catch (err) {
            res.status(500).send({ error: err.message });
        }
    },

    async obtener(req, res) {
        try {
            const combate = await combateService.obtenerCombate(req.params.id);
            res.status(200).send(combate);
        } catch (err) {
            res.status(404).send({ error: err.message });
        }
    },

    async accion(req, res) {
        try {
            const combate = await combateService.resolverAccion(req.params.id, req.body);
            res.status(200).send(combate);
        } catch (err) {
            res.status(400).send({ error: err.message });
        }
    }
};