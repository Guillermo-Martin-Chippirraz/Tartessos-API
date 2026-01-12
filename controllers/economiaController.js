const economiaService = require("../services/economiaService");

module.exports = {
    async ganar(req, res) {
        try {
            const { id_partida, moneda, cantidad } = req.body;

            if(!id_partida || !moneda || !cantidad)
                return res.status(400).send({ error: "Faltan parámetros" });

            const result = await economiaService.ganar(id_partida, moneda, cantidad);
            res.status(200).send(result);

        } catch (err) {
            res.status(500).send({ error: err.message });
        }
    },

    async comprar(req, res) {
        try {
            const { id_partida, id_item, cantidad } = req.body;

            if (!id_partida || !id_item || !cantidad)
                return res.status(400).send({ error: "Faltan parámetros" });

            const result = await economiaService.comprar(id_partida, id_item, cantidad)
            res.status(200).send(result);
        
        } catch (err) {
            res.status(500).send({ error: err.message });
        }
    },

    async intercambiar(req, res) {
        try {
            const { id_partida, origen, destino, cantidad, tasa } = req.body;

            if (!id_partida || !origen || !destino || !cantidad || !tasa)
                return res.status(400).send({ error: "Faltan parámetros" });

            const result = await economiaService.intercambiar(id_partida, origen, destino, cantidad, tasa)
            res.status(200).send(result);
        } catch (err) {
            res.status(500).send({ error: err.message });
        }
    },

    async actualizarSaldo(req, res) {
        try {
            const { id_partida, moneda, saldo } = req.body;

            if (!id_partida || !moneda || saldo === undefined)
                return res.status(400).send({ error: "Faltan parámetros" });

            const result = await economiaService.actualizarSaldo(id_partida, moneda, saldo);
            res.status(200).send(result);
        } catch (err) {
            res.status(500).send({ error: err.message });
        }
    }
};