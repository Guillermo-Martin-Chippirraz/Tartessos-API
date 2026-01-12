function xpNecesariaAventura(nivel) {
  return 10000 * Math.pow(3, nivel - 1);
}

function xpNecesariaPersonaje(nivel) {
  return 5000 * Math.pow(2, nivel - 1);
}

function calcularNivelAventura(xp) {
  let nivel = 1;

  while (xp >= xpNecesariaAventura(nivel)) {
    xp -= xpNecesariaAventura(nivel);
    nivel++;
  }

  return { nivel, xp_restante: xp };
}

function calcularNivelPersonaje(xp) {
  let nivel = 1;

  while (xp >= xpNecesariaPersonaje(nivel)) {
    xp -= xpNecesariaPersonaje(nivel);
    nivel++;
  }

  return { nivel, xp_restante: xp };
}

module.exports = {
  xpNecesariaAventura,
  xpNecesariaPersonaje,
  calcularNivelAventura,
  calcularNivelPersonaje
};
