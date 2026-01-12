const express = require("express");
const router = express.Router();
const logRedController = require("../controllers/logRedController");

router.post("/logs", logRedController.registrar);

module.exports = router;