# TRAVELER: producción de la introducción

## Alcance

Una cinemática previa al portal existente, en `/traveler`. Canvas 2D para el escenario y las animaciones; React para diálogos y controles. Sin dependencias de animación adicionales. Ningún cambio en algoritmos, API, backend, laboratorio experimental, resultados, lobby ni Graph Coloring. Sin commits ni pushes.

## Referencias e inventario

Se inspeccionaron las cuatro fotografías adjuntas y las ilustraciones `01_ingeniero_formal`, `02_empresario_millonario` y `06_superauto` del ZIP. El traje oscuro, cabello peinado de lado, lentes y sonrisa son las invariantes. Las composiciones del ZIP contienen vehículos y personaje unidos: sirven como referencias, pero no como un rig articulado. No se utiliza vestimenta urbana. El ZIP dejó de estar disponible en su ubicación original durante la inspección; las fotografías locales permanecieron disponibles.

Recursos solicitados a la herramienta integrada de generación:

| Recurso | Estructura | Uso |
| --- | --- | --- |
| Ingeniero | Atlas transparente 4 × 4: cuatro cabezas, dos torsos, extremidades y manos | Rig de dos segmentos para brazos y piernas, expresiones y gestos |
| Aeropuerto | Ilustración panorámica sin vehículos ni personas | Terminal, hangar, montañas, pista y alfombra |
| Superautos | Atlas transparente 2 × 3, carrocerías sin ruedas | Seis colores y diseños, ruedas independientes |
| Jet dorado | Atlas transparente 2 × 2 | Lateral, tres cuartos, puerta y escaleras |
| Expresiones | Atlas transparente 5 × 2 | Diez expresiones, boca y parpadeo |
| Capas ambientales | Atlas transparente 2 × 2 y placa limpia | Terminal, hangar, montañas y alfombra con paralaje independiente |

Las nubes, luces, reflejos, humo, holograma, partículas y ruedas son elementos procedurales del escenario. La banda sonora y efectos se sintetizan mediante Web Audio: no se utiliza música comercial ni clonación de voz.

## Storyboard

1. **La gran entrada · 7 s.** Fundido desde negro, motor, llegada del auto rojo, frenada y humo; puerta articulada; salida del ingeniero, ajuste de saco y caminata con piernas y brazos articulados. El jet está presente desde el primer plano del aeropuerto.
2. **La risa.** Acercamiento, hombros y cabeza acompañan la risa; primer diálogo con escritura y espera de interacción.
3. **La colección.** Plano abierto con seis superautos y jet, títulos dorados secuenciales; gesto orgulloso y diálogo.
4. **El problema.** Siete cuadros cortos, mapa holográfico y recorridos cerrados sobre los mismos destinos. Ambos recorridos son ejemplos ilustrativos independientes del backend. Presentación de Held-Karp y Kenny Recursive y conceptos de distancia, tiempo y calidad.
5. **La despedida.** Salida escalonada de autos; puerta y escaleras del jet se articulan; dos diálogos, saludo, giro, caminata y subida; cierre de puerta.
6. **La misión.** Rodaje y aceleración del jet, despegue, nubes, título y botón para entrar al portal original.

## Reloj y accesibilidad

Un único `requestAnimationFrame` actualiza el controlador y el escenario mediante delta de tiempo. Las esperas de diálogo no detienen la respiración, luces o ambiente. Pausa manual y automática al ocultar la pestaña. Movimiento reducido desactiva sacudidas, flashes y paralaje, y elimina transiciones decorativas. El audio comienza tras una interacción. Los recursos se cargan con progreso por archivos realmente decodificados; un error permite reintentar u omitir.

## Integración

La ruta conserva su URL. Primera visita: introducción. Al finalizar u omitir se guarda una clave local versionada. Visitas posteriores: portal. Repetir vuelve a montar una instancia nueva del controlador. Al salir se cancelan RAF, eventos, imágenes y nodos de audio. El módulo matemático no importa el motor de la cinemática.
