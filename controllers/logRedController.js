const logRedService = require("../services/logRedService");

module.exports = {
    async registrar(req, res) {
        try {
            const { id_sesion, evento } = req.body;
            const result = await logRedService.registrarLog(id_sesion, evento);
            res.send(result);
        } catch (err) {
            console.error(err);
            res.status(500).send({ error: "Error registrando log de red" });
        }
    }
};