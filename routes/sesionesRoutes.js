const express = require("express");
const router = express.Router();
const sesionesController = require("../controllers/sesionesController");

router.post("/", sesionesController.crear);
router.put("/:id", sesionesController.actualizar);
router.get("/:id", sesionesController.obtener);

module.exports = router;