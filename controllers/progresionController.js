const progresionService = require("../services/progresionService");

module.exports = {
    async experiencia(req, res) {
        const { id_usuario, xp_aventura, xp_personaje, id_personaje } = req.body;

        let result = {};

        if (xp_aventura) {
            result.aventura = await progresionService.agregarExperienciaAventura(id_usuario, xp_aventura);
        }

        if (xp_personaje && id_personaje) {
            result.aventura = await progresionService.agregarExperienciaPersonaje(id_usuario, id_personaje, xp_personaje);
        }

        res.send(result);
    },

    async habilidad(req, res) {
        const { id_usuario, id_personaje, codigo_habilidad } = req.body;
        const result = await progresionService.desbloquearHabilidad(id_usuario, id_personaje, codigo_habilidad);
        res.send(result);
    }
};