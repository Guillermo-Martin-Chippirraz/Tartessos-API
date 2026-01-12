const pool = require('../db.js');

module.exports = {

    async addItem(id_partida, id_item, cantidad) {
        const conn = await pool.getConnection();
        try {
            await conn.beginTransaction();

            const [[inv]] = await conn.query(
                "SELECT * FROM inventario WHERE id_partida = ?",
                [id_partida]
            );
            if (!inv) throw new Error("Inventario no encontrado");

            const [[existing]] = await conn.query(
                "SELECT * FROM item_inventario WHERE id_inventario = ? AND id_item = ?",
                [inv.id_inventario, id_item]
            );

            if (existing) {
                await conn.query(
                    "UPDATE item_inventario SET cantidad = cantidad + ? WHERE id_item_inventario",
                    [cantidad, existing.id_item_inventario]
                );
            } else {
                await conn.query(
                    "INSERT INTO item_inventario (id_inventario, id_item, cantidad) VALUES (?, ?, ?)",
                    [inv.id_inventario, id_item, cantidad]
                );
            }

            await conn.commit();
            conn.release();
            return { success: true };

        } catch (err) {
            await conn.rollback();
            conn.release();
            throw err;
        }
    },

    async removeItem(id_partida, id_item, cantidad) {
        const conn = await pool.getConnection();
        try {
            await conn.beginTransaction();

            const [[inv]] = await conn.query(
                "SELECT * FROM inventario WHERE id_partida = ?",
                [id_partida]
            );
            if(!inv) throw new Error("Inventario no encontrado");

            const [[existing]] = await conn.query(
                "SELECT * FROM item_inventario WHERE id_inventario = ? AND id_item = ?",
                [inv.id_inventario, id_item]
            );
            if (!existing) throw new Error("El ítem no está en el inventario");

            if (existing.cantidad <= cantidad) {
                await conn.query(
                    "DELETE FROM item_inventario WHERE id_item_inventario = ?",
                    [existing.id_item_inventario]
                );
            } else {
                await conn.query(
                    "UPDATE item_inventario SET cantidad = cantidad - ? WHERE id_item_inventario = ?",
                    [cantidad, existing.id_item_inventario]
                );
            }

            await conn.commit();
            conn.release();
            return { success: true };
        } catch (err) {
            await conn.rollback();
            conn.release();
            throw err;
        }
    },

    async equipItem(id_partida, id_item, equipado) {
        const conn = await pool.getConnection();
        try {
            await conn.beginTransaction();

            const [[inv]] = await conn.query(
                "SELECT * FROM inventario WHERE id_partida = ?",
                [id_partida]
            );
            if (!inv) throw new Error("Inventario no encontrado");

            const [[existing]] = await conn.query(
                "SELECT * FROM item_inventario WHERE id_inventario = ? AND id_item = ?",
                [inv.id_inventario, id_item]
            );
            if (!existing) throw new Error("El ítem no está en el inventario");

            const [[item]] = await conn.query(
                "SELECT id_regla FROM item WHERE id_item = ?",
                [id_item]
            );

            if(!item.id_regla) throw new Error("Este ítem no es equipable");

            const [[regla]] = await conn.query(
                "SELECT tipo_uso FROM regla_item WHERE id_regla = ?",
                [item.id_regla]
            );
            if (regla.tipo_uso !== "equipar")
                throw new Error("Este ítem no se puede equipar");

            await conn.query(
                "UPDATE item_inventario SET equipado = ? WHERE id_item_inventario = ?",
                [equipado, existing.id_item_inventario]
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

    async useItem(id_partida, id_item) {
        const conn = await pool.getConnection();
        try {
            await conn.beginTransaction();

            const [[inv]] = await conn.query(
                "SELECT * FROM inventario WHERE id_partida = ?",
                [id_partida]
            );
            if (!inv) throw new Error("Inventario no encontrado");

            const [[existing]] = await conn.query(
                "SELECT * FROM item_inventario WHERE id_inventario = ? AND id_item = ?",
                [inv.id_inventario, id_item]
            );
            if (!existing) throw new Error("El ítem no está en el inventario");

            const [[item]] = await conn.query(
                "SELECT id_regla FROM item WHERE id_item = ?",
                [id_item]
            );
            if (!item.id_regla) throw new Error("Este ítem no se puede usar");

            const [[regla]] = await conn.query(
                "SELECT tipo_uso, efecto FROM regla_item WHERE id_regla = ?",
                [item.id_regla]
            );

            if(regla.tipo_uso !== "consumir")
                throw new Error("Este ítem no es consumible");

            const efecto = JSON.parse(regla.efecto);

            if (existing.cantidad <= 1) {
                await conn.query(
                    "DELETE FROM item_inventario WHERE id_item_inventario = ?",
                    [existing.id_item_inventario]
                );
            } else {
                await conn.query(
                    "UPDATE item_inventario SET cantidad = cantidad - 1 WHERE id_item_inventario = ?",
                    [existing.id_item_inventario]
                );
            }

            await conn.commit();
            conn.release();

            return {
                success: true,
                efecto
            };

        } catch (err) {
            await conn.rollback();
            conn.release();
            throw err;
        }
    }
}