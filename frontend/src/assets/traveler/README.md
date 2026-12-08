# Traveler — Flight Operations: recursos locales

Descarga y selección: 2026-12-01. No hay solicitudes a proveedores de mapas, fuentes ni datos durante la ejecución.

## Mapa

`world-map.geojson`: Natural Earth Admin 0 Countries, escala 1:110m. Geometrías originales, atributos reducidos al nombre del país y JSON compactado; 177 entidades. Proyección equirrectangular implementada en SVG. Las fronteras representan la cartografía de la fuente, no una declaración sobre soberanía.

- Fuente descargada: https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_admin_0_countries.geojson
- Autoría: Natural Earth, Tom Patterson, Nathaniel Vaughn Kelso y colaboradores.
- Licencia: dominio público. https://www.naturalearthdata.com/about/terms-of-use/

## Aeropuertos

`airports.json`: 320 registros de OurAirports. Se conservaron el ID numérico de origen, IATA, nombre, municipio, código ISO del país, latitud y longitud. No se inventaron códigos ni posiciones. El catálogo permite seleccionar hasta 200 destinos únicos conforme al perfil web. La verificación consiste en extracción directa del archivo de la fuente y validaciones de rangos, unicidad y códigos; no es una validación aeronáutica independiente de cada registro.

- Fuente: https://raw.githubusercontent.com/davidmegginson/ourairports-data/main/airports.csv
- Datos y advertencia de calidad: https://ourairports.com/data/
- Licencia: dominio público / Unlicense. https://github.com/davidmegginson/ourairports-data/blob/main/LICENSE
- SHA-256 del CSV descargado: `E58EBA02C17AC4EFF25B6B08EE15F9185C3EB15C77B7B44023004AEE3F3AF923`.
- Selección: aeropuertos con servicio programado, IATA de tres letras y tipo `large_airport`; se incluyen explícitamente SAP y los ejemplos del encargo (también GUA, LAX, GRU, JNB, CAI, NBO y AKL). Después se recorren países en orden ISO, tomando el siguiente IATA disponible de cada país hasta completar 320. Los ejemplos se colocan primero. Códigos de país incluyen territorios; no equivalen a un conteo de estados soberanos.
- La generación usa Fisher–Yates y un LCG uint32 con semilla; SAP queda como primer destino de referencia. El origen puede cambiarse. Es independiente del generador cartesiano C++ y no modifica benchmarks.

## Geometría y unidades

