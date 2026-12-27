# EVW-CRYPTO-H09-L01-C02 · ScrollNav accesible

Estado: READY_FOR_HUMAN_REVIEW · Modo: IMPLEMENTATION_LOCAL

## Base y alcance

`develop` y `origin/develop` se verificaron en `0fd7c9e61578f062028d9d4f837628b9f202f5a5`. Rama: `feature/evw-crypto-h09-l01-c02-scrollnav`. C01 está documentada en el commit local `2d4368d`, en su rama de auditoría; el usuario aprobó C01 y autorizó continuar desde `develop` aunque el informe aún no se encuentre en esa base. No se integraron ramas principales. Los archivos H06 sin seguimiento permanecen ajenos al commit.

## Implementación

- Los únicos destinos siguen siendo Analiza, Predice, Compara, Sigue y Flujo. Las demás secciones se observan para reconocer que no tienen enlace, sin alterar su orden ni agregar navegación editorial.
- La sección que contiene la línea de referencia (20 % del viewport, máximo 120 px desde arriba) determina el estado. Si no es uno de los cinco destinos, el estado es `null`. Se conserva el destino anterior hasta 4 px más allá de su borde para reducir oscilaciones; puede mantenerse transitoriamente dentro de esa banda.
- Un `IntersectionObserver` propio, distinto de `cryptoReveal`, observa las secciones con una franja de un píxel alrededor de la línea. Se recrea al cambiar el tamaño. Una actualización geométrica programada con `requestAnimationFrame` en scroll, como máximo una por fotograma, cubre saltos grandes que atraviesen la franja entre entregas del observer y funciona también si no existe la API. Los callbacks y listeners se instalan fuera de la zona Angular; solo se actualiza la señal cuando cambia el valor.
- Los enlaces activos en ambas variantes reciben `aria-current="location"` y subrayado visible, además del color. El menú oculto permanece fuera de la presentación visual y del árbol accesible por sus reglas existentes. No se agregan anuncios live.
- Los enlaces conservan su comportamiento nativo y el historial; el scroll manual no cambia hash ni foco. La selección conserva cierre de menú y foco diferido con `preventScroll`. Escape mantiene la devolución de foco. El estado no provoca desplazamientos ni animaciones nuevas.
- La creación es solo en navegador; al destruir se desconectan el observer y listeners, se cancela el fotograma pendiente y el temporizador de foco. El header sigue en el flujo normal.

Corrección de precisión respecto a C01: aunque la landing no invoca scroll suave, Bootstrap establece scroll suave globalmente cuando no se prefiere movimiento reducido. La regla global existente de movimiento reducido fuerza `scroll-behavior: auto`; ScrollNav no añade animación.

## Validación

- Node 20.19.5, Chrome Headless 137: `npm test -- --watch=false --browsers=ChromeHeadless --include='**/public-landing*.spec.ts' --include='**/crypto-reveal.directive.spec.ts'` — **30/30**. Incluye estado y ausencia, ascenso/descenso, banda de estabilidad, hash/popstate, resize, foco, enlaces a login, destrucción/recreación, observer ausente y pruebas existentes de menú y `cryptoReveal`.
- `npm run build` — **PASS**. Presupuestos sin cambios. Avisos: bundle inicial 810,11 kB frente al umbral de 800 kB; estilos de home, trading-mode, compare y login sobre sus umbrales de aviso. Son advertencias, no errores.
- Navegador con viewport emulado 320, 390, 768, 992 y 1440 × 900: sin desbordamiento horizontal del documento en las vistas comprobadas; alternancia móvil/desktop correcta. En cada ancho se comprobó el estado al desplazarse por Analiza, Compara y Predice en ambas direcciones, Comunicaciones sin selección y Flujo.
- A 390 px con `prefers-reduced-motion: reduce`: carga directa `#predice`, apertura de menú, Escape con retorno de foco, selección móvil de `#compara`, vuelta atrás a `#predice` y activación real de `#analiza` con Enter: correctas. Las pruebas de navegador comprobaron propiedades DOM y foco en Chrome, no un lector de pantalla real.
- La primera automatización de scroll utilizó una coordenada incorrecta y fue corregida antes de la ejecución satisfactoria. La inspección no sustituye una revisión manual con lector de pantalla, zoom y dispositivos físicos.

## Propuesta visual pendiente de aprobación

[Ver esquema de navegación persistente](EVW-CRYPTO-H09-L01-C02-persistent-nav-proposal.svg). Es una propuesta conceptual: barra compacta inferior en desktop y selector plegable en móvil, con estado visible mediante texto y subrayado, sin sección activa ficticia. Aparecería después de salir del header y necesitaría prueba de solapamiento con contenido, zoom, teclado, Escape y lector de pantalla. No se ha implementado ni se ha convertido el header en sticky. Cualquier incorporación requiere revisión humana previa.

## Límites y seguimiento

El indicador actual se encuentra en el header normal y deja de verse al bajar; la propuesta persistente es una decisión aparte. La cobertura de teclado, historial y movimiento reducido se hizo en Chrome emulado, no con todos los navegadores ni tecnologías asistivas. Revisar manualmente voz y foco con lector de pantalla y validar la propuesta antes de cualquier barra persistente. No se añadieron dependencias ni se realizó push, merge o despliegue.
