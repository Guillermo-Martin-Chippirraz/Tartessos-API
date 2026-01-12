const express = require("express");
const router = express.Router();
const progresionController = require("../controllers/progresionController");

router.post("/experiencia", progresionController.experiencia);
router.post("/habilidad", progresionController.habilidad);

module.exports = router;