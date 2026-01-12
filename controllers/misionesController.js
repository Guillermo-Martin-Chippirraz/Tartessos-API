const misionesService = require("../services/misionesService");

module.exports = {
    async aceptar(req, res) {
        try {
            const mision = await misionesService.aceptarMision(req.body);
            res.status(201).send(mision);
        } catch (err) {
            res.status(400).send({ error: err.message });
        }
    },

    async completarObjetivo(req, res) {
        try {
            const mision = await misionesService.completarObjetivo(
                req.params.id,
                req.params.objId
            );
            res.status(200).send(mision);
        } catch (err) {
            res.status(400).send({ error: err.message });
        }
    },

    async progreso(req, res) {
        try {
            const mision = await misionesService.actualizarProgreso(
                req.params.id,
                req.body.objetivos
            );
            res.status(200).send(mision);
        } catch (err) {
            res.status(400).send({ error: err.message });
        }
    }
};