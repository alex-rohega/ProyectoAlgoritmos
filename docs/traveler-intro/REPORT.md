# TRAVELER — reporte de la introducción

La introducción se integra en `http://localhost:18080/traveler`, antes del portal existente. La primera visita muestra la cinemática; terminarla u omitirla guarda `traveler.intro.seen.v1`. Las visitas siguientes abren el portal. **Repetir introducción** permite volver a verla y está deshabilitado durante un cálculo.

## Recursos gráficos

Se generaron **7 imágenes originales**, conservadas como PNG en `source-art/`, y **40 sprites individuales transparentes** en `frontend/src/assets/traveler/intro/sprites/`.

| Recurso | Entrega |
| --- | --- |
| Ingeniero elegante | Atlas 4 × 4: cuatro cabezas, torso frontal y en tres cuartos, brazos, antebrazos, manos y piernas |
| Rostro | Atlas 5 × 2: neutral, sonrisa, risa, habla, boca cerrada, pensativo, sorpresa, confianza, mirada directa y parpadeo |
| Vehículos | Atlas 2 × 3: rojo, amarillo, negro, azul, blanco y dorado; ruedas independientes |
| Jet dorado | Atlas 2 × 2: lateral, tres cuartos, puerta e interior cálido, escaleras |
| Aeropuerto | Placa de dirección artística al atardecer y una placa limpia de cielo/pista |
| Escenario por capas | Atlas 2 × 2: terminal, hangar, montañas y alfombra con barreras doradas |

Hay **5 spritesheets** y dos placas ambientales. El runtime carga seis texturas WebP con progreso real al terminar cada descarga y decodificación; los PNG de retrato se solicitan al aparecer el diálogo. `manifest.json` registra las dimensiones y recortes reales. Los prompts exactos y las referencias utilizadas están en [prompts.md](prompts.md). La herramienta integrada eligió resoluciones distintas de algunas solicitadas en los prompts; no se aumentaron artificialmente para presentarlas como ilustraciones nativas 1080p.

Para volver a recortar los PNG originales y comprimir las texturas:

```powershell
python docs/traveler-intro/prepare_assets.py --source docs/traveler-intro/source-art
```

El script requiere Pillow. No es una dependencia de ejecución del sitio.

## Escenas y animaciones

1. **La gran entrada:** fundido desde negro, auto rojo con desaceleración, ruedas ligadas a la distancia, suspensión, frenada y humo; puerta que pivota; salida del personaje, ajuste de saco y caminata articulada hacia el jugador.
2. **La risa:** cabeza, expresión, ojos, hombros y vocalización caricaturesca; diálogo exacto con escritura progresiva.
3. **La colección:** apertura de plano, seis vehículos, jet visible, títulos Empresario / Playboy / Filántropo y pose con brazos cruzados.
4. **El problema del viajero:** los seis diálogos solicitados, gesto de pensamiento y lentes, mapamundi, ciudades, ciclos cerrados, dos recorridos sobre los mismos destinos, cinco algoritmos y conceptos de distancia/tiempo/calidad. Los ejemplos están identificados como ilustrativos y no consultan ni reemplazan cálculos reales.
5. **La despedida:** seis salidas escalonadas con ruedas, luces y humo; apertura del jet y despliegue de escaleras, dos diálogos, saludo, giro en tres cuartos, caminata y subida, cierre de puerta.
6. **Comienza la misión:** aceleración del jet, ascenso, luces, seguimiento de cámara, transición de nubes, título y botón que muestra el portal existente.

La caminata usa un **rig de dos segmentos con cinemática inversa**, apoyos alternados, elevación del pie, contramovimiento de brazos, torso y transición de parada. No es un PNG desplazado ni una tira de diapositivas. Los diálogos combinan expresiones, boca abierta/cerrada, parpadeo, respiración y gestos. Cielo, terreno, nubes, montañas, terminal, hangar, alfombra, aeronave, autos, personaje, iluminación, partículas e interfaz se componen por capas con distintos factores de profundidad.

## Audio

`AudioManager.ts` sintetiza una composición original con acordes y arpegios, acompañamiento más rápido durante el despegue y reducción de música durante la explicación. Incluye motores deportivos, frenada, puertas, pasos amortiguados, flashes, risa tonal caricaturesca, escritura, señales tecnológicas, ambiente, motores de jet y transiciones. No incorpora grabaciones comerciales ni imita la voz real del ingeniero.

El audio se desbloquea con la interacción inicial. Los controles permiten silencio, volumen de música y volumen de efectos. Pausar u ocultar la pestaña suspende el contexto. Salir cierra el contexto y detiene los nodos.

## Tecnología y archivos

**Canvas 2D + React + TypeScript + Web Audio.** No se añadieron paquetes. Canvas cubre el número de texturas y los rigs de esta secuencia; incorporar Phaser o PixiJS añadiría otro runtime para una cinemática acotada. GSAP duplicaría el reloj central. Las transiciones y estados se sincronizan con un solo `requestAnimationFrame`, sin cadenas de temporizadores. React presenta controles, lectura y títulos.

Archivos existentes modificados:

- `frontend/src/App.tsx`: la ruta Traveler utiliza la entrada con introducción.
- `frontend/src/pages/TravelerPortalPage.tsx`: prop opcional y botón para repetir, deshabilitado cuando hay un cálculo activo.

Archivos nuevos:

