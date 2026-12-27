# EVW-CRYPTO-H09-L01-C03 · QA y preparación de integración

Fecha: 2026-12-27 · Estado: READY_FOR_HUMAN_REVIEW · Sin publicación ni despliegue

## Corrección final · idioma HTML (2026-12-27)

Esta sección actualiza los hallazgos y la recomendación histórica siguientes. La rama `feature/evw-crypto-h09-l01-c03-qa` partió del commit C03 `47d3255`. `src/index.html` declara ahora `lang="es-CL"`; la búsqueda del código de aplicación no encontró asignaciones que cambien el idioma del documento. Se agregó `tests/html-language.test.cjs`, prueba independiente ejecutada con `node --test tests/html-language.test.cjs` (1/1 PASS). Esta prueba comprueba el archivo de entrada real; no depende del HTML que Karma genera para su propio runner.

Chrome Headless verificó `document.documentElement.lang === "es-CL"` al cargar `/`, seleccionar `#analiza`, navegar por el CTA a `/login` y volver con el historial. La primera automatización no alcanzó a cargar la landing dentro de su plazo; la repetición tras la carga inicial pasó. La suite completa `npm test -- --watch=false --browsers=ChromeHeadless` pasó 76/76; `npm run build` pasó con los mismos avisos presupuestarios: bundle inicial 810,58 kB frente a 800 kB y estilos de home, trading-mode, compare y login por encima de sus umbrales de aviso. `git diff --check` pasó.

Investigación del aviso de iconos: el `@font-face` de `src/styles.scss` y el paquete `bootstrap-icons` ya existen en `0fd7c9e`. La suite completa de esa base se ejecutó en una copia temporal y pasó 68/68 con el mismo `404: /base/media/bootstrap-icons.woff2`; la suite actual pasó 76/76 con ese aviso. El CSS servido hace referencia a `./media/bootstrap-icons.woff2`, pero la petición resuelta bajo `/base/media/` por el runner Karma obtiene 404. En el servidor de aplicación, `/media/bootstrap-icons.woff2` respondió HTTP 200 con tipo `font/woff2`; el build produjo `browser/media/bootstrap-icons-CVBWLLHT.woff2`, idéntico byte a byte al archivo del paquete. La evidencia identifica una petición fallida del entorno de pruebas, preexistente; no demuestra un fallo de la fuente en la aplicación. No se modificaron recursos ni dependencias. La primera comparación con la base usó una opción de puerto no admitida y no ejecutó pruebas; se repitió correctamente con el puerto predeterminado.

**Pendientes y aceptación:** lector de pantalla, dispositivos físicos y control real de zoom del navegador siguen en **NOT_RUN**. La corrección elimina el idioma incorrecto detectado estáticamente, pero no valida pronunciación ni accesibilidad completa. Puede recomendarse el cierre técnico local condicionado a revisión humana de esos riesgos y a la aprobación explícita del plan de integración; no se integraron ramas principales ni se publicó nada.

## Evidencia histórica anterior a la corrección

## Historia y base

`develop`, `origin/develop` y `origin/master` se verificaron en `0fd7c9e61578f062028d9d4f837628b9f202f5a5`, tras `git fetch origin`. La rama QA `feature/evw-crypto-h09-l01-c03-qa` se creó desde la punta C02 `3dbf290a408f176f3418de6e4ecf4e10d0877999`. Su historia contiene `819c3a316a0e03eeb03d5e2d1d3197fdcd0815de` (ScrollSpy) y `3dbf290a408f176f3418de6e4ecf4e10d0877999` (sticky). C01 tiene el commit exclusivamente documental `2d4368d4172dfc0a7ef34897c8fd0ef55d1a9982`, en `feature/evw-crypto-h09-l01-c01-navigation-audit`, aprobado por el usuario; no forma parte aún de C02 ni de esta rama. C02 incluye su propio [informe](EVW-CRYPTO-H09-L01-C02.md) y propuesta visual histórica. El informe C01 se comprobó directamente en su commit; no se copió ni duplicó.

La simulación sin escritura `git merge-tree 0fd7c9e HEAD feature/evw-crypto-h09-l01-c01-navigation-audit` identificó únicamente la adición remota del informe C01 y ningún conflicto. Esta simulación se hizo antes del commit C03; este añade únicamente este informe y capturas en rutas distintas a C01. `git merge-tree --write-tree` no pudo escribir objetos por la protección de `.git`; la simulación de tres árboles sin escritura sí se completó. Repetir la comprobación sobre las puntas reales inmediatamente antes de integrar.

## Pruebas automatizadas

| Prueba | Resultado | Evidencia y límites |
|---|---|---|
| `npm test -- --watch=false --browsers=ChromeHeadless` | PASS, 76/76 | Node 20.19.5, Chrome Headless 137. Cobertura existente de landing, scroll, banda de estabilidad, resize/ResizeObserver, fallback sin IntersectionObserver, menú, foco, CTA, destrucción, cancelación de temporizador y `cryptoReveal`. |
| `npm run build` | PASS con avisos | Se mantienen los umbrales de `angular.json`. Ya en C01 existían avisos de bundle inicial > 800 kB y estilos de home, trading-mode, compare y login > 4 kB; el build actual vuelve a avisar en esas mismas categorías. El tamaño puede variar por los cambios de C02; no se afirma igualdad de bytes. |
| `git diff --check` | PASS | Sin errores de whitespace antes del commit. |

