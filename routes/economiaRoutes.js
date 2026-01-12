const express = require("express");
const router = express.Router();
const economiaController = require("../controllers/economiaController");
const auth = require("../middlewares/auth");

router.post("/ganar", auth, economiaController.ganar);
router.post("/comprar", auth, economiaController.comprar);
router.post("/intercambiar", auth, economiaController.intercambiar);
router.put("/saldo", auth, economiaController.actualizarSaldo);

module.exports = router;