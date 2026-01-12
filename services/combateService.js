const Combate = require("../models/Combate");

module.exports = {
    async iniciarCombate({ partida_id, snapshot_estadisticas, enemigos }) {
        const combate = await Combate.create({
            partida_id,
            modo: "sigilo",
            estado_actual: {
                fase: "sigilo",
                agro: false,
                resultado: null,
                personajes: snapshot_estadisticas.personajes.map(p => ({
                    id_personaje: p.id_personaje,
                    nombre: p.nombre,
                    pv_actual: p.vida,
                    pv_max: p.vida,
                    mana_actual: p.mana,
                    mana_max: p.mana,
                    estado: "activo",
                    buffs: [],
                    debuffs: []
                })),
                enemigos: enemigos.map(e => ({
                    id_enemigo: e.id_enemigo,
                    tipo: e.tipo,
                    pv_actual: e.pv_max,
                    pv_max: e.pv_max,
                    estado: "activo",
                    agro: false,
                    buffs: [],
                    debuffs: []
                }))
            },
            snapshot_estadisticas,
            acciones: [],
            evento_final: {
                tipo: null,
                motivo: null,
                timestamp: null
            }
        });

        return combate;
    },

    async obtenerCombate(id) {
        const combate = await Combate.findById(id);
        if (!combate) throw new Error("Combate no encontrado");
        return combate;
    },

    async resolverAccion(idCombate, accion) {
        const combate = await Combate.findById(idCombate);
        if (!combate) throw new Error("Combate no encontrado");

        let resultado;

        if (combate.modo === "sigilo") {
            resultado = this.resolverAccionSigilo(combate, accion);
        } else {
            resultado = this.resolverAccionDirecto(combate, accion);
        }

        combate.acciones.push({
            timestamp: new Date(),
            ...accion,
            resultado
        });

        combate.estado_actual = resultado.estado_actual;

        if (resultado.evento_final) {
            combate.evento_final = resultado.evento_final;
            combate.estado_actual.fase = "finalizado";
        }

        await combate.save();
        return combate;
    },

    resolverAccionSigilo(combate, accion) {
        const estado = JSON.parse(JSON.stringify(combate.estado_actual));
        const { payload } = accion;

        if(payload.trazo_correcto) {
            const enemigo = estado.enemigos.find(e => `enemigo:${e.id_enemigo}` === accion.objetivo);
            if (enemigo) {
                enemigo.pv_actual -= payload.damage || 20;
                enemigo.debuffs.push("vulnerable");
                if (enemigo.pv_actual <= 0) enemigo.estado = "derrotado";
            }
        } else {
            estado.agro = true;
            estado.fase = "directo";
            estado.modo = "directo";
            estado.enemigos.forEach(e => e.agro = true);
        }

        return {
            estado_actual: estado,
            evento_final: this.evaluarFin(estado)
        };
    },

    calcularDanio(origenStats, objetivoStats, accion) {
        const base = origenStats.ataque - objetivoStats.defensa;
        const elemento = accion.elemento || "fisico";

        const bono = origenStats.bonoDam[elemento] || 0;
        const resistencia = objetivoStats.resistencias[elemento] || 0;

        let daño = base + (base * bono / 100) - (base * resistencia / 100);
        if (daño < 1) daño = 1;

        const crit = Math.random() * 100 < origenStats.probCrit;
        if(crit) daño *= (1 + origenStats.damCrit / 100);

        return Math.round(daño);
    },

    resolverAccionDirecto(combate, accion){
        const estado = JSON.parse(JSON.stringify(combate.estado_actual));

        const origen = this.buscarEntidad(estado, accion.origen);
        const objetivo = this.buscarEntidad(estado, accion.objetivo);

        const origenStats = this.buscarStats(combate.snapshot_estadisticas, accion.origen);
        const objetivoStats = this.buscarStats(combate.snapshot_estadistivas, accion.objetivo);

        const daño = this.calcularDanio(origenStats, objetivoStats, accion);

        objetivo.pv_actual -= daño;
        if (objetivo.pv_actual <= 0) {
            objetivo.pv_actual = 0;
            objetivo.estado = "derrotado";
        }

        return {
            estado_actual: estado,
            evento_final: this.evaluarFin(estado),
            daño
        };
    },

    buscarEntidad(estado, ref) {
        if (ref.startsWith("personaje")) {
            const id = ref.split(":")[1];
            return estado.personajes.find(p => p.id_personaje === id);
        }
        if (ref.startsWith("enemigo")) {
            const id = ref.split(":")[1];
            return estado.enemigos.find(e => e.id_enemigo === id);
        }
    },

    buscarStats(snapshot, ref) {
        if (ref.startsWith("personaje")) {
            const id = ref.split(":")[1];
            return snapshot.personajes.find(p => p.id_personaje === id);
        }
        if (ref.startsWith("enemigo")) {
            const id = ref.split(":")[1];
            return snapshot.enemigos.find(e => e.id_enemigo === id);
        }
    },

    evaluarFin(estado) {
        const enemigosMuertos = estado.enemigos.every(e => e.estado === "derrotado");
        const personajesMuertos = estado.personajes.every(p => p.estado === "derrotado");

        if (enemigosMuertos) return { tipo: "victoria", motivo: "enemigos_derrotados", timestamp: new Date() };
        if (personajesMuertos) return { tipo: "derrota", motivo: "equipo_derrotado", timestamp: new Date() };

        return null;
    }
};