Karma emitió `404: /base/media/bootstrap-icons.woff2` durante la suite, que terminó aprobada. No se ha determinado si el aviso ocurre en la base; no se clasifica como regresión nueva ni se modificó código ajeno para ocultarlo. En la primera ejecución de la automatización visual la landing no estuvo lista dentro del plazo; una repetición tras completar la carga pasó.

## Chrome emulado y evidencia visual

En 320, 390, 768, 992 y 1440 × 900 px se comprobaron en navegador: encabezado sticky en `top: 0`, ausencia de desbordamiento horizontal del documento, activación de las cinco anclas, hash, foco en el destino, estado `aria-current` único por navegación, y posición de cada destino por debajo del encabezado. Se verificó ausencia de selección al desplazarse a Comunicaciones. En móvil se verificó apertura, Escape y retorno de foco. A 390 px, con movimiento reducido emulado, se verificaron carga directa de `#predice`, regreso de historial desde `#compara`, activación mediante Enter de `#analiza` y CTA hacia `/login`. La altura dinámica y sus observadores se cubren además por pruebas unitarias y por la verificación de resize registrada en C02.

Capturas de Predice y header durante scroll: [320](c03-evidence/h09-c03-320.png), [390](c03-evidence/h09-c03-390.png), [768](c03-evidence/h09-c03-768.png), [992](c03-evidence/h09-c03-992.png), [1440](c03-evidence/h09-c03-1440.png). Fueron inspeccionadas visualmente; son estados puntuales, no grabaciones del desplazamiento completo.

Se hizo una **aproximación de reflujo** a escala 200 % con viewport CSS 720 × 450 y factor de dispositivo 2, equivalente al espacio CSS disponible de un viewport 1440 × 900 a esa escala: sin desbordamiento del documento y con menú móvil visible. No equivale a activar el control real de zoom del navegador ni valida todas las interacciones a zoom elevado. Prueba real de zoom del navegador: **NOT_RUN**.

## Accesibilidad y riesgos residuales

**Hallazgo preexistente:** `src/index.html` declara `<html lang="en">` tanto en `0fd7c9e` como en la rama QA, aunque la landing está en español y no declara un idioma alternativo en su contenedor. Puede producir pronunciación incorrecta en lectores de pantalla; falta comprobarlo con tecnología asistiva y corregir el idioma en el alcance apropiado. No se modificó código productivo en esta cápsula.

- Teclado y foco: PASS para Enter, Escape y foco al destino en Chrome emulado; no se realizó una auditoría completa de Tab/Shift+Tab en todas las secciones y combinaciones de zoom.
- Movimiento reducido: PASS para los recorridos indicados; estilos existentes eliminan movimiento obligatorio.
- Lector de pantalla: **NOT_RUN**. No se validaron anuncios de `aria-current`, orden de lectura ni foco con NVDA, VoiceOver u otro lector real.
- Dispositivos físicos: **NOT_RUN**. Quedan por revisar sticky, gestos, teclado móvil y menú con tamaños de pantalla y barras de navegador reales.
- Zoom real del navegador y otras combinaciones de navegador/tecnología asistiva: **NOT_RUN**. La emulación de reflujo no sustituye esta revisión.
- `cryptoReveal`, fallback y limpieza se validaron mediante pruebas automatizadas; la ausencia de fugas en sesiones prolongadas no se midió con perfilador.

Las comprobaciones ejecutadas de navegación pasaron; el idioma declarado es un hallazgo de accesibilidad preexistente. Los NOT_RUN son riesgos residuales y no deben interpretarse como aprobaciones.

## Plan de integración propuesto — no ejecutado

1. Tras revisión humana y autorización expresa, volver a consultar y actualizar las referencias remotas; verificar que `develop` sigue en la base esperada o repetir la conciliación y pruebas si avanzó. Preservar los dos elementos H06 sin seguimiento.
2. En un entorno de integración limpio, simular nuevamente la unión de C01 y la punta final C03 y comprobar conflictos. Incorporar a `develop` mediante merge de `feature/evw-crypto-h09-l01-c01-navigation-audit` y después merge de `feature/evw-crypto-h09-l01-c03-qa`, preferentemente conservando ambos commits de merge. Esto conserva `2d4368d`, `819c3a3`, `3dbf290` y el commit de este informe sin copiar el archivo C01 ni reescribir la historia. No es necesario integrar por separado la rama C02, ya ancestro de C03.
3. Verificar que los cuatro commits son ancestros de la punta resultante, que ambos informes existen, ejecutar de nuevo pruebas y build sobre el resultado integrado, y revisar `git diff --check` y el estado. Resolver cualquier divergencia solo con autorización pertinente.
4. Si fuera necesario revertir después de integrar, identificar cada commit de merge y usar `git revert -m 1 <merge-C03>`; si se requiere retirar también el informe C01, revertir separadamente su merge. Evaluar dependencias y validar el resultado antes de compartirlo. No usar reset destructivo en ramas compartidas.
5. Las ramas locales C01, C02 y C03 son candidatas a limpieza posterior solo después de integración y aprobación; no se eliminan en esta cápsula.

Recomendación: **lista para revisión humana y preparación de integración**, con cierre de L01 condicionado a resolver o aceptar expresamente el hallazgo de idioma, decidir o completar las validaciones NOT_RUN, revisar la advertencia de Karma y aprobar explícitamente la integración. No se inicia L02 automáticamente.
