const express = require("express");
const router = express.Router();
const configuracionController = require("../controllers/configuracionController");

router.get("/", configuracionController.obtener);
router.put("/", configuracionController.actualizar);

module.exports = router;