const sesionesService = require("../services/sesionesService");

module.exports = {
    async crear(req, res) {
        try {
            const sesion = await sesionesService.crearSesion(req.body);
            res.send(sesion);
        } catch (err) {
            console.error(err);
            res.status(500).send({ error: "Error creando sesión" });
        }
    },

    async actualizar(req, res) {
        try {
            const result = await sesionesService.actualizarSesion(req.params.id, req.body);
            res.send(result);
        } catch (err) {
            console.error(err);
            res.status(500).send({ error: "Error actualizando sesión" });
        }
    },

    async obtener(req, res) {
        try {
            const sesion = await sesionesService.obtenerSesion(req.params.id);
            if (!sesion) return res.status(404).send({ error: "Sesión no encontrada" });
            res.send(sesion);
        } catch (err) {
            console.error(err);
            res.status(500).send({ error: "Error obteniendo sesión" });
        }
    }
};