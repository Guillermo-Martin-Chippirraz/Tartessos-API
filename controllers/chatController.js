const chatService = require("../services/chatService");

module.exports = {
    async enviar(req, res) {
        try {
            const { id_usuario, contenido, nombre_usuario } = req.body;
            const result = await chatService.enviarMensaje(
                req.params.sesionId,
                id_usuario,
                contenido,
                nombre_usuario
            );
            res.send(result);
        } catch (err) {
            console.error(err);
            res.status(500).send({ error: "Error enviando mensaje" });
        }
    },

    async obtener(req, res) {
        try {
            const chat = await chatService.obtenerChat(req.params.sesionId);
            res.send(chat);
        } catch (err) {
            console.error(err);
            res.status(500).send({ error: "Error obteniendo chat" });
        }
    }
};