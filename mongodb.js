// mongodb.js
const { MongoClient } = require("mongodb");

const uri = "mongodb://localhost:27017";
const client = new MongoClient(uri);

let db;

async function connectDB() {
  if (!db) {
    await client.connect();
    db = client.db("tartessos_docs"); // nombre de tu base de datos documental
    console.log(" Conectado a MongoDB");
  }
  return db;
}

module.exports = connectDB;
