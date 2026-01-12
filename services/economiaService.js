const pool = require("../db");
const inventarioService = require("./inventarioServices");

module.exports = {

    async ganar(id_partida, moneda, cantidad) {
        const conn = await pool.getConnection();
        try {
            await conn.beginTransaction();

            const [[mon]] = await conn.query(
                "SELECT * FROM monedero WHERE id_partida = ?",
                [id_partida]
            );
            if (!mon) throw new Error("Monedero no encontrado");

            const [[m]] = await conn.query(
                "SELECT * FROM moneda WHERE id_monedero = ? AND nombre = ?",
                [mon.id_monedero, moneda]
            );

            if (m) {
                await conn.query(
                    "UPDATE moneda SET saldo = saldo + ? WHERE id_moneda = ?",
                    [cantidad, m.id_moneda]
                );
            } else {
                await conn.query(
                    "INSERT INTO moneda (id_monedero, nombre, saldo) VALUES (?, ?, ?)",
                    [mon.id_monedero, moneda, cantidad]
                );
            }

            await conn.query(
                "INSERT INTO transaccion (id_monedero, tipo, moneda, cantidad) VALUES (?, 'ganar', ?, ?)",
                [mon.id_monedero, moneda, cantidad]
            );

            await conn.query(
                `INSERT INTO historial_economico (id_monedero, id_moneda, fecha, saldo)
                 SELECT id_monedero, id_moneda, CURDATE(), saldo
                 FROM moneda WHERE id_monedero = ? AND nombre = ?`,
                [mon.id_monedero, moneda]
            );

            await conn.commit();
            conn.release();
            return { success: true };
        } catch (err) {
            await conn.rollback();
            conn.release();
            throw err;
        }
    },

    async comprar(id_partida, id_tienda, id_item, cantidad, monedaElegida) {
        const conn = await pool.getConnection();
        try {
            await conn.beginTransaction();

            const [[mon]] = await conn.query(
                "SELECT * FROM monedero WHERE id_partida = ?",
                [id_partida]
            );

            const [[precio]] = await conn.query(
                `SELECT precio FROM tienda_item_precio
                 WHERE id_tienfa = ? AND id_item = ? AND moneda = ?`,
                [id_tienda, id_item, monedaElegida]
            );

            if (!precio)
                throw new Error("La tienda no vende este ítem con esa moneda");

            const precioTotal = precio.precio * cantidad;

            const [[moneda]] = await conn.query(
                "SELECT * FROM moneda WHERE id_monedero = ? AND nombre = ?",
                [mon.id_monedero, monedaElegida]
            );

            if (!moneda || moneda.saldo < precioTotal)
                throw new Error("Saldo insuficiente");

            await conn.query(
                "UPDATE moneda SET saldo = saldo - ? WHERE id_moneda = ?",
                [precioTotal, moneda.id_moneda]
            );

            await conn.query(
                "INSERT INTO transaccion (id_monedero, tipo, moneda, cantidad) VALUES (?, 'comprar', ?, ?)",
                [mon.id_monedero, monedaElegida, precioTotal]
            );

            await conn.query(
                `INSERT INTO historial_economico (id_monedero, id_moneda, fecha, saldo)
                 VALUES (?, ?, CURDATE(), ?)`,
                [mon.id_monedero, moneda.id_moneda, moneda.saldo - precioTotal]
            );

            await inventarioService.addItem(id_partida, id_item, cantidad);

            await conn.commit();
            conn.release();
            return { success: true };

        } catch (err) {
            await conn.rollback();
            conn.release();
            throw err;
        }
    },

    async intercambiar(id_partida, origen, destino, cantidad, tasa) {
        const conn = await pool.getConnection();
        try {
            await conn.beginTransaction();

            const [[mon]] = await conn.query(
                "SELECT * FROM monedero WHERE id_partida = ?",
                [id_partida]
            );

            const [[mOrigen]] = await conn.query(
                "SELECT * FROM moneda WHERE id_monedero = ? AND nombre = ?",
                [mon.id_monedero, origen]
            );

            if (!mOrigen || mOrigen.saldo < cantidad)
                throw new Error("Saldo insuficiente");

            const cantidadDestino = Math.floor(cantidad * tasa);

            await conn.query(
                "UPDATE moneda SET saldo = saldo - ? WHERE id_moneda = ?",
                [cantidad, mOrigen.id_moneda]
            );

            const [[mDestino]] = await conn.query(
                "SELECT * FROM moneda WHERE id_monedero = ? AND nombre = ?",
                [mon.id_monedero, destino]
            );

            if (mDestino) {
                await conn.query(
                    "UPDATE moneda SET saldo = saldo + ? WHERE id_moneda = ?",
                    [cantidadDestino, mDestino.id_moneda]
                );
            } else {
                await conn.query(
                    "INSERT INTO moneda (id_monedero, nombre, saldo) VALUES (?, ?, ?)",
                    [mon.id_monedero, destino, cantidadDestino]
                );
            }

            await conn.commit();
            conn.release();
            return { success: true, cantidadDestino };

        } catch (err) {
            await conn.rollback();
            conn.release();
            throw err;
        }
    },

    async actualizarSaldo(id_partida, moneda, saldo) {
        const conn = await pool.getConnection();
        try {
            await conn.beginTransaction();

            const [[mon]] = await conn.query(
                "SELECT * FROM monedero WHERE id_partida = ?",
                [id_partida]
            );

            const [[m]] = await conn.query(
                "SELECT * FROM moneda WHERE id_monedero = ? AND nombre = ?",
                [mon.id_monedero, moneda]
            );

            if (m) {
                await conn.query(
                    "UPDATE moneda SET saldo = ? WHERE id_moneda = ?",
                    [saldo, m.id_moneda]
                );
            } else {
                await conn.query(
                    "INSERT INTO moneda (id_monedero, nombre, saldo) VALUES (?, ?, ?)",
                    [mon.id_monedero, moneda, saldo]
                );
            }

            await conn.query(
                `INSERT INTO historial_economico (id_monedero, id_moneda, fecha, saldo)
                 SELECT id_monedero, id_moneda, CURDATE(), saldo
                 FROM moneda WHERE id_monedero = ? AND nombre = ?'`,
                [mon.id_monedero, moneda]
            );

            await conn.commit();
            conn.release();
            return { success: true };

        } catch (err) {
            await conn.rollback();
            conn.release();
            throw err;
        }
    }

};