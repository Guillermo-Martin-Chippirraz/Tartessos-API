const express = require("express");
const router = express.Router();
const preferenciasController = require("../controllers/preferenciasController");

router.get("/:jugadorId", preferenciasController.obtener);
router.put("/:jugadorId", preferenciasController.actualizar);

module.exports = router;