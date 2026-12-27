# EVW-CRYPTO-H09-L01-C01 · Auditoría de navegación y accesibilidad

Estado: READY_FOR_HUMAN_REVIEW · Modo: AUDIT_ONLY_LOCAL · 26-12-2026

## Base y alcance

Base autorizada: `develop` en `0fd7c9e61578f062028d9d4f837628b9f202f5a5`; al iniciar coincidían HEAD y `origin/develop`. Rama: `feature/evw-crypto-h09-l01-c01-navigation-audit`. Se inspeccionaron el componente y plantilla de landing, su SCSS local y global, las pruebas, la directiva `cryptoReveal` y estilos de movimiento. No se modifica código productivo ni la jerarquía H08.

## Inventario y comportamiento actual

| Orden | Sección | Destino en navegación actual |
|---|---|---|
| 1–2 | Hero; Product Pulse | Sin ancla de navegación |
| 3–6 | Analiza, Predice, Compara, Sigue | `#analiza`, `#predice`, `#compara`, `#sigue` |
| 7–8 | Señales con contexto; Comunicaciones | Sin ancla de navegación |
| 9 | Flujo | `#flujo` |
| 10–11 | Principios; CTA final | Sin ancla de navegación |

El hero enlaza a Analiza y Señales enlaza a Flujo. Los CTA de ingreso usan `routerLink="/login"`. Ambos menús contienen los mismos cinco destinos. Cada destino es una sección nombrada por `aria-labelledby` y tiene `tabindex="-1"`. El enlace nativo conserva el fragmento y ejecuta el desplazamiento; `navigateToSection` cierra el menú y difiere el foco a la sección con `preventScroll: true`. No existe cálculo de sección activa ni `aria-current`. El header está en el flujo normal (en móvil es `position: relative`), no es sticky ni fijo: desaparece al desplazar la página.

Recomendación editorial: conservar los cinco destinos H08; Product Pulse, Señales y Comunicaciones son secciones independientes sin destino propio y no necesitan incorporarse automáticamente a ScrollNav. Su incorporación como enlaces adicionales requeriría decisión editorial humana. Mientras ocupan la línea de activación, no atribuirlas falsamente a otra sección; tampoco marcar una sección durante hero, Principios o CTA.

El menú móvil usa botón nativo, `aria-controls`, `aria-expanded`, etiqueta dinámica y atributo `hidden`. Abre/cierra por activación, cierra al seleccionar enlace, clic exterior, Escape o resize a 768 px; Escape devuelve el foco al botón. No es un diálogo modal: no atrapa foco ni bloquea scroll. El orden DOM pone marca, navegación desktop, ingreso, botón móvil y navegación móvil antes del hero; los elementos ocultos salen del recorrido normal. Los gráficos horizontalmente desplazables tienen `tabindex="0"` y nombre accesible. Existe indicador CSS de foco para enlaces y botón. Un `h1` precede a `h2` de secciones y sus `h3`/`h4` subordinados. Las navegaciones tienen nombres accesibles distintos.

`cryptoReveal` usa su propio IntersectionObserver de una sola activación, fuera de Angular, y desconecta al revelar y destruir. Sin observer o con movimiento reducido revela inmediatamente. CSS global reduce animaciones y fuerza `scroll-behavior: auto`; el desplazamiento actual no solicita movimiento suave explícitamente. No debe reutilizarse el estado de reveal como estado activo: tienen ciclos de vida y objetivos distintos.

## Hallazgos

| Severidad | Hallazgo y evidencia | Consecuencia / acción C02 |
|---|---|---|
| Media | No hay indicador activo ni `aria-current` en los enlaces. | No se comunica la posición actual; añadir estado coherente visual y semántico. |
| Media | Header en flujo normal, fuera de pantalla al desplazarse. | Un indicador situado solo allí no será visible durante scroll; decidir si se necesita navegación persistente, sin asumir header fijo ni modificar jerarquía sin revisión. |
| Media | Hay secciones editoriales sin destinos entre enlaces existentes. | Evitar asignaciones engañosas y definir explícitamente estado sin selección. |
| Media | El foco programático ocurre por temporizador tras clic, mientras el fragmento nativo desplaza. | Verificar desplazamiento y foco con teclado, hash directo e historial; no mover foco durante scroll manual ni duplicar desplazamiento. |
| Baja | Menú no modal permanece abierto al tabular fuera; clic exterior cierra sin devolver foco y resize puede ocultar el elemento enfocado. | Revisar foco y cierre en cambios de viewport; no imponer trampa modal sin necesidad. |
| Baja | Marcado semántico y estilos sugieren accesibilidad, pero no se ejecutó lector de pantalla ni auditoría exhaustiva de contraste. | Comprobar con tecnologías asistivas y teclado real antes de aceptar C02. |

## Revisión responsive y límites

Chrome Headless 137 con viewport emulado de 900 px de alto: inspección visual del estado inicial y medidas DOM. A 320 y 390 px el header se distribuye en dos filas; menú e ingreso visibles, de 44 px de alto; navegación desktop oculta. A 768, 992 y 1440 px se muestra navegación desktop y se oculta botón móvil. No se observó recorte del header ni desbordamiento horizontal del documento en estas vistas iniciales. La captura no verifica toda la página, zoom, rotación, menú abierto, lector de pantalla ni todas las interacciones: cubrirlos en C02. Las primeras capturas con `--window-size` no se usaron como evidencia móvil por el ancho mínimo de ventana de Chrome; se sustituyeron por emulación de viewport.

## Diseño propuesto para ScrollNav