La matriz de aeropuertos usa Haversine, radio medio **6371.0088 km**, diagonal cero y asignación simétrica exacta. Se envía como `inputMode: matrix` mediante el contrato existente. Los IDs se traducen por el orden de la matriz, no se usan como índices. La referencia del radio medio R₁ está en [ITU-R P.1511-3, tabla de parámetros de la Tierra](https://www.itu.int/dms_pubrec/itu-r/rec/p/R-REC-P.1511-3-202408-I%21%21PDF-E.pdf). Es una aproximación esférica de la superficie; no son distancias comerciales, rutas ATS ni tiempos de vuelo operacionales.

Los arcos visuales interpolan grandes círculos y se dividen en el antimeridiano. No cambian los costos devueltos por C++. La animación tiene duración visual independiente del cronómetro del algoritmo. Para movimiento reducido se ofrece avance por segmento. Los modos cartesiano y matriz manual mantienen unidades genéricas y vista esquemática.

`airplane.svg`: dibujo vectorial original creado para este módulo, sin recursos de terceros. Iconos de interfaz y rejilla creados con texto/CSS/SVG; fuentes del sistema, sin dependencias nuevas.

## Archivos del rediseño

- Página y estado: `src/pages/TravelerPortalPage.tsx`, servicios y contratos reutilizados.
- Nuevos: `WorldMap.tsx`, `geography.ts`, `FlightModal.tsx`, `FlightItinerary.tsx`, `TechnicalDetails.tsx` dentro de `src/components/traveler`.
- Adaptados: `ResultPanel.tsx`, `DistanceMatrix.tsx`, `ComparisonTable.tsx`, `traveler.css`, `experiment/ExperimentLab.tsx`, `experiment/ExperimentCharts.tsx`.
- Pruebas geográficas: `tests/flight-geography.test.mjs`. Pruebas de importación existentes conservadas.

Toda regla CSS está bajo `.traveler-lab`; solo la animación usa un nombre global específico `flight-pulse`. Las opciones avanzadas se montan en un dialog nativo con foco y Escape; el estado permanece en la página al cerrarlo. Tokens de escenario impiden aplicar respuestas obsoletas y se invalidan al abandonar el portal. Se conserva `travelerApi.ts`, los cuatro algoritmos y sus límites del catálogo del backend. No se implementa un solver en JavaScript.

## Validación de la fase 2.2

- `npm --prefix frontend ci --offline --no-audit --no-fund`: 73 paquetes instalados, sin cambios en package.json ni lockfile.
- `npm --prefix frontend run build`: TypeScript y Vite satisfactorios. El mapa se carga en un chunk local independiente (~267 kB sin comprimir) y el bundle principal queda por debajo de 500 kB. Sin dependencias nuevas.
- `node --test frontend/tests/benchmark-import.test.mjs frontend/tests/flight-geography.test.mjs`: **22 pruebas aprobadas, 0 fallidas**. Se incluyó `TRAVELER_RESULTS_DIR` apuntando a la exportación real de 216 filas de la fase 2.1, por lo que la prueba CSV/JSON también ejecutó su comprobación de datos reales. Las 14 pruebas anteriores permanecen intactas; se añadieron 8 pruebas geográficas/asíncronas.
- Casos nuevos: Haversine (identidad, cuarto de circunferencia, antípodas y rango JFK–LHR), matriz exactamente simétrica/diagonal cero, IDs no consecutivos y orden de índices, 200 destinos reproducibles sin duplicados, validación de catálogo, proyección/extremos de arcos, corte del antimeridiano, selección precisa entre marcadores cercanos y tokens que descartan respuestas obsoletas.
- Navegador real: instancia inicial de diez destinos sin ejecutar automáticamente, generación, clic y eliminación de MIA, cambio de origen a SIN, cuatro algoritmos mediante comparación real, selección de resultados, trayectorias, zoom/pan/restablecimiento, reproducir/pausar/reiniciar/4×, regreso al origen y mensaje de ruta completada, selección de segmento del itinerario y resaltado en mapa, información y métricas técnicas, opciones avanzadas persistentes y Escape que cierra el modal antes de navegar.
- Matriz manual de dos ciudades con arista 5: distancia devuelta 10 en unidades genéricas. Modo cartesiano de cinco ciudades: cálculo real conservado. Ninguno se presentó como ubicación geográfica ni kilómetros.
- Held-Karp con 20 destinos: `skipped/not_started`, distancia y tiempo mostrados como guiones. Brute Force con 11 destinos/1 ms: `timeout/time_limit`, incumbente válido etiquetado como ruta parcial, sin certificación de óptimo. Nearest Neighbor con **200 aeropuertos** completó con 200 destinos visitados y ruta heurística; es una comprobación funcional, no un estudio de rendimiento.
- Desconexión controlada del contenedor propio: torre offline y acciones de resolución deshabilitadas. Backend restablecido inmediatamente y endpoints health/lobby/color/traveler con HTTP 200. No se editaron fuentes ni pruebas C++.
- Importaciones reales JSON y CSV con configuración/metadatos: 216 observaciones, filtros (Held-Karp → 54 filas), estadísticas, cuatro familias de gráficas, selector de memoria total y escala temporal logarítmica. Se conservaron descargas de originales y significado estadístico.
- Inspección visual: 1366×768, 1920×1080 y 390×844; sin desbordamiento horizontal. Panel de controles sin scroll propio a 1366×768, mapa principal y panel inferior en móvil. Los overrides de viewport se retiraron al terminar. Lobby y Graph Coloring cargaron sus pantallas y conexiones normales.
- `git diff --check`: satisfactorio. El diff fuera de Traveler/frontend está vacío: backend, API, benchmarking, lobby, personaje, Graph Coloring, estilos globales, dependencias y pruebas anteriores sin cambios. No se realizaron commits ni pushes.

Limitaciones: aproximación esférica y datos comunitarios, no navegación aeronáutica real; etiquetas densas requieren zoom y se ocultan salvo base/hover con más de 30 destinos; no se realizó un perfil de FPS ni una campaña entre todos los navegadores/dispositivos. `prefers-reduced-motion` está implementado (sin animación continua y con avance por vuelo), pero no se emuló esa preferencia en la revisión de navegador. La protección frente a respuestas antiguas se verificó con pruebas de tokens y revisión de integración; no se simuló latencia/reordenamiento de red en el navegador.
