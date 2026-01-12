// index.js
const express = require("express");
const connectDB = require("./mongodb");
const { ObjectId } = require("mongodb");

const app = express();
app.use(express.json());

let db;
(async () => {
  db = await connectDB();
})();

/* ===========================
   COMBATES
   =========================== */
app.post("/combates", async (req, res) => {
  try {
    const result = await db.collection("combates").insertOne(req.body);
    res.status(201).send({ id: result.insertedId });
  } catch (err) {
    res.status(400).send({ error: "Error al crear combate" });
  }
});

app.get("/combates", async (req, res) => {
  const combates = await db.collection("combates").find().toArray();
  res.json(combates);
});

/* ===========================
   MISIONES Y EVENTOS
   =========================== */
app.post("/misiones", async (req, res) => {
  const result = await db.collection("misiones").insertOne(req.body);
  res.status(201).send({ id: result.insertedId });
});

app.get("/misiones/:jugador_id", async (req, res) => {
  const misiones = await db.collection("misiones").find({ jugador_id: req.params.jugador_id }).toArray();
  res.json(misiones);
});

app.post("/eventos", async (req, res) => {
  const result = await db.collection("eventos").insertOne(req.body);
  res.status(201).send({ id: result.insertedId });
});

/* ===========================
   PROGRESO DEL JUGADOR
   =========================== */
app.get("/progresos/:id", async (req, res) => {
  const progreso = await db.collection("progresos").findOne({ _id: req.params.id });
  res.json(progreso || {});
});

app.put("/progresos/:id", async (req, res) => {
  await db.collection("progresos").updateOne(
    { _id: req.params.id },
    { $set: req.body }
  );
  res.send({ message: "Progreso actualizado" });
});

/* ===========================
   EVENTOS AUDIOVISUALES
   =========================== */
app.post("/eventos-audiovisuales", async (req, res) => {
  const result = await db.collection("eventos_audiovisuales").insertOne(req.body);
  res.status(201).send({ id: result.insertedId });
});

app.get("/eventos-audiovisuales", async (req, res) => {
  const eventos = await db.collection("eventos_audiovisuales").find().toArray();
  res.json(eventos);
});

/* ===========================
   PREFERENCIAS
   =========================== */
app.get("/preferencias/:id", async (req, res) => {
  const prefs = await db.collection("preferencias").findOne({ _id: req.params.id });
  res.json(prefs || {});
});

app.put("/preferencias/:id", async (req, res) => {
  await db.collection("preferencias").updateOne(
    { _id: req.params.id },
    { $set: req.body }
  );
  res.send({ message: "Preferencias actualizadas" });
});

/* ===========================
   ESTADO MULTIJUGADOR
   =========================== */
app.post("/estado-multijugador", async (req, res) => {
  const result = await db.collection("estado_multijugador").insertOne(req.body);
  res.status(201).send({ id: result.insertedId });
});

app.get("/estado-multijugador/:id", async (req, res) => {
  const estado = await db.collection("estado_multijugador").findOne({ _id: req.params.id });
  res.json(estado || {});
});

/* ===========================
   SERVER
   =========================== */
app.get("/", (req, res) => res.send("Servidor Mongo funcionando"));

app.listen(3000, () => console.log("🚀 API Mongo corriendo en http://localhost:3000"));
