const express = require("express");
const router = express.Router();
const chatController = require("../controllers/chatController");

router.post("/:sesionId", chatController.enviar);
router.get("/:sesionId", chatController.obtener);

module.exports = router;