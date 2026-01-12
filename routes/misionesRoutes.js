const express = require("express");
const router = express.Router();
const misionesController = require("../controllers/misionesController");

router.post("/aceptar", misionesController.aceptar);
router.put("/:id/objetivos/:objId", misionesController.completarObjetivo);
router.put("/:id/progreso", misionesController.progreso);

module.exports = router;