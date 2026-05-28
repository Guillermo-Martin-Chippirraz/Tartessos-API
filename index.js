const express = require('express');
const bodyParser = require('body-parser');
const pool = require('./db');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { error } = require('console');
const nodemailer = require('nodemailer');
const auth = require('./middleware/auth');
require('dotenv').config();
const moment = require('moment');
const economiaRoutes = require("./routes/economiaRoutes");
const combateRoutes = require("./routes/combateRoutes");
const misionesRoutes = require("./routes/misionesRoutes");
const eventosRoutes = require("./routes/eventosRoutes");
const preferenciasRoutes = require("./routes/preferenciasRoutes");
const configuracionRoutes = require("./routes/configuracionRoutes");
const progresionRoutes = require("./routes/progresionRoutes");
const logrosRoutes = require("./routes/logrosRoutes");
const sesionesRoutes = require("./routes/sesionesRoutes");
const chatRoutes = require("./routes/chatRoutes");
const redRoutes = require("./routes/redRoutes");
const metricasUsoRoutes = require("./routes/metricasUsoRoutes");

const JWT_SECRET = process.env.JWT_SECRET || 'Louvre2';
const JWT_EXPIRES = process.env.JWT_EXPIRES || '1h';

const app = express();
app.use(bodyParser.json());
app.use("/economia", economiaRoutes);
app.use("/api/v1/combate", combateRoutes);
app.use("/api/v1/misiones", misionesRoutes);
app.use("/api/v1/eventos", eventosRoutes);
app.use("/api/v1/preferencias", preferenciasRoutes);
app.use("/api/v1/configuracion", configuracionRoutes);
app.use("/api/v1/progresion", progresionRoutes);
app.use("api/v1/logros", logrosRoutes);
app.use("/api/v1/sesiones", sesionesRoutes);
app.use("/api/v1/chat", chatRoutes);
app.use("/api/v1/red", redRoutes);
app.use("/api/v1/metricas", metricasUsoRoutes);

app.post('/signup', async (req, res) => {
  const { username, email, password, birthdate, idioma, zona_horaria, discapacidades } = req.body;

  try {
    // 1. Validar y normalizar fecha de nacimiento
    const formatos = ["DD/MM/YYYY", "YYYY-MM-DD", "MM/DD/YYYY"];
    const fecha = moment(birthdate, formatos, true);
    if (!fecha.isValid()) {
      return res.status(400).send({ error: "Formato de fecha inválido" });
    }
    const fechaSQL = fecha.format("YYYY-MM-DD");

    // 2. Comprobar si usuario o email ya existen
    const [exist] = await pool.query(
      "SELECT 1 FROM usuario WHERE email = ? OR nombre_usuario = ?",
      [email, username]
    );
    if (exist.length > 0) {
      return res.status(409).send({ error: "Usuario/correo ya en uso" });
    }

    // 3. Generar id_usuario y hash de contraseña
    const idUsuario = await generarIdUsuario(zona_horaria, pool);
    const hash = await bcrypt.hash(password, 10);

    // 4. Insertar usuario SIN credencial ni configuración aún
    await pool.query(
      `INSERT INTO usuario 
        (id_usuario, nombre_usuario, email, fecha_nacimiento, fecha_registro, aceptacion_terminos, id_credencial, id_configuracion_sistema) 
       VALUES (?, ?, ?, ?, NOW(), ?, NULL, NULL)`,
      [
        idUsuario,
        username,
        email,
        fechaSQL,
        1 // aceptacion_terminos: de momento lo ponemos a 1; si tienes el dato en el body, úsalo aquí
      ]
    );

    // 5. Insertar credencial (sin id_usuario, porque tu tabla no lo tiene)
    const [credResult] = await pool.query(
      "INSERT INTO credencial (hash_password, token_recuperacion, ultimo_login) VALUES (?, NULL, NULL)",
      [hash]
    );
    const idCredencial = credResult.insertId;

    // 6. Insertar configuración de sistema (sin id_usuario, porque la relación se guarda en usuario)
    const [confResult] = await pool.query(
      "INSERT INTO configuracion_sistema (controles_json, graficos, idioma) VALUES (?, ?, ?)",
      [JSON.stringify({}), "medio", idioma || "es"]
    );
    const idConfig = confResult.insertId;


    // 7. Actualizar usuario con las FK correctas
    await pool.query(
      "UPDATE usuario SET id_credencial = ?, id_configuracion_sistema = ? WHERE id_usuario = ?",
      [idCredencial, idConfig, idUsuario]
    );


    res.status(200).send({
      message: "Usuario creado correctamente",
      id_usuario: idUsuario,
      id_credencial: idCredencial,
      id_configuracion_sistema: idConfig
    });
  } catch (err) {
    console.error(err);
    res.status(400).send({ error: "Validación fallida" });
  }
});

app.post('/login', async (req, res) => {
  const { identifier, password } = req.body;

  if (!identifier || !password) {
    return res.status(400).send({ error: "Usuario/email y contraseña son obligatorios" });
  }

  try {
    const [rows] = await pool.query(
      `SELECT 
          u.id_usuario,
          u.nombre_usuario,
          u.email,
          u.id_credencial,
          c.hash_password
       FROM usuario u
       JOIN credencial c ON u.id_credencial = c.id_credencial
       WHERE u.email = ? OR u.nombre_usuario = ?`,
      [identifier, identifier]
    );

    if (rows.length === 0) {
      return res.status(401).send({ error: "Credenciales incorrectas" });
    }

    const usuario = rows[0];

    const match = await bcrypt.compare(password, usuario.hash_password);
    if (!match) {
      return res.status(401).send({ error: "Credenciales incorrectas" });
    }

    // Actualizar ultimo_login en credencial usando id_credencial
    await pool.query(
      "UPDATE credencial SET ultimo_login = NOW() WHERE id_credencial = ?",
      [usuario.id_credencial]
    );

    const token = jwt.sign(
      {
        id_usuario: usuario.id_usuario,
        email: usuario.email,
        nombre_usuario: usuario.nombre_usuario
      },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES }
    );

    res.status(200).send({ token });
  } catch (err) {
    console.error(err);
    res.status(400).send({ error: "Error en validación" });
  }
});

