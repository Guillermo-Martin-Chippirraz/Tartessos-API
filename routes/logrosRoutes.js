const express = require("express");
const router = express.Router();
const logrosController = require("../controllers/logrosController");

router.post("/desbloquear", logrosController.desbloquear);

module.exports = router;