const progresionService = require("../services/progresionService");

module.exports = {
    async desbloquear(req, res) {
        const { id_usuario, codigo_logro, id_personaje } = req.body;
        const result = await progresionService.desbloquearLogro(id_usuario, codigo_logro, id_personaje);
        res.send(result);
    }
};