app.post('/forgot-password', async (req, res) => {
    const { email } = req.body;

    if (!email) {
        return res.status(400).send({ error: "El email es obligatorio" });
    }

    try{
        const [rows] = await pool.query("SELECT id_usuario, nombre_usuario FROM usuario WHERE email = ?", [email]);
        if (rows.length === 0) return res.status(400).send({ error: "No existe un usuario con ese e-mail" });

        const usuario = rows[0];
        const resetToken = crypto.randomBytes(16).toString('hex');

        await pool.query(
            "UPDATE credencial SET token_recuperacion = ?, reset_token_expira = DATE_ADD(NOW(), INTERVAL 1 HOUR) WHERE id_usuario = ?",
            [resetToken, usuario.id_usuario]
        );

        const resetLink = `http://localhost:3000/reset-password?token=${resetToken}`;
        await transporter.sendMail({
            from: '"Soporte Técnico Tartessos" <tartessosacademyofficial@gmail.com>',
            to: email,
            subject: "Recuperación de contraseña",
            html: `<h2>¡Hola ${usuario.nombre_usuario}!</h2>
             <p>Haz click en el siguiente enlace para restablecer tu contraseña:</p>
             <a href='${resetLink}'>${resetLink}</a>
             <p>Este enlace expirará en 1 hora.</p>`
        });

        res.status(200).send({ message: "Token de recuperación generado", token: resetToken });
    } catch (err) {
        console.error(err);
        res.status(400).send({ error: "Error al generar token de recuperación" });
    }
});

app.post('/reset-password', async (req, res) => {
    const { token, newPassword } = req.body;

    if (!token || !newPassword){
        return res.status(400).send({ error: "Token y nueva contraseña son obligatorios."})
    }

    try{
        const [rows] = await pool.query(
            "SELECT id_usuario FROM credencial WHERE token_recuperacion = ? AND reset_token_expira > NOW()",
            [token]
        );
        if (rows.length === 0) return res.status(400).send({ error: "Token inválido o expirado" });

        const id_usuario = rows[0].id_usuario;
        const hash = await bcrypt.hash(newPassword, 10);

        await pool.query(
            "UPDATE credenciales SET hash_password = ?, token_recuperacion = NULL, reset_token_expira = NULL WHERE id_usuario = ?",
            [hash, id_usuario]
        );

        res.status(200).send({ message: "Contraseña actualizada correctamente"})
    } catch (err) {
        console.error(err);
        res.status(400).send({ error: "Error al actualizar contraseña" });
    }
});

app.get('/configuracion', auth, async (req, res) => {
    try{
        const [rows] = await pool.query(
            "SELECT id_configuracion_sistema, controles_json, graficos, idioma FROM configuracion_sistema WHERE id_usuario = ?",
            [req.user.id_usuario]
        );
        res.status(200).send({ configuracion: rows[0] || {} });
    } catch (err) {
        console.error(err);
        res.status(400).send({ error: 'Error al obtener configuración' });
    }
});

app.put('/configuracion', auth, async (req, res) => {
    const { controles_json,  graficos, idioma } = req.body;
    try {
        await pool.query(
            "UPDATE configuracion_sistema SET controles_json = ?, graficos = ?, idioma = ? WHERE id_usuario = ?",
            [JSON.stringify(controles_json || {}), graficos, idioma, req.user.id_usuario]
        );
        res.status(200).send({ message: 'Configuración actualizada' });
    } catch (err) {
        console.error(err);
        res.status(400).send({ error: 'Error al actualizar configuración' });
    }
});

const zonaHorariaMap = {
    "UTC-11": 1,
    "UTC-10": 2,
    "UTC-9": 3,
    "UTC-8": 4,
    "UTC-7": 5,
    "UTC-6": 6,
    "UTC-5": 7,
    "UTC-4": 8,
    "UTC-3": 9,
    "UTC-2": 10,
    "UTC-1": 11,
    "UTC+0": 12,
    "UTC+1": 13,
    "UTC+2": 14,
    "UTC+3": 15,
    "UTC+4": 16,
    "UTC+5": 17,
    "UTC+6": 18,
    "UTC+7": 19,
    "UTC+8": 20,
    "UTC+9": 21,
    "UTC+10": 22,
    "UTC+11": 23,
    "UTC+12": 24,
    "UTC+13": 25,
    "UTC+14": 26
}

async function generarIdUsuario(zonaHoraria, pool) {
  const zonaDigit = zonaHorariaMap[zonaHoraria];
  if (!zonaDigit) throw new Error("Zona horaria no válida: " + zonaHoraria);

  // Buscar el máximo id_usuario que empiece por ese prefijo
  const [rows] = await pool.query(
    "SELECT MAX(id_usuario) AS maxId FROM Usuario WHERE id_usuario LIKE ?",
    [zonaDigit.toString().padStart(1, "0") + "%"]
  );

  let nextNumber = 1;
  if (rows[0].maxId) {
    const lastCounter = parseInt(rows[0].maxId.toString().substring(zonaDigit.toString().length), 10);
    nextNumber = lastCounter + 1;
  }

  // Construir nuevo ID: prefijo + contador con padding a 8 cifras
  const newId = zonaDigit.toString() + nextNumber.toString().padStart(8, "0");
  return newId;
}

app.get('/perfil/:id_partida', auth, async (req, res) => {
    try {
        const [rows] = await pool.query(
            `SELECT p.id_perfil, p.avatar, p.idioma, p.modo_accesible, p.id_partida
            FROM perfil p
            WHERE p.id_partida = ? AND p.id_usuario = ?`,
            [req.params.id_partida, req.user.id_usuario]
        );
        if (rows.length === 0) return res.status(404).send({ error: 'Perfil no encontrado para esta partida' });
        res.status(200).send({ perfil: rows[0] });
    } catch (err) {
        console.error(err);
        res.status(400).send({ error: 'Error al obtener el perfil' });
    }
});

app.put('/perfil/:id_partida', auth, async (req, res) => {
    const { avatar, idioma, modo_accesible } = req.body;
    try{
        const [result] = await pool.query(
            "UPDATE perfil SET avatar = ?, idioma = ?, modo_accesible = ? WHERE id_partida = ? AND id_usuario = ?",
            [avatar, idioma, modo_accesible, req.params.id_partida, req.user.id_usuario]
        );
        if (result.affectedRows === 0) return res.status(404).send({ error: 'Perfil no encontrado o no autorizado' });
        res.status(200).send({ message: 'Perfil actualizado' });
    }catch (err) {
        console.error(err);
        res.status(400).send({ error: 'Error al actualizar perfil' });
    }
});

