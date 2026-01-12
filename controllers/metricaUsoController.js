const metricaService = require("../services/metricasService");

module.exports = {
    async registrar(req, res) {
        try {
            const { id_usuario, accion, valor } = req.body;

            const result = await metricaService.registrarMetrica(
                id_usuario,
                accion,
                valor || 0
            );

            res.send(result);
        } catch (err) {
            console.error(err);
            res.status(500).send({ error: "Error registrando métrica" });
        }
    },

    async obtener(req, res) {
        try {
            const id_usuario = req.params.id;
            const metricas = await metricaService.obtenerMetricasUsuario(is_usuario);
            res.send(metricas);
        } catch (err) {
            console.error(err);
            res.status(500).send({ error: "Error obteniendo métricas" });
        }
    }
};