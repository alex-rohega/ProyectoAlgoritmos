# TRAVELER — Cinematic Polish Update 2.0

Se conserva la historia, los diez diálogos, las seis escenas, el ingeniero elegante, los seis autos, el jet dorado, la alfombra y el motor Canvas/React existente. La actualización modifica exclusivamente la introducción y sus pruebas/documentación. No añade dependencias de ejecución ni otro reloj de animación.

## Corrección posterior — naturalidad del ingeniero

Las capturas del usuario revelaron defectos que la revisión anterior no había resuelto: postura abierta de rodillas al detenerse, collar separado en las vistas giradas, dos antebrazos superpuestos y labios demasiado exagerados. Esta corrección sustituye el tratamiento facial y corporal descrito inicialmente más abajo:

- Los recortes de `head-left` y `head-back` incluían el comienzo del torso situado debajo en el atlas. La preparación ahora termina en la primera franja transparente completa: las regiones quedan en 328 × 485 y 334 × 462, sin el segundo fragmento de cuello/collar. Se conservan los atlas originales.
- El rostro conserva las sonrisas y los labios de los retratos originales. Se retiran del montaje facial las bocas generadas que producían sonrisas forzadas y labios fruncidos. Al callar vuelve la expresión original; al hablar se usan aperturas moderadas, transiciones y una retención mínima de 90 ms. La aproximación sigue basada en texto.
- La flexión de rodillas se proyecta en profundidad para la vista frontal. La pelvis sigue los apoyos efectivos, la separación lateral se adapta al giro y la detención recoge un pie por vez hasta una postura relajada, conservando un pie de apoyo.
- Cada gesto dibuja un único conjunto de antebrazo/mano alrededor del codo. Se moderan presentación y señalamiento; el saludo mantiene el codo doblado. Después del diálogo el brazo vuelve gradualmente al reposo.

Validación de esta corrección: **47/47 pruebas de frontend aprobadas**, incluyendo regresiones de postura al detenerse, proyección de rodillas y relajación del brazo; TypeScript y build de producción correctos. Registro: `character-natural-tests.txt`.

Se reprodujeron nuevamente las seis escenas en el navegador real y se inspeccionaron capturas pausadas de la postura frontal, la sonrisa, la caminata de perfil y las escaleras. El recorte de perfil confirma la unión del cuello con el saco. La consola final no registró errores ni advertencias; el botón final regresó a Traveler y retiró el canvas de introducción. La página queda en el inicio para repetirla. Esta corrección no modifica vehículos, prensa, historia, textos, audio, cámara, backend ni módulos del laboratorio.

## Problemas encontrados y correcciones

| Implementación anterior | Corrección 2.0 |
| --- | --- |
| Fase de pasos periódica independiente del desplazamiento | La fase acumula distancia recorrida, considerando perspectiva; el pie de apoyo conserva un anclaje en coordenadas del escenario |
| Cambios directos entre poses | Mezcla exponencial de hombros, codos, torso, cabeza, mirada, caderas y gestos |
| Aparición gradual al salir del auto | Preparación dentro del vehículo, puerta animada, dos apoyos de pie, inclinación, recuperación y oclusión por carrocería/puerta, sin fundido de opacidad del personaje |
| Humo que seguía al auto | Emisión de partículas con posición, velocidad, vida, expansión y opacidad propias; permanecen donde se emitieron |
| Frenado basado solo en interpolar posición | Curva analítica con posición, velocidad y aceleración coherentes; ruedas, luces, suspensión, humo, cámara y motor consumen esos valores |
| Expresiones que bloqueaban la boca al hablar | Emoción, formas de boca, mirada, parpadeo y cejas se componen por separado |
| Dos flashes de pantalla completa | Fotógrafos con cámaras articuladas, destellos localizados y límite global de frecuencia |
| Giro por estrechamiento y sprites reflejados | Nuevas vistas izquierda y posterior de cabeza/torso, mezcla de poses y desplazamiento de articulaciones; no se estrecha horizontalmente el personaje para girarlo |
| Abordaje por reducción de tamaño y opacidad | Recorrido hacia las escaleras, apoyos en siete peldaños con escala constante durante la subida, pausa/mirada, inclinación e ingreso ocultado por el fuselaje y el marco |
| Pasos y obturadores programados por intervalos independientes | Eventos emitidos por contactos, peldaños y cámaras que se consumen en el mismo frame de la cinemática |

## Recursos gráficos nuevos

La herramienta integrada `image_gen` produjo **cuatro atlas originales**, conservados en `polish-source-art/`. Los prompts exactos están en `polish-prompts.json`.