app.post('/partidas', auth, async (req, res) => {
  const { estado, nivel_aventura, nivel_mundo, perfil_inicial } = req.body;
  try {
    
    const [partRes] = await pool.query(
      "INSERT INTO Partida (estado, nivel_aventura, nivel_mundo, fecha_inicio, ultimo_guardado, snapshot_url) VALUES (?, ?, ?, NOW(), NOW(), NULL)",
      [estado, nivel_aventura, nivel_mundo]
    );

    const id_partida = partRes.insertId;

    const [monRes] = await pool.query("INSERT INTO Monedero (id_partida) VALUES (?)", id_partida); // monedero propio de partida
    const id_monedero = monRes.insertId;

    const [invRes] = await pool.query("INSERT INTO Inventario (id_partida, cantidad) VALUES (?, 0)", id_partida); // inventario propio de partida
    const id_inventario = invRes.insertId;

    const [partAct] = await pool.query(
      "UPDATE Partida SET id_monedero = ?, id_inventario = ? WHERE id_partida = ?",
      [id_monedero, id_inventario, id_partida]
    );

    const avatar = perfil_inicial?.avatar || "default.png";
    const idioma = perfil_inicial?.idioma || "es";
    const modo = !!perfil_inicial?.modo_accesible;

    await pool.query(
      "INSERT INTO Perfil (avatar, idioma, modo_accesible, id_partida) VALUES (?, ?, ?, ?)",
      [avatar, idioma, modo, id_partida]
    );

    res.status(201).send({ message: "Partida creada", id_partida });
  } catch (err) {
    console.error(err);
    res.status(400).send({ error: "Error al crear partida" });
  }
});

