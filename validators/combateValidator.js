module.exports = {
    validarInicio(req, res, next) {
        const { partida_id, snapshot_estadisticas, enemigos } = req.body;

        if (!partida_id)
            return res.status(400).send({ error: "Falta partida_id" });

        if (!snapshot_estadisticas || !snapshot_estadisticas.personajes)
            return res.status(400).send({ error: "Faltan snapshot_estadisticas.personajes" });

        if (!enemigos || !Array.isArray(enemigos))
            return res.status(400).send({ error: "Faltan enemigos" });

        next();
    }
};