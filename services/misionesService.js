const Mision = require("../models/Mision");

module.exports = {
    async aceptarMision(data) {
        return await Mision.create({
            jugador_id: data.jugador_id,
            titulo: data.titulo,
            objetivos: data.objetivos,
            eventos_desbloqueados: [],
            estado: "activa"
        });
    },

    async completarObjetivo(misionId, objId) {
        const mision = await Mision.findById(misionId);
        if (!mision) throw new Error("Misión no encontrada");

        const objetivo = mision.objetivos.find(o => o.id === objId);
        if (!objetivo) throw new Error("Objetivo no encontrado");

        objetivo.completado = true;

        if (mision.objetivos.every(o => o.completado)) {
            mision.estado = "completada";
        }

        await mision.save();
        return mision;
    },

    async actualizarProgreso(misionId, objetivosActualizados) {
        const mision = await Mision.findById(misionId);
        if (!mision) throw new Error("Misión no encontrada");

        for (const obj of objetivosActualizados) {
            const objetivo = mision.objetivos.find(o => o.id === obj.id);
            if (objetivo) objetivo.completado = obj.completado;
        }

        if (mision.objetivos.every(o => o.completado)) {
            mision.estado = "completada";
        }

        await mision.save();
        return mision;
    }
};