app.get('/partidas', auth, async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT pr.id_partida, pa.estado, pa.nivel_aventura, pa.nivel_mundo, pa.fecha_inicio, pa.ultimo_guardado, pa.snapshot_url
       FROM Perfil pr
       JOIN Partida pa ON pa.id_partida = pr.id_partida
       WHERE pr.id_usuario = ?
       ORDER BY pa.fecha_inicio DESC`,
      [req.user.id_usuario]
    );
    res.status(200).send({ partidas: rows });
  } catch (err) {
    console.error(err);
    res.status(400).send({ error: "Error al obtener partidas" });
  }
});

app.put('/partidas/:id_partida', auth, async (req, res) => {
  const { estado, nivel_aventura, nivel_mundo } = req.body;
  try {
    const [own] = await pool.query(
      "SELECT 1 FROM Perfil WHERE id_partida = ? AND id_usuario = ?",
      [req.params.id_partida, req.user.id_usuario]
    );
    if (own.length === 0) return res.status(403).send({ error: "No autorizado sobre esta partida" });

    await pool.query(
      "UPDATE Partida SET estado = ?, nivel_aventura = ?, nivel_mundo = ?, ultimo_guardado = NOW() WHERE id_partida = ?",
      [estado, nivel_aventura, nivel_mundo, req.params.id_partida]
    );
    res.status(200).send({ message: "Partida actualizada" });
  } catch (err) {
    console.error(err);
    res.status(400).send({ error: "Error al actualizar partida" });
  }
});

app.get('/game/slots', auth, async(req, res) => {
  const singleSlot = req.query.singleSlot === 'true';

  try {
    const [rows] = await pool.query(
      `SELECT pa.id_partida, pa.estado, pa.nivel_aventura, pa.nivel_mundo, 
              pa.fecha_inicio, pa.ultimo_guardado, pa.snapshot_url
      FROM perfil pr
      JOIN partida pa ON pa.id_partida = pr.id_partida
      WHERE pr.id_usuario = ?
      ORDER BY pa.fecha_inicio ASC`,
      [req.user.id_usuario]
    );

    let partidas = rows;

    if (partidas.length === 0 && singleSlot){
      const idNueva = await crearPartidaInicialParaUsuario(req.user.id_usuario, pool);

      const [rows2] = await pool.query(
        `SELECT pa.id_partida, pa.estado, pa.nivel_aventura, pa.nivel_mundo, 
                pa.fecha_inicio, pa.ultimo_guardado, pa.snapshot_url
        FROM perfil pr
        JOIN partida pa ON pa.id_partida = pr.id_partida
        WHERE pr.id_usuario = ? AND pa.id_partida = ?`,
        [req.user.id_usuario, idNueva]
      );

      partidas = rows2;
    }

    if (partidas.length === 0) {
      return res.status(200).send({ partidas: [], autoCreated: false });
    }

    const ids = partidas.map(p => p.id_partida);
    const [pers] = await pool.query(
      `SELECT id_partida, nombre
      FROM personaje
      WHERE id_partida IN (?) AND activo_en_equipo = TRUE`,
      [ids]
    );

    const personajePorPartida = {};
    pers.forEach(p => personajePorPartida[p.id_partida] = p.nombre);

    const slots = partidas.map(p => ({
      id_partida: p.id_partida,
      personaje_principal: personajePorPartida[p.id_partida] || null,
      ultimo_logro: null,
      ultimo_guardado: p.ultimo_guardado,
      snapshot_url: p.snapshot_url
    }));

    res.status(200).send({
      partidas: slots,
      autoCreated: singleSlot && slots.length === 1
    });
  } catch (err) {
    console.error(err);
    res.status(500).send({ error: "Error al obtener slots"})
  }
})

app.get('/partidas/:id_partida/cargar', auth, async (req, res) => {
  const id_partida = parseInt(req.params.id_partida);

  try {
    
    const [own] = await pool.query(
      "SELECT 1 FROM perfil WHERE id_partida = ? AND id_usuario = ?",
      [id_partida, req.user.id_usuario]
    );
    if (own.length === 0)
      return res.status(403).send({ error: "No autorizado sobre esta partida" });

    const [[partida]] = await pool.query(
      "SELECT * FROM partida WHERE id_partida = ?",
      [id_partida]
    );

    const [[perfil]] = await pool.query(
      "SELECT * FROM perfil WHERE id_partida = ?",
      [id_partida]
    );

    const [personajes] = await pool.query(
      "SELECT * FROM personaje WHERE id_partida = ?",
      [id_partida]
    );

    const [[inventario]] = await pool.query(
      "SELECT * FROM inventario WHERE id_inventario = ?",
      [partida.id_inventario]
    );

    const [items] = await pool.query(
      "SELECT * FROM item WHERE id_inventario = ?",
      [partida.id_inentario]
    );

    const [[monedero]] = await pool.query(
      "SELECT * FROM monedero WHERE id_monedero = ?",
      [partida.id_monedero]
    );

    const [monedas] = await pool.query(
      "SELECT * FROM moneda WHERE id_monedero = ?",
      [partida.id_monedero]
    );

    res.status(200).send({
      partida,
      perfil,
      personajes,
      inventario,
      items,
      monedero,
      monedas
    });

  } catch (err) {
    console.error(err);
    res.status(500).send({ error: "Error al cargar partida" });
  }
});

async function crearPartidaInicialParaUsuario(idUsuario, pool) {
  const [monRes] = await pool.query("INSERT INTO monedero (id_usuario) VALUES (NULL)");
  const id_monedero = monRes.insertId;

  const [invRes] = await pool.query("INSERT INTO inventario (id_usuario, cantidad) VALUES (NULL, 0)");
  const id_inventario = invRes.insertId;

  const [partRes] = await pool.query(
    `INSERT INTO partida
    (estado, nivel_aventura, nivel_mundo, fecha_inivio, ultimo_guardado, snapshot_url, id_monedero, id_inventario)
    VALUES ('activa', 1, 1, NOW(), NOW(), NULL, ?, ?) `,
    [id_monedero, id_inventario]
  );
  const id_partida = partRes.insertId;

  await pool.query(
    "INSERT INTO perfil (avatar, idioma, modo_accesible, id_usuario, id_partida) VALUES ('default.png', 'es', false, ?, ?)",
    [idUsuario, id_partida]
  );

  await pool.query(
    "INSERT INTO personaje (id_partida, nombre, nivel, raza, clase, experiencia, activo_en_equipo) VALUES (?, 'Fulanito de Tal', 1, 'humano', 'aprendiz', 0, true)",
    [id_partida]
  );

  return id_partida;
}

app.put('/partidas/:id_partida/guardar', auth, async (req, res) => {
  const id_partida = parseInt(req.params.id_partida, 10);
  const { nivel_aventura, nivel_mundo, snapshot_url, monedero, inventario, personajes } = req.body;

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // 1. Verificar que la partida pertenece al usuario
    const [own] = await conn.query(
      "SELECT 1 FROM Perfil WHERE id_partida = ? AND id_usuario = ?",
      [id_partida, req.user.id_usuario]
    );
    if (own.length === 0) {
      await conn.rollback();
      conn.release();
      return res.status(403).send({ error: "No autorizado sobre esta partida" });
    }

    // 2. Obtener partida para sus FKs
    const [[partida]] = await conn.query(
      "SELECT id_monedero, id_inventario FROM Partida WHERE id_partida = ?",
      [id_partida]
    );
    if (!partida) {
      await conn.rollback();
      conn.release();
      return res.status(404).send({ error: "Partida no encontrada" });
    }

    // 3. Actualizar Partida (estado global)
    await conn.query(
      `UPDATE Partida
       SET nivel_aventura = COALESCE(?, nivel_aventura),
           nivel_mundo = COALESCE(?, nivel_mundo),
           snapshot_url = COALESCE(?, snapshot_url),
           ultimo_guardado = NOW()
       WHERE id_partida = ?`,
      [nivel_aventura, nivel_mundo, snapshot_url, id_partida]
    );

    // 4. Actualizar Monedas (simplificado: sobreescribimos saldos)
    if (monedero?.monedas != null) {
      // Borramos las monedas actuales y reinsertamos (en una primera versión simple)
      await conn.query("DELETE FROM Moneda WHERE id_monedero = ?", [partida.id_monedero]);

      for (const m of monedero.monedas) {
        await conn.query(
          "INSERT INTO Moneda (id_monedero, nombre, saldo) VALUES (?, ?, ?)",
          [partida.id_monedero, m.nombre, m.saldo]
        );
      }
    }

    // 5. Actualizar Inventario / Items (simplificado igual: reset)
    if (inventario?.items != null) {
      await conn.query("DELETE FROM Item WHERE id_inventario = ?", [partida.id_inventario]);

      for (const it of inventario.items) {
        await conn.query(
          `INSERT INTO Item (id_inventario, id_regla, nombre, descripcion, rareza, precio, tipo_de_item)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            partida.id_inventario,
            it.id_regla || null,
            it.nombre,
            it.descripcion || "",
            it.rareza || "común",
            it.precio || 0,
            it.tipo_de_item || "otro"
          ]
        );
      }
      // actualizar cantidad total
      await conn.query(
        "UPDATE Inventario SET cantidad = ? WHERE id_inventario = ?",
        [inventario.items.length, partida.id_inventario]
      );
    }

    // 6. Actualizar Personajes (solo nivel / experiencia en esta versión)
    if (Array.isArray(personajes)) {
      for (const pj of personajes) {
        await conn.query(
          `UPDATE Personaje
           SET nivel = COALESCE(?, nivel),
               experiencia = COALESCE(?, experiencia)
           WHERE id_personaje = ? AND id_partida = ?`,
          [pj.nivel, pj.experiencia, pj.id_personaje, id_partida]
        );
      }
    }

    await conn.commit();
    conn.release();
    res.status(200).send({ message: "Partida guardada" });

  } catch (err) {
    console.error(err);
    await conn.rollback();
    conn.release();
    res.status(500).send({ error: "Error al guardar partida" });
  }
});