- `frontend/src/pages/TravelerEntryPage.tsx`: persistencia local, carga diferida e intercambio entre introducción y portal.
- `frontend/src/components/traveler/intro/`: `TravelerIntro`, `CinematicCanvas`, `DialogueBox`, `CinematicControls`, `CinematicLoader`, `MissionTitle` y estilos aislados.
- `frontend/src/game/travelerIntro/`: configuración editable de diálogos, controlador, cargador, cámara, animadores de personaje/vehículos/aeronave, compositor de escenas y audio.
- `frontend/src/assets/traveler/intro/`: texturas, PNG individuales y manifiesto.
- `frontend/tests/traveler-intro.test.mjs`: regresiones del reloj y recorridos ilustrativos.
- `docs/traveler-intro/`: storyboard, fuentes gráficas, prompts, preparación de recursos, comprobación de API y este reporte.

## Pruebas de frontend

`npm --prefix frontend run build`: TypeScript estricto y bundle de producción correctos.

`node --test frontend/tests/*.test.mjs`: **34/34 pruebas pasaron**. Incluyen cinco pruebas nuevas para orden de escenas y esperas, completar antes de avanzar, pausa manual/visibilidad/reinicio, independencia del framerate y validez de ambos ciclos ilustrativos. Las regresiones anteriores de fuentes de algoritmos, geografía, comparación e importación de benchmarks también pasaron.

`git diff --check`: sin errores de espacios.

## Pruebas del backend y API

Se utilizó el contenedor que ya sirve el proyecto, `informe-tiempo-tsp`, sin cambiar su configuración:

```powershell
docker exec informe-tiempo-tsp ctest --test-dir /workspace/backend/build --output-on-failure
```

**6/6 grupos pasaron:** Kenny, estabilización, benchmark, ayuda del benchmark, algoritmos y HTTP.

`node docs/traveler-intro/verify-api.mjs http://localhost:18080`: los cinco algoritmos devolvieron rutas válidas y la comparación devolvió cinco resultados válidos sobre una instancia pequeña. La respuesta completa se conserva en `api-verification.json`, separada de los resultados experimentales del proyecto.

## Pruebas reales de navegador

Se probó en el navegador Chromium integrado, servido por el backend real de `localhost:18080`:

- Entrada inicial, carga, inicio por Enter, orden completo de seis escenas y finalización mediante **Comenzar misión**.
- Ruedas y movimiento corporal observados en fotogramas de la secuencia; poses, expresiones, holograma, salida de autos, subida y jet en ascenso revisados visualmente. Las revisiones detectaron y corrigieron uniones del rig, una extremidad duplicada, tamaño/centro de ruedas y alineación de puerta/escaleras.
- Primer clic completa la escritura; el siguiente avanza. Avance con Espacio, pausa/reanudación, Escape y cierre de la opción de omisión.
- Controles de silencio y volumen utilizados sin errores de consola. Esto verifica el funcionamiento de los controles; no constituye una evaluación auditiva de la mezcla.
- Al terminar se comprobó que ya no quedan `.traveler-intro` ni `.ti-canvas` en el DOM y que la URL permanece `/traveler`.
- **Los cinco algoritmos se ejecutaron desde el portal después de la cinemática**, sobre cinco aeropuertos reales. También se abrieron comparación, código C++ de Kenny y Experimentación.
- Recargar entra directamente al portal; repetir abre la introducción; omitir devuelve inmediatamente al portal.
- Vistas revisadas: **1366 × 768**, **1920 × 1080**, **2560 × 1080** y **390 × 844**, además del panel estrecho por defecto. En **768 × 1024** se verificaron los límites del diálogo y la ausencia de desbordamiento mediante el DOM; la captura en ese tamaño falló en la herramienta. En móvil se comprobó visualmente que el diálogo más largo queda completo dentro de la pantalla. El escenario conserva su relación de aspecto.

## Límites y cobertura pendiente

- La animación es un rig 2D de recortes ilustrados, con perspectiva y cámara simuladas; no es un modelo 3D ni animación dibujada individualmente para cada fotograma. Los detalles de contacto, ropa y profundidad son aproximaciones propias de esta técnica.
- Algunas imágenes fuente son menores que 1920 × 1080; el escenario lógico es 1920 × 1080 y escala conservando proporciones. Puede percibirse suavizado al ampliar mucho las texturas.
- Música y risa son síntesis original, sin diálogo hablado. La mezcla necesita evaluación auditiva humana si se quiere una producción musical final más elaborada.
- No se midieron 60 FPS de manera sostenida en una gama de equipos. Se limita DPR, se reutilizan atlas y se evita volver a dibujar escenas congeladas.
- No se probó un teléfono/tablet físico, eventos táctiles de hardware ni Safari/Firefox. La prueba móvil usó viewport de navegador y clics equivalentes a los controles de toque.
- La pausa automática por visibilidad y movimiento reducido cuentan con implementación y cobertura del controlador; faltan comprobaciones en distintos sistemas y políticas de ahorro de energía. La ruta de error de carga ofrece reintento/omisión, pero no se simuló una caída de red en el navegador.

## Conservación del proyecto

**Backend C++, cinco algoritmos, cálculos, resultados experimentales, laboratorio experimental, lobby, Graph Coloring y módulos ajenos permanecen sin cambios de código.** El diff de los archivos existentes se limita al cambio de ruta y al botón de repetición. Las pruebas del backend solo escriben sus artefactos de prueba habituales en el directorio de build ignorado. No se realizaron commits ni pushes.
