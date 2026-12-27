# EVW-CRYPTO-H09-L01-C02 · ScrollNav accesible

Estado: READY_FOR_HUMAN_REVIEW · Modo: IMPLEMENTATION_LOCAL

## Corrección posterior · navegación sticky (27-12-2026)

El usuario aprobó sustituir la propuesta previa por el encabezado existente persistente. Esta sección prevalece sobre las afirmaciones históricas posteriores que describen el header en flujo normal o la navegación persistente como no implementada. La corrección parte de `819c3a316a0e03eeb03d5e2d1d3197fdcd0815de` en `feature/evw-crypto-h09-l01-c02-scrollnav`.

- El header usa `position: sticky; top: 0`, fondo opaco de ancho completo, borde, sombra y `z-index`. El contenedor `.landing` usa `overflow: clip` en lugar de `hidden`, evitando crear el contenedor de scroll que impediría el sticky. Se mantienen los cinco destinos y sus estados `aria-current`.
- La altura real del header alimenta `--landing-header-height`: `scroll-margin-top` añade 16 px y la línea ScrollSpy se sitúa 24 px bajo el borde inferior del header, limitada al viewport. Un `ResizeObserver` detecta cambios de tamaño del header y el evento `resize` cubre cambios de ventana y la ausencia de ese observador; se liberan observadores y listeners al destruir. El menú móvil limita su altura y permite desplazarse si el viewport es bajo.
- Chrome Headless 137, viewport emulado de 900 px de alto: sticky en `top: 0`, fondo opaco y ausencia de desbordamiento horizontal en 320, 390, 768, 992 y 1440 px. En cada ancho se activaron los cinco enlaces y se verificaron hash, foco, sección activa y posición del destino bajo el header; también se comprobó `null` en Comunicaciones. En móvil se verificó Escape y retorno del foco. Se inspeccionaron visualmente capturas de los cinco anchos. Al redimensionar de 320 a 992 px, el header cambió de 113 a 108 px y el margen de ancla de 129 a 124 px.
- Las pruebas de landing y `cryptoReveal`, incluida la cobertura de cambios de altura por resize y `ResizeObserver`, pasan; el build de producción pasa con las advertencias de presupuesto preexistentes. No se usó lector de pantalla ni dispositivo físico; quedan para revisión humana. Se mantuvo la preferencia de movimiento reducido y no se añadió una animación.
- Sin push, merge ni despliegue. El servidor y las capturas temporales de la verificación se retiran al cerrar la cápsula; se preservan los archivos H06 ajenos.

## Implementación y validación originales de C02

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