/* ===========================
   INVENTARIO + ECONOMÍA
   =========================== */

   app.get('/inventario/:id_partida', auth, async (req, res) => {
    const id_partida = parseInt(req.params.id_partida, 10);

    try {
      const [own] = await pool.query(
        "SELECT 1 FROM perfil WHERE id_partida = ? AND id_usuario = ?",
        [id_partida, req.user.id_usuario]
      );
      if (own.length === 0) 
        return res.status(403).send({ error: "No autorizado sobre esta partida" });

      const [[inv]] = await pool.query(
        "SELECT * FROM inventario WHERE id_partida = ?",
        [id_partida]
      );
      if(!inv)
        return res.status(404).send({ error: "Inventario no encontrado" });

      const [items] = await pool.query(
        `SELECT ii.id_item_inventario, ii.cantidad, ii.equipado, 
                i.id_item, i.nombre, i.descripcion, i.rareza, i.tipo_de_item, i.precio, i.precio_premium
        FROM item_inventario ii
        JOIN item i ON i.id_item = ii.id_item
        WHERE ii.id_inventario = ?`,
        [inv.id_inventario]
      );

      res.status(200).send({
        inventario: inv,
        items
      });

    } catch (err) {
      console.error(err);
      res.status(500).send({ error: "Error al obtener inventario" });
    }
   });

   app.post('/inventario/:id_partida/add', auth, async (req, res) => {
    const id_partida = parseInt(req.params.id_partida, 10);
    const { id_item, cantida } = req.body;

    if (!id_item || !cantida)
      return res.status(400).send({ error: "id_item y cantidad son obligatorios" });

    try {
      const [own] = await pool.query(
        "SELECT 1 FROM perfil WHERE id_partida = ? AND id_usuario = ?",
        [id_partida, req.user.id_usuario]
      );
      if (own.length === 0)
        return res.status(403).send({ error: "No autorizado sobre esta partida" });

      const [[inv]] = await pool.query(
        "SELECT * FROM inventario WHERE id_partida = ?",
        [id_partida]
      );

      const [[existing]] = await pool.query(
        "SELECT * FROM item_inventario WHERE id_inventario = ? AND id_item = ?",
        [inv.id_inventario, id_item]
      );

      if (existing) {
        await pool.query(
          "UPDATE item_inventario SET cantidad = cantidad + ? WHERE id_item_inventario = ?",
          [cantidad, existing.id_item_inventario]
        );
      } else {
        await pool.query(
          "INSERT INTO item_inventario (id_inventario, id_item, cantidad) VALUES (?, ?, ?)",
          [inv.id_inventario, id_item, cantidad]
        );
      }

      res.status(200).send({ message: "Ítem añadido" });

    } catch (err) {
      console.error(err);
      res.status(500).send({ error: "Error al añadir ítem" });
    }
   });

   app.delete('/inventario/:id_partida/remove', auth, async (req, res) => {
    const id_partida = parseInt(req.params.id_partida, 10);
    const { id_item, cantida } = req.body;

    if (!id_item || !cantidad)
      return res.status(400).send({ error: "id_item y cantidad son obligatorios" });

    try {
      const [own] = await pool.query(
        "SELECT 1 FROM perfil WHERE id_partida = ? AND id_usuario = ?",
        [id_partida, req.user.id_usuario]
      );
      if (own.lenth === 0)
        return res.status(403).send({ error: "No autorizado sobre esta partida" });

      const [[inv]] = await pool.query(
        "SELECT * FROM inventario WHERE id_partida = ?",
        [id_partida]
      );

      const [[existing]] = await pool.query(
        "SELECT * FROM item_inventario WHERE id_inventario = ? AND id_item = ?",
        [inv.id_inventario, id_item]
      );

      if (!existing)
        return res.status(400).send({ error: "El ítem no está en el inventario" });

      if (existing.cantidad <= cantidad) {
        await pool.query(
          "DELETE FROM item_inventario WHERE id_item_inventario = ?",
          [existing.id_item_inventario]
        );
      } else {
        await pool.query(
          "UPDATE item_inventario SET cantidad = cantidad - ? WHERE id_item = ?",
          [cantidad, existing.id_item_inventario]
        );
      }

      res.status(200).send({ message: "Ítem eliminado" });

    } catch (err) {
      console.error(err);
      res.status(500).send({ error: "Error al eliminar ítem" });
    }
   });

   app.put('/inventario/:id_partida/equip', auth, async (req, res) => {
  const id_partida = parseInt(req.params.id_partida, 10);
  const { id_item, equipado } = req.body;

  if (!id_item || equipado === undefined)
    return res.status(400).send({ error: "id_item y equipado son obligatorios" });

  try {
    // 1. Verificar propiedad
    const [own] = await pool.query(
      "SELECT 1 FROM Perfil WHERE id_partida = ? AND id_usuario = ?",
      [id_partida, req.user.id_usuario]
    );
    if (own.length === 0)
      return res.status(403).send({ error: "No autorizado sobre esta partida" });

    // 2. Obtener inventario
    const [[inv]] = await pool.query(
      "SELECT * FROM Inventario WHERE id_partida = ?",
      [id_partida]
    );

    // 3. Obtener ítem
    const [[existing]] = await pool.query(
      "SELECT * FROM item_inventario WHERE id_inventario = ? AND id_item = ?",
      [inv.id_inventario, id_item]
    );

    if (!existing)
      return res.status(404).send({ error: "El ítem no está en el inventario" });

    // 4. Validar que el ítem sea equipable
    const [[item]] = await pool.query(
      "SELECT id_regla FROM item WHERE id_item = ?",
      [id_item]
    );

    if (!item.id_regla)
      return res.status(400).send({ error: "Este ítem no es equipable" });

    const [[regla]] = await pool.query(
      "SELECT tipo_uso FROM regla_item WHERE id_regla = ?",
      [item.id_regla]
    );

    if (regla.tipo_uso !== "equipar")
      return res.status(400).send({ error: "Este ítem no se puede equipar" });

    // 5. Equipar / desequipar
    await pool.query(
      "UPDATE item_inventario SET equipado = ? WHERE id_item_inventario = ?",
      [equipado, existing.id_item_inventario]
    );

    res.status(200).send({ message: "Ítem actualizado" });

  } catch (err) {
    console.error(err);
    res.status(500).send({ error: "Error al equipar ítem" });
  }
});

app.post('/inventario/:id_partida/use', auth, async (req, res) => {
  const id_partida = parseInt(req.params.id_partida, 10);
  const { id_item } = req.body;

  if (!id_item)
    return res.status(400).send({ error: "id_item es obligatorio" });

  try {
    // 1. Verificar propiedad
    const [own] = await pool.query(
      "SELECT 1 FROM Perfil WHERE id_partida = ? AND id_usuario = ?",
      [id_partida, req.user.id_usuario]
    );
    if (own.length === 0)
      return res.status(403).send({ error: "No autorizado sobre esta partida" });

    // 2. Obtener inventario
    const [[inv]] = await pool.query(
      "SELECT * FROM Inventario WHERE id_partida = ?",
      [id_partida]
    );

    // 3. Obtener ítem en inventario
    const [[existing]] = await pool.query(
      "SELECT * FROM item_inventario WHERE id_inventario = ? AND id_item = ?",
      [inv.id_inventario, id_item]
    );

    if (!existing)
      return res.status(404).send({ error: "El ítem no está en el inventario" });

    // 4. Obtener regla del ítem
    const [[item]] = await pool.query(
      "SELECT id_regla FROM item WHERE id_item = ?",
      [id_item]
    );

    if (!item.id_regla)
      return res.status(400).send({ error: "Este ítem no se puede usar" });

    const [[regla]] = await pool.query(
      "SELECT tipo_uso, efecto FROM regla_item WHERE id_regla = ?",
      [item.id_regla]
    );

    if (regla.tipo_uso !== "consumir")
      return res.status(400).send({ error: "Este ítem no es consumible" });

    // 5. Aplicar efecto (por ahora solo devolvemos el JSON)
    const efecto = JSON.parse(regla.efecto);

    // 6. Consumir 1 unidad
    if (existing.cantidad <= 1) {
      await pool.query(
        "DELETE FROM item_inventario WHERE id_item_inventario = ?",
        [existing.id_item_inventario]
      );
    } else {
      await pool.query(
        "UPDATE item_inventario SET cantidad = cantidad - 1 WHERE id_item_inventario = ?",
        [existing.id_item_inventario]
      );
    }

    res.status(200).send({
      message: "Ítem usado",
      efecto
    });

  } catch (err) {
    console.error(err);
    res.status(500).send({ error: "Error al usar ítem" });
  }
});



