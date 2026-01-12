const eventosService = require("../services/eventosService");

module.exports = {
    async obtener(req, res) {
        try {
            const evento = await eventosService.obtenerEvento(req.params.id);
            res.status(200).send(evento);
        } catch (err) {
            res.status(404).send({ error: err.message });
        }
    }
};