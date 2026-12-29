/*
 * Este objeto existe porque varias pantallas preguntan si hay otro aparato conectado: aquí la respuesta siempre es no.
 */
const Sync = {
  LISTAS: [], VALORES: [], MAPAS: [],
  activo: () => false,
  soloVer: () => false,
  config: () => null,
  programar() {},
  mostrarEstado() {}
};