/* ===========================
   LOGS/MÉTRICAS + SESIÓN + CHAT + RED
   =========================== */

app.post('/logs', auth, async (req, res) => {
  const { evento, modulo } = req.body;
  try {
    const [result] = await pool.query(
      "INSERT INTO LogSistema (id_usuario, evento, modulo, fecha) VALUES (?, ?, ?, NOW())",
      [req.user.id_usuario, evento, modulo]
    );
    res.status(201).send({ id_log: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(400).send({ error: "Error al registrar log" });
  }
});

app.get('/logs', auth, async (req, res) => {
  try {
    const [rows] = await pool.query("SELECT * FROM LogSistema WHERE id_usuario = ? ORDER BY fecha DESC", [req.user.id_usuario]);
    res.status(200).send({ logs: rows });
  } catch (err) {
    console.error(err);
    res.status(400).send({ error: "Error al obtener logs" });
  }
});

app.post('/metricas', auth, async (req, res) => {
  const { accion, valor } = req.body;
  try {
    const [result] = await pool.query(
      "INSERT INTO MetricaUso (id_usuario, accion, valor, timestamp) VALUES (?, ?, ?, NOW())",
      [req.user.id_usuario, accion, valor]
    );
    res.status(201).send({ id_metrica: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(400).send({ error: "Error al registrar métrica" });
  }
});

app.get('/metricas', auth, async (req, res) => {
  try {
    const [rows] = await pool.query("SELECT * FROM MetricaUso WHERE id_usuario = ? ORDER BY timestamp DESC", [req.user.id_usuario]);
    res.status(200).send({ metricas: rows });
  } catch (err) {
    console.error(err);
    res.status(400).send({ error: "Error al obtener métricas" });
  }
});

// Sesión multijugador
app.post('/sesiones', auth, async (req, res) => {
  const { id_partida, jugadores_conectados } = req.body;
  try {
    // Verificar propiedad por Perfil
    const [own] = await pool.query("SELECT 1 FROM Perfil WHERE id_partida = ? AND id_usuario = ?", [id_partida, req.user.id_usuario]);
    if (own.length === 0) return res.status(403).send({ error: "No autorizado sobre esta partida" });

    const [result] = await pool.query(
      "INSERT INTO SesionMultijugador (id_partida, jugadores_conectados) VALUES (?, ?)",
      [id_partida, jugadores_conectados]
    );
    res.status(201).send({ id_sesion: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(400).send({ error: "Error al crear sesión" });
  }
});

app.get('/sesiones/:id_partida', auth, async (req, res) => {
  try {
    const [own] = await pool.query("SELECT 1 FROM Perfil WHERE id_partida = ? AND id_usuario = ?", [req.params.id_partida, req.user.id_usuario]);
    if (own.length === 0) return res.status(403).send({ error: "No autorizado sobre esta partida" });

    const [rows] = await pool.query("SELECT * FROM SesionMultijugador WHERE id_partida = ?", [req.params.id_partida]);
    res.status(200).send({ sesiones: rows });
  } catch (err) {
    console.error(err);
    res.status(400).send({ error: "Error al obtener sesiones" });
  }
});

// Chat
app.post('/chat', auth, async (req, res) => {
  const { id_sesion, contenido } = req.body;
  try {
    const [[sesion]] = await pool.query("SELECT id_partida FROM SesionMultijugador WHERE id_sesion = ?", [id_sesion]);
    if (!sesion) return res.status(404).send({ error: "Sesión no encontrada" });

    const [own] = await pool.query("SELECT 1 FROM Perfil WHERE id_partida = ? AND id_usuario = ?", [sesion.id_partida, req.user.id_usuario]);
    if (own.length === 0) return res.status(403).send({ error: "No autorizado sobre esta sesión" });

    const [result] = await pool.query(
      "INSERT INTO Chat (id_usuario, id_sesion, contenido, timestamp) VALUES (?, ?, ?, NOW())",
      [req.user.id_usuario, id_sesion, contenido]
    );
    res.status(201).send({ id_mensaje: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(400).send({ error: "Error al enviar mensaje" });
  }
});

app.get('/chat/:id_sesion', auth, async (req, res) => {
  try {
    const [[sesion]] = await pool.query("SELECT id_partida FROM SesionMultijugador WHERE id_sesion = ?", [req.params.id_sesion]);
    if (!sesion) return res.status(404).send({ error: "Sesión no encontrada" });

    const [own] = await pool.query("SELECT 1 FROM Perfil WHERE id_partida = ? AND id_usuario = ?", [sesion.id_partida, req.user.id_usuario]);
    if (own.length === 0) return res.status(403).send({ error: "No autorizado sobre esta sesión" });

    const [rows] = await pool.query("SELECT * FROM Chat WHERE id_sesion = ? ORDER BY timestamp DESC", [req.params.id_sesion]);
    res.status(200).send({ mensajes: rows });
  } catch (err) {
    console.error(err);
    res.status(400).send({ error: "Error al obtener chat" });
  }
});

// LogRed
app.post('/logs-red', auth, async (req, res) => {
  const { id_sesion, evento } = req.body;
  try {
    const [[sesion]] = await pool.query("SELECT id_partida FROM SesionMultijugador WHERE id_sesion = ?", [id_sesion]);
    if (!sesion) return res.status(404).send({ error: "Sesión no encontrada" });

    const [own] = await pool.query("SELECT 1 FROM Perfil WHERE id_partida = ? AND id_usuario = ?", [sesion.id_partida, req.user.id_usuario]);
    if (own.length === 0) return res.status(403).send({ error: "No autorizado sobre esta sesión" });

    const [result] = await pool.query(
      "INSERT INTO LogRed (id_sesion, evento, timestamp) VALUES (?, ?, NOW())",
      [id_sesion, evento]
    );
    res.status(201).send({ id_log: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(400).send({ error: "Error al registrar evento de red" });
  }
});

/* ===========================
   ECONOMÍA
   =========================== */

app.post('/transacciones', auth, async (req, res) => {
  const { cantidad, fecha } = req.body;
  try {
    const [result] = await pool.query("INSERT INTO Transaccion (cantidad, fecha) VALUES (?, ?)", [cantidad, fecha || new Date()]);
    res.status(201).send({ id_transaccion: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(400).send({ error: "Error al crear transacción" });
  }
});

app.post('/historial', auth, async (req, res) => {
  const { id_partida, descripcion, fecha } = req.body;
  try {
    const [own] = await pool.query("SELECT 1 FROM Perfil WHERE id_partida = ? AND id_usuario = ?", [id_partida, req.user.id_usuario]);
    if (own.length === 0) return res.status(403).send({ error: "No autorizado sobre esta partida" });

    const [result] = await pool.query(
      "INSERT INTO HistorialEconomico (id_partida, descripcion, fecha) VALUES (?, ?, ?)",
      [id_partida, descripcion, fecha || new Date()]
    );
    res.status(201).send({ id_registro: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(400).send({ error: "Error al crear historial" });
  }
});

app.post('/compras', auth, async (req, res) => {
  const { id_partida, id_tienda, recurso, id_transaccion } = req.body;
  try {
    const [own] = await pool.query("SELECT 1 FROM Perfil WHERE id_partida = ? AND id_usuario = ?", [id_partida, req.user.id_usuario]);
    if (own.length === 0) return res.status(403).send({ error: "No autorizado sobre esta partida" });

    const [result] = await pool.query(
      "INSERT INTO Compra (id_partida, id_tienda, recurso, id_transaccion) VALUES (?, ?, ?, ?)",
      [id_partida, id_tienda, recurso, id_transaccion]
    );
    res.status(201).send({ id_compra: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(400).send({ error: "Error al registrar compra" });
  }
});

app.post('/intercambios', auth, async (req, res) => {
  const { id_partidaOrigen, id_partidaDestino, id_transaccion } = req.body;
  try {
    const [ownA] = await pool.query("SELECT 1 FROM Perfil WHERE id_partida = ? AND id_usuario = ?", [id_partidaOrigen, req.user.id_usuario]);
    const [ownB] = await pool.query("SELECT 1 FROM Perfil WHERE id_partida = ? AND id_usuario = ?", [id_partidaDestino, req.user.id_usuario]);
    if (ownA.length === 0 || ownB.length === 0) return res.status(403).send({ error: "No autorizado sobre una de las partidas" });

    const [result] = await pool.query(
      "INSERT INTO Intercambio (id_partidaOrigen, id_partidaDestino, id_transaccion) VALUES (?, ?, ?)",
      [id_partidaOrigen, id_partidaDestino, id_transaccion]
    );
    res.status(201).send({ id_intercambio: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(400).send({ error: "Error al registrar intercambio" });
  }
});

app.post('/generaciones', auth, async (req, res) => {
  const { id_partida, id_transaccion } = req.body;
  try {
    const [own] = await pool.query("SELECT 1 FROM Perfil WHERE id_partida = ? AND id_usuario = ?", [id_partida, req.user.id_usuario]);
    if (own.length === 0) return res.status(403).send({ error: "No autorizado sobre esta partida" });

    const [result] = await pool.query(
      "INSERT INTO Generacion (id_partida, id_transaccion) VALUES (?, ?)",
      [id_partida, id_transaccion]
    );
    res.status(201).send({ id_generacion: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(400).send({ error: "Error al registrar generación" });
  }
});

/* ===========================
   INVENTARIO Y OBJETOS (por partida)
   =========================== */

app.get('/inventario/:id_partida', auth, async (req, res) => {
  try {
    const [[partida]] = await pool.query("SELECT id_inventario FROM Partida WHERE id_partida = ?", [req.params.id_partida]);
    if (!partida) return res.status(404).send({ error: "Partida no encontrada" });

    const [own] = await pool.query("SELECT 1 FROM Perfil WHERE id_partida = ? AND id_usuario = ?", [req.params.id_partida, req.user.id_usuario]);
    if (own.length === 0) return res.status(403).send({ error: "No autorizado sobre esta partida" });

    const [[inv]] = await pool.query("SELECT * FROM Inventario WHERE id_inventario = ?", [partida.id_inventario]);
    res.status(200).send({ inventario: inv || {} });
  } catch (err) {
    console.error(err);
    res.status(400).send({ error: "Error al obtener inventario" });
  }
});

app.post('/items', auth, async (req, res) => {
  const { id_inventario, id_regla, nombre, descripcion, rareza, precio, tipo_de_item } = req.body;
  try {
    const [result] = await pool.query(
      "INSERT INTO Item (id_inventario, id_regla, nombre, descripcion, rareza, precio, tipo_de_item) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [id_inventario, id_regla, nombre, descripcion, rareza, precio, tipo_de_item]
    );
    res.status(201).send({ id_item: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(400).send({ error: "Error al crear ítem" });
  }
});

app.post('/equipamiento', auth, async (req, res) => {
  const { id_regla, id_slot, id_personaje, fecha_equipo, id_item } = req.body;
  try {
    const [result] = await pool.query(
      "INSERT INTO Equipamiento (id_regla, id_slot, id_personaje, fecha_equipo, id_item) VALUES (?, ?, ?, ?, ?)",
      [id_regla, id_slot, id_personaje, fecha_equipo || new Date(), id_item]
    );
    res.status(201).send({ id_equipamiento: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(400).send({ error: "Error al equipar ítem" });
  }
});

/* ===========================
   PERSONAJES Y COMBATE
   =========================== */

app.post('/personajes', auth, async (req, res) => {
  const { id_partida, nombre, nivel, raza, clase, experiencia, activo_en_equipo, id_estadistica, id_casa } = req.body;
  try {
    const [own] = await pool.query("SELECT 1 FROM Perfil WHERE id_partida = ? AND id_usuario = ?", [id_partida, req.user.id_usuario]);
    if (own.length === 0) return res.status(403).send({ error: "No autorizado sobre esta partida" });

    const [result] = await pool.query(
      "INSERT INTO Personaje (id_partida, nombre, nivel, raza, clase, experiencia, activo_en_equipo, id_estadistica, id_casa) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [id_partida, nombre, nivel, raza, clase, experiencia, !!activo_en_equipo, id_estadistica, id_casa]
    );
    res.status(201).send({ id_personaje: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(400).send({ error: "Error al crear personaje" });
  }
});

app.put('/personajes/:nombre', auth, async (req, res) => {
  const nombre = req.params.nombre;
  try {
    const [own] = await pool.query("SELECT 1 FROM Perfil p JOIN Personaje pe ON p.d_partida = pe.id_partida WHERE pe.nombre = ? AND p.id_usuario = ?",
      [nombre, req.user.id_usuario]
    );
    if (own.length === 0) return res.status(403).send({ error: "No autorizado sobre este personaje" });

    const result = await pool.query(
      "UPDATE Personaje SET ? WHERE nombre = ?",
      [req.body, nombre]
    );
    res.status(200).send({ message: "Personaje actualizado" });
  } catch (err) {
    console.error(err);
    res.status(400).send({ error: "Error al actualizar personaje" });
  }
});

app.post('/combates', auth, async (req, res) => {
  const { id_partida, modalidad, time_inicio, time_fin } = req.body;
  try {
    const [own] = await pool.query("SELECT 1 FROM Perfil WHERE id_partida = ? AND id_usuario = ?", [id_partida, req.user.id_usuario]);
    if (own.length === 0) return res.status(403).send({ error: "No autorizado sobre esta partida" });

    const [result] = await pool.query(
      "INSERT INTO Combate (id_partida, modalidad, time_inicio, time_fin) VALUES (?, ?, ?, ?)",
      [id_partida, modalidad, time_inicio || new Date(), time_fin || null]
    );
    res.status(201).send({ id_combate: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(400).send({ error: "Error al crear combate" });
  }
});

// Relación N:M combate_enemigo
app.post('/combate-enemigo', auth, async (req, res) => {
  const { id_partida, id_combate, id_enemigo, estado_inicial_json, estado_final_json } = req.body;
  try {
    const [own] = await pool.query("SELECT 1 FROM Perfil WHERE id_partida = ? AND id_usuario = ?", [id_partida, req.user.id_usuario]);
    if (own.length === 0) return res.status(403).send({ error: "No autorizado sobre esta partida" });

    await pool.query(
      "INSERT INTO combate_enemigo (id_combate, id_enemigo, estado_inicial_json, estado_final_json) VALUES (?, ?, ?, ?)",
      [id_combate, id_enemigo, JSON.stringify(estado_inicial_json || {}), JSON.stringify(estado_final_json || {})]
    );
    res.status(201).send({ message: "Relación combate-enemigo creada" });
  } catch (err) {
    console.error(err);
    res.status(400).send({ error: "Error al relacionar combate y enemigo" });
  }
});

/* ===========================
   TIENDAS Y MUNDO
   =========================== */

app.post('/tiendas', auth, async (req, res) => {
  const { nombre } = req.body;
  try {
    const [result] = await pool.query("INSERT INTO Tienda (nombre) VALUES (?)", [nombre]);
    res.status(201).send({ id_tienda: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(400).send({ error: "Error al crear tienda" });
  }
});

app.post('/stock-tienda', auth, async (req, res) => {
  const { id_tienda, id_item, cantidad_disponible, precio_actual } = req.body;
  try {
    const [result] = await pool.query(
      "INSERT INTO StockTienda (id_tienda, id_item, cantidad_disponible, precio_actual) VALUES (?, ?, ?, ?)",
      [id_tienda, id_item, cantidad_disponible, precio_actual]
    );
    res.status(201).send({ id_stock: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(400).send({ error: "Error al crear stock" });
  }
});

app.post('/npc', auth, async (req, res) => {
  const { nombre, rol, dialogo } = req.body;
  try {
    const [result] = await pool.query("INSERT INTO NPC (nombre, rol, dialogo) VALUES (?, ?, ?)", [nombre, rol, dialogo]);
    res.status(201).send({ id_npc: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(400).send({ error: "Error al crear NPC" });
  }
});

app.post('/tienda-npc', auth, async (req, res) => {
  const { id_tienda, id_npc } = req.body;
  try {
    const [result] = await pool.query("INSERT INTO TiendaNpc (id_tienda, id_npc) VALUES (?, ?)", [id_tienda, id_npc]);
    res.status(201).send({ id_tienda_npc: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(400).send({ error: "Error al relacionar tienda y NPC" });
  }
});

app.post('/ubicaciones', auth, async (req, res) => {
  const { nombre, zona, coordenadas, id_npc } = req.body;
  try {
    const [result] = await pool.query(
      "INSERT INTO Ubicacion (nombre, zona, coordenadas, id_npc) VALUES (?, ?, ?, ?)",
      [nombre, zona, coordenadas, id_npc]
    );
    res.status(201).send({ id_ubicacion: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(400).send({ error: "Error al crear ubicación" });
  }
});

app.post('/tienda-libre', auth, async (req, res) => {
  const { id_tienda, id_ubicacion } = req.body;
  try {
    const [result] = await pool.query("INSERT INTO TiendaLibre (id_tienda, id_ubicacion) VALUES (?, ?)", [id_tienda, id_ubicacion]);
    res.status(201).send({ id_tienda_libre: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(400).send({ error: "Error al crear tienda libre" });
  }
});

// N:M tienda_vende_item
app.post('/tienda-vende-item', auth, async (req, res) => {
  const { id_item, id_tienda } = req.body;
  try {
    await pool.query("INSERT INTO tienda_vende_item (id_item, id_tienda) VALUES (?, ?)", [id_item, id_tienda]);
    res.status(201).send({ message: "Relación tienda-item creada" });
  } catch (err) {
    console.error(err);
    res.status(400).send({ error: "Error al relacionar tienda e ítem" });
  }
});

/* ===========================
   SERVER
   =========================== */

app.get('/', (req, res) => res.send('Servidor funcionando'));

app.listen(3000, () => console.log("API corriendo en http://localhost:3000"));