| Alternativa | Ventaja | Limitación |
|---|---|---|
| IntersectionObserver | Asíncrono, nativo y coherente con Angular y la directiva existente. | Ratios no comparan bien secciones de alturas diferentes; requiere regla de desempate y tratamiento de huecos. |
| Scroll con `requestAnimationFrame` | Control geométrico preciso de la línea de activación. | Trabajo continuo y limpieza; medir repetidamente puede costar más. Útil como fallback limitado. |
| Solo fragmento URL | Simple y conserva enlaces profundos. | No refleja scroll manual y el hash puede quedar obsoleto. |

Recomendación: observador independiente de `cryptoReveal`, en navegador y fuera de la zona Angular; señal Angular para el identificador activo, con actualizaciones solo cuando cambie. Observar secciones editoriales, incluidas las sin enlace, o límites equivalentes, para poder expresar ausencia de selección. Definir activa la sección que contiene una línea horizontal de referencia próxima al borde superior del área visible; para una sección sin enlace o antes/después del contenido navegable, estado `null`. No usar exclusivamente el porcentaje visible. Si una sección es corta y se cruza rápidamente, resolver por geometría y orden documental en cada notificación; para secciones largas mantenerla mientras la línea permanece dentro. Al final de documento conservar la regla de línea, sin forzar Flujo en CTA.

1. En carga, hash directo, resize y restauración de historial, calcular el estado inicial según geometría. La URL mantiene su función de ancla; el scroll manual actualiza estado, sin reescribir hash ni historial.
2. Al seleccionar un enlace, mantener comportamiento nativo de fragmento, cierre móvil y foco explícito del destino con `preventScroll`; el observador confirma el estado una vez alcanzada la posición. No enfocar desde el observador. Resolver interrupciones del desplazamiento por el usuario sin bloquear estado.
3. Usar una banda de activación estable y desempate determinista por orden y posición; pequeña histéresis en el límite, ajustable por pruebas, evita oscilación con scroll lento. No depender de un único threshold de visibilidad de toda la sección.
4. Actualmente el offset del header es cero, pues no es fijo. Si se aprueba hacerlo persistente, medir su altura real, recalcular al redimensionar y aplicar offset coherente a detección y anclas (`scroll-margin-top`); no reservar su altura cuando esté fuera de pantalla.
5. Reflejar el mismo estado en ambas navegaciones, con `aria-current="location"` solo en el enlace activo de cada navegación visible y sin estado cuando no hay destino representado. Añadir subrayado, borde u otra señal de forma además de color, manteniendo foco visible. No usar anuncios live repetitivos durante scroll.
6. Respetar movimiento reducido, no introducir scroll suave obligatorio; conservar enlaces nativos, teclado, CTA y menú. El observador y `cryptoReveal` operan independientemente. Considerar inicialización browser-only, fallback de scroll pasivo con `requestAnimationFrame` cuando falte IntersectionObserver y limpieza de observer, listeners, RAF y temporizadores en destrucción.

## Matriz de pruebas y aceptación C02

| Caso | Resultado exigido |
|---|---|
| Cada ancla desktop/móvil, Enter y puntero | Hash y sección correctos; foco anunciado; menú móvil cerrado; sin doble salto. |
| Scroll manual arriba/abajo y límites lentos | Estado único, estable y correcto; sin mover foco ni modificar historial. |
| Hero, Product Pulse, Señales, Comunicaciones, Principios y CTA | Ningún enlace marcado mientras la línea de referencia está en sección sin destino. |
| Sección corta/larga, salto rápido, final, carga con hash e historial | Regla determinista, inicialización y restauración correctas. |
| 320, 390, 768, 992, 1440 px; resize y zoom | Menús correctos, foco conservado o restaurado cuando se oculta control, contenido y controles accesibles. |
| Menú abierto, Tab/Shift+Tab, Escape, clic exterior | Orden lógico, Escape restaura foco; sin foco perdido ni navegación oculta enfocable. |
| Lector de pantalla y navegación por encabezados | Nombre y estado de enlace comprensibles, `aria-current` correcto; no anuncios continuos. |
| Movimiento reducido y sin IntersectionObserver | Sin animación obligatoria; contenido visible; fallback y anclas funcionales. |
| Destrucción y recreación del componente | Observer, listeners, RAF y temporizadores liberados; sin callbacks posteriores. |
| Integración `cryptoReveal`, login y gráficos | Reveal y CTA siguen funcionando; desplazamiento horizontal por teclado permanece utilizable. |

Cubrir el algoritmo con pruebas unitarias de geometría, estados y limpieza; complementar con pruebas de navegador para scroll real, teclado y tamaños, y revisión manual con lector de pantalla. No agregar dependencias ni cambiar presupuestos sin justificación y autorización. Riesgos: zonas sin ancla, múltiples secciones visibles, header de altura variable si cambia, diferencias de navegador al combinar hash y foco, navegación invisible durante scroll y callbacks tardíos. Aceptación: matriz satisfecha, jerarquía H08 intacta, un estado accesible y estable, sin regresiones en pruebas y build.

## Validación ejecutada

- `npm test -- --watch=false --browsers=ChromeHeadless --include='**/public-landing.component.spec.ts'`: 18/18 satisfactorias. La primera ejecución aislada falló al abrir el puerto Karma (EPERM); repetida fuera del sandbox satisfactoriamente.
- `npm run build`: satisfactorio con Node 20.19.5. La primera ejecución aislada no resolvió Google Fonts; repetida fuera del sandbox satisfactoriamente. Advertencias existentes: bundle inicial 809,88 kB frente al presupuesto de aviso 800 kB y estilos de home, trading-mode, login y compare sobre su umbral de aviso. No se alteraron presupuestos.
- Servidor local de desarrollo respondió HTTP 200. Capturas y mediciones de cabecera realizadas en los cinco anchos indicados. La inspección de teclado y lector de pantalla se limita a código y pruebas unitarias existentes; no se declara validación manual completa.
