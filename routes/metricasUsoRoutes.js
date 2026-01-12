const express = require("express");
const router = express.Router();
const metricaController = require("../controllers/metricaUsoController");

router.post("/evento", metricaController.registrar);
router.get("/usuario/:id", metricaController.obtener);

module.exports = router;