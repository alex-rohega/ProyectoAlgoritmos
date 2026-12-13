// Traducción de presentación para el visor; no modifica el código ejecutado.
const identifiers = new Map(Object.entries({
  TspResult: "ResultadoTsp",
  TspInstance: "InstanciaTsp",
  Limits: "Limites",
  Deadline: "Plazo",
  Clock: "Reloj",
  two_opt: "dos_opt",
  kenny_recursive: "kenny_recursivo",
  visit: "visitar",
  timeout: "agotar_tiempo",
  skip: "omitir",
  other_indices: "otros_indices",
  start_index: "indice_origen",
  index_distance: "distancia_por_indices",
  save_path: "guardar_ruta",
  maximum_cities: "maximo_ciudades",
  numeric: "numerica",
  improves: "mejora",
  in: "instancia",
  r: "resultado",
  n: "cantidadCiudades",
  i: "indice",
  j: "ciudadCandidata",
  k: "finSegmento",
  s: "origen",
  d: "distancia",
  out: "indices",
  origin: "origen",
  current: "actual",
  visited: "visitadas",
  path: "ruta",
  candidate: "rutaCandidata",
  distance: "distancia",
  result: "resultado",
  deadline: "plazo",
  back: "regreso",
  total: "total",
  index: "indice",
  next: "siguiente",
  best: "mejorDistancia",
  edge: "arista",
  limits: "limites",
  invalid: "entrada_invalida",
  reason: "motivo",
  weight: "peso",
  improved: "huboMejora",
  oldEdges: "aristasAnteriores",
  newEdges: "aristasNuevas",
  code: "codigo",
  message: "mensaje",
  cities: "ciudades",
  distances: "distancias",
  startCityId: "idCiudadOrigen",
  algorithm: "algoritmo",
  started: "iniciado",
  metrics: "metricas",
  candidateEvaluations: "candidatosEvaluados",
  route: "recorrido",
  totalDistance: "distanciaTotal",
  isValid: "esValida",
  initialDistance: "distanciaInicial",
  passes: "pasadas",
  swapsEvaluated: "intercambiosEvaluados",
  swapsAccepted: "intercambiosAceptados",
  status: "estado",
  completed: "completado",
  termination: "terminacion",
  reasonCode: "codigoMotivo",
  profile: "perfil",
  isOptimal: "esOptimo",
}));

const comments = new Map([
  ["// Deterministic nearest-neighbor construction, independently of Kenny's recursion.",
    "// Construye la ruta con el vecino más cercano, sin usar la recursión de Kenny."],
  ["// Keep the origin fixed. Reversing a segment replaces two nonadjacent edges.",
    "// Mantiene fijo el origen. Invertir un segmento sustituye dos aristas no adyacentes."],
  ["// Recheck the entire tour to reject floating-point-only improvements.",
    "// Verifica el recorrido completo para descartar mejoras debidas al redondeo."],
  ["// Local optimum; never a certificate of global optimality.",
    "// Óptimo local; no garantiza que sea el óptimo global."],
]);

const messages = new Map([
  ["Time budget exhausted", "Tiempo disponible agotado"],
  ["Invalid graph dimensions", "Dimensiones del grafo no válidas"],
  ["Matrix must be square", "La matriz debe ser cuadrada"],
  ["Invalid edge weight", "Peso de arista no válido"],
  ["Duplicate city ID", "Identificador de ciudad duplicado"],
  ["Unknown origin", "Origen desconocido"],
  ["Recursive city limit exceeded", "Se superó el límite de ciudades para la recursión"],
  ["Greedy choice cannot complete a finite tour; no alternative searched",
    "La elección voraz no permite completar un recorrido finito; no se buscan alternativas"],
]);

// Se reconocen tokens completos para conservar directivas, cadenas de protocolo,
// bibliotecas estándar y palabras reservadas de C++.
const tokens = /^[ \t]*#[^\r\n]*|\/\/[^\r\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\bstd::[A-Za-z_]\w*(?:::[A-Za-z_]\w*)*|\b[A-Za-z_]\w*\b/gm;

export function spanishAlgorithmSource(source) {
  return source.replace(tokens, (token, offset) => {
    if (token.trimStart().startsWith("#") || token.startsWith("std::")) return token;
    if (token.startsWith("//") || token.startsWith("/*")) return comments.get(token) ?? token;
    if (token.startsWith('"')) {
      const translation = messages.get(token.slice(1, -1));
      return translation ? JSON.stringify(translation) : token;
    }
    if (token.startsWith("'")) return token;
    // .back() pertenece a std::vector; la variable local back sí se traduce.
    if (token === "back" && /\.\s*$/.test(source.slice(0, offset))) return token;
    return identifiers.get(token) ?? token;
  });
}
