const express = require("express");
const router = express.Router();

const combateController = require("../controllers/combateController");
const { validarInicio } = require("../validators/combateValidator");

router.post("/iniciar", validarInicio, combateController.iniciar);
router.get("/:id", combateController.obtener);
router.put("/:id/accion", combateController.accion);

module.exports = router;