- `press-bodies-v2`: ocho bases individuales de adultos de prensa, con distintos rostros y vestimentas, sin brazos.
- `press-arms-v2`: ocho conjuntos independientes de brazos, manos, cámaras y micrófonos.
- `mouths-v2`: ocho parches compatibles: cerrada, entreabierta, A, E/I, O/U, sonrisa cerrada, sonrisa con dientes y risa.
- `turns-v2`: cabeza y torso en tres cuartos izquierdos y vista posterior izquierda.

Se entregan **28 PNG transparentes nuevos** y cuatro recortes adicionales de los recursos existentes para pantorrillas/zapatos. El manifiesto pasa de 40 a **72 regiones**, conservando todas las anteriores. Se cargan diez texturas de ejecución; el progreso cuenta descargas y decodificaciones reales. Ninguno de los recursos previos se elimina.

Para regenerar los nuevos recortes y WebP:

```powershell
python docs/traveler-intro/prepare_polish_assets.py
```

El script conserva el manifiesto anterior y añade las regiones 2.0. Requiere Pillow únicamente para preparar recursos, no para ejecutar el sitio.

## Caminata y apoyos

`FootPlacement` conserva anclajes durante apoyo, levanta el pie en un arco durante balanceo y recupera gradualmente un paso pendiente al detenerse. La cadencia depende de distancia y escala/perspectiva, no de `sin(tiempo)` independiente de la trayectoria. Ocho claves de oscilación corporal representan contacto, descenso, paso, subida y el lado opuesto. Se articulan muslo, pantorrilla y zapato para mostrar talón/planta/punta.

El rig compensa la altura de caderas cuando un apoyo necesita alcance, conserva la longitud de las extremidades y coordina brazos opuestos, hombros, cabeza y retraso del saco. La alfombra incluye ajuste de ropa, saludo discreto, mirada hacia prensa, anticipación y recuperación al detenerse.

El trayecto hacia el avión dura aproximadamente once segundos de caminata. Al subir, el pie adelantado alcanza el peldaño antes de elevar el cuerpo; después se recoge el pie posterior. Siempre existe un apoyo. La escala se conserva en los siete peldaños. La puerta espera hasta después del ingreso de ambos pies.

## Actuación de los diálogos

`CharacterPerformance.ts` contiene una entrada para cada intervención. Sus señales usan las posiciones de frases en el texto y el progreso real de escritura. Completar el texto de inmediato produce una recuperación breve de los gestos pendientes; no teletransporta las manos.

| Intervención | Actuación |
| --- | --- |
| Risa y nuevo problema | Anticipación, risa con cabeza/hombros, señalar, desafío y sonrisa confiada |
| Aerolínea y colección | Reloj, brazos abiertos, presentación de vehículos/jet, regreso al jugador |
| Introducción al TSP | Barbilla, mirada pensativa, idea con dedo, presentación del holograma |
| Ciudades | Mano abierta, mirada y señalamiento que acompañan la aparición de destinos |
| Recorrido cerrado | Origen, arco de mano, énfasis de visita única y regreso |
| Distancia mínima | Inclinación, preocupación humorística al mencionar la fortuna, gesto de dinero y presentación de ruta |
| Algoritmos | Señalamiento progresivo de cinco filas; etiquetas Exacto/Heurístico sin cambiar la explicación matemática |
| Comparación de resultados | Gestos explicativos de ciudades, distancia y tiempo/reloj; cierre confiado |
| Despedida | Saco, jet, reloj, mirada y saludo |
| Remate | Pequeña risa, señalamiento al jugador, sonrisa y despedida |

Después de escribir se mantiene respiración, cambios suaves de apoyo y mirada. Cada línea dispone de un único gesto secundario ocasional de lentes/reloj/saco, distribuido en el tiempo.

## Rostro

La emoción se mantiene en ojos, cejas y mejillas. La boca se compone con parches de bordes suaves almacenados en caché. Se usan caracteres, vocales y puntuación para aproximar formas y pausas. **No es sincronización fonética con voz** ni análisis de audio. El parpadeo funciona de forma independiente y con intervalos variables; los reflejos de flashes sobre los lentes son locales.

## Prensa, flashes y profundidad

Hay **cinco fotógrafos, dos camarógrafos y dos periodistas**, distribuidos a ambos lados de la alfombra y detrás de las barreras. Se reutilizan variantes del atlas en distintas profundidades. Cabeza, torso, piernas y equipos se componen por separado. Cada cámara tiene su propio ciclo de elevación, seguimiento, inclinación y descenso. Los operadores ajustan el cuerpo y realizan desplazamientos laterales pequeños.

Los flashes se proyectan desde el punto del equipo que se está dibujando, incluyendo sus transformaciones. Un director global impone al menos **0.92 segundos entre disparos**: como máximo dos en cualquier ventana de un segundo. Se mantienen pequeños y localizados, sin lavado de pantalla completa. Incluyen obturadores diferenciados, brillo de lentes/vehículos y reflejo de suelo.

En **Ajustes de efectos visuales** se pueden elegir flashes normales, suaves o desactivados, independientemente del sonido. `prefers-reduced-motion` desactiva los destellos. La prensa continúa moviéndose al apagarlos. El perfil de efectos reducidos disminuye partículas y composición decorativa, sin sustituir la caminata del protagonista.

Los elementos se ordenan por profundidad. La salida del auto utiliza pases anterior/posterior de carrocería; la entrada al avión utiliza máscaras del fuselaje y de la puerta. Hay sombras generales y de contacto en pies/peldaños.

## Vehículos, avión, cámara y sonido

Cada auto tiene encendido y salida escalonados, aceleración propia, transferencia de peso, suspensión, giro de ruedas por distancia y atenuación de motor al alejarse. Los autos que abandonan la escena permanecen fuera durante el despegue.

El mismo jet realiza encendido, rodaje, aceleración, elevación del morro y ascenso. Sus ruedas muestran movimiento, la sombra permanece sobre la pista y se separa al ganar altura. La transición usa nubes de diferentes tamaños y velocidades. Se reutilizan texturas de iluminación, viñeta y el fondo estático del holograma (panel, brillo, rótulos y mapa).

La cámara interpola encuadres bajos de llegada, seguimiento parcial de auto, acercamiento durante alfombra/risa, plano abierto de colección, énfasis de explicación, seguimiento hacia escaleras y despegue. La vibración depende de la aceleración y se desactiva con movimiento reducido.

El audio sigue generándose mediante Web Audio, sin grabaciones comerciales ni clonación de voz. Los canales de motor siguen revoluciones/velocidad. Contactos de pies y escaleras, frenos, puertas, ropa y obturadores usan eventos del renderer. Se añadieron ambiente de prensa y variación de obturadores. Los buffers de ruido se reutilizan. Se conservan silencio, volumen, pausa y cierre del contexto al salir.

## Pruebas de frontend

`npm --prefix frontend run build`: TypeScript estricto y producción correctos.

`node --test frontend/tests/*.test.mjs`: **44/44 pruebas aprobadas**, incluyendo las diez nuevas. El registro está en `polish-frontend-tests.txt`.

Las pruebas nuevas comprueban:

- Anclajes durante apoyo y cadencia equivalente a 30, 60 y 144 Hz.
- Recuperación gradual al detenerse.
- Apoyo sobre peldaños reales y escala constante de subida.
- Derivadas de posición/velocidad, reposo y salidas escalonadas.
- Emisión independiente de humo y pool acotado/reutilizado.
- Frecuencia global y desactivación/reducción de flashes.
- Actuación definida para todos los textos y adaptación al completar instantáneamente.
- Boca independiente de emoción y pausas por puntuación.
- Entrada sin opacidad y puerta abierta hasta terminar el ingreso.
- Reinicio del reloj con conservación de opciones visuales.

## Pruebas del backend

`docker exec informe-tiempo-tsp ctest --test-dir /workspace/backend/build --output-on-failure`: **6/6 grupos aprobados**.

La comprobación de la API real ejecutó los cinco algoritmos y una comparación, todos con rutas válidas. La evidencia se guarda separadamente en `polish-api-verification.json`; no se modifican los resultados experimentales.

## Validación visual y rendimiento

Se abrió realmente `http://localhost:18080/traveler` y se reprodujeron las seis escenas hasta el botón final. Se repitieron los tramos corregidos. Las capturas consecutivas y pausadas permitieron revisar frenado, puerta, primer y segundo apoyo al salir, recuperación del torso, caminata, actuación de los diez textos, boca durante expresión pensativa, cámaras independientes, salidas escalonadas, comienzo/mitad de escaleras, ingreso, rodaje y elevación del mismo jet.

La revisión detectó y corrigió rodillas abiertas durante la caminata frontal, aparición de cabeza demasiado erguida al salir, brazo separado del pasamanos, interior de la puerta poco legible y costes altos de desenfoques y del mapa del holograma. Se ajustaron altura de caderas, dirección de flexión, elevación del pie y preposición sentada; se acercó el brazo al pasamanos; se retiraron filtros de prensa por fotograma y se almacenó el holograma estático. La prensa conserva profundidad por tamaño, oclusión y recorte.

Mediciones finales a **1366 × 768**, leídas de los diagnósticos DOM del canvas durante reproducción:

| Tramo/perfil | Muestras de FPS | Tiempo de dibujo CPU por frame |
| --- | --- | --- |
| Holograma, normal, tras almacenar el mapa | 56.1 y 48.2 | 4.06 y 4.42 ms |
| Holograma, efectos reducidos | 60.0 y 60.0 | 4.07 y 4.43 ms |
| Caminata de despedida, normal | 55.0 | 4.68 ms |
| Escaleras, normal | 60.0 | 2.95 ms |
| Rodaje, normal | 60.0 | 1.88 ms |

Son ventanas aproximadas de un segundo de RAF en el navegador integrado, **no un benchmark controlado ni mediciones de GPU**. Antes de almacenar el holograma se observaron muestras de 27.5–32 FPS en esa explicación; la llegada había dado 53–59 FPS. El perfil reducido conserva la actuación. No se garantiza una tasa constante ni se atribuye toda diferencia a un único cambio.

Se verificaron inicio y controles a **390 × 844** y **319 × 740**. A 319 px, los controles activos de pausa, reinicio, sonido, efectos y omitir permanecen separados del logotipo, dentro del viewport y sin desbordamiento horizontal (`scrollWidth === clientWidth === 319`). Se retiró la dimensión temporal al terminar.

Se probaron pausa/continuación, completar texto instantáneamente, avance, repetición, flashes normales/suaves/desactivados y efectos reducidos. Con flashes desactivados la prensa continuó moviéndose. La consola no registró errores ni advertencias en la pasada final. La revisión de audio confirma integración de eventos y controles; **no se presenta como evaluación auditiva del timbre o de la mezcla**.

Al pulsar **COMENZAR MISIÓN**, Traveler regresó al laboratorio y el canvas de intro dejó de existir. Desde la interfaz se resolvió una instancia real con Held-Karp (10 destinos) y se compararon los cinco algoritmos en una instancia de cinco destinos: todos mostraron `completed`. Held-Karp, Brute Force y NN + 2-Opt dieron 25,081.484807 km; NN y Kenny Recursive, 25,217.549251 km. El visor abrió `kenny_recursive.cpp` (52 líneas) y la pestaña Experimentación cargó su importador existente. Estas ejecuciones de comprobación no alteran los resultados experimentales guardados.

La página se deja en la pantalla inicial, lista para reproducir. Las mediciones y comprobaciones de alcance están resumidas también en `polish-verification.json`.

## Archivos

Modificados exclusivamente dentro de la introducción:

- `CharacterAnimator.ts`, `VehicleAnimator.ts`, `AircraftAnimator.ts`, `CameraController.ts`, `SceneRenderer.ts`.
- `CinematicController.ts`, `introConfig.ts`, `AudioManager.ts`, `AssetLoader.ts` y manifiesto.
- `CinematicCanvas.tsx`, `CinematicControls.tsx`, `TravelerIntro.tsx` y CSS de la cinemática.
- Pruebas de introducción existentes, adaptadas a las duraciones nuevas.

Nuevos módulos: `CharacterMotion`, `CharacterPerformance`, `PoseBlender`, `FootPlacement`, `FacialAnimator`, `PressAnimator`, `PaparazziDirector`, `ParticleSystem`, `VehiclePhysics` y `SceneSignals`. Nuevos tests: `traveler-polish.test.mjs`. Recursos y documentación nuevos: `*-v2.webp`, PNG individuales, fuentes gráficas, preparación, prompts y reportes bajo `docs/traveler-intro/`.

## Límites técnicos y artísticos

- El escenario y el rig siguen siendo 2D con perspectiva simulada; no hay geometría 3D, captura de movimiento ni tejido simulado. Las oclusiones y el contacto de la mano con el pasamanos se aproximan con poses y máscaras del escenario ilustrado. El acceso pequeño del jet exige una inclinación marcada.
- La prensa utiliza bases reutilizadas y conjuntos de brazos/equipo; no son nueve personajes animados fotograma por fotograma.
- Las bocas aproximan articulación a partir del texto. No se entrega voz hablada y la mezcla necesita evaluación auditiva humana.
- La validación de navegador no sustituye pruebas en dispositivos físicos ni una matriz completa de GPU/navegadores. No se garantiza 60 FPS en todo equipo.
- El reporte 1.0 se conserva como registro anterior; este documento describe la actualización 2.0.

## Conservación del proyecto

El diff de las rutas protegidas está vacío: **backend C++, cinco algoritmos, cálculos, resultados experimentales, laboratorio, visor de código, mapamundi principal, páginas del portal/lobby, Graph Coloring y módulos ajenos permanecen intactos**. Los textos existentes no cambian; `introConfig.ts` solo incorpora nuevas duraciones y marcas de coreografía. No se realizaron commits ni pushes.
