# EVW-CRYPTO-H09-L02-C02 · Fidelidad temporal, monetaria y visual

Estado: READY_FOR_HUMAN_REVIEW con bloqueos de contrato · implementación local, sin despliegue.

## Base y alcance

`origin/develop=065ccd7b5e1dac415bda84c692456db534367a3a` es ancestro de C01 `efb2bc33d7aad6d1cf3866e22be18363f4a1c4af`. C02 se creó desde C01 en `feature/evw-crypto-h09-l02-c02-chart-fidelity`. No se modificaron backend, datos, rutas ni dependencias. El código y las pruebas se prepararon en copia temporal de C01 con dependencias existentes, y se trasladaron al worktree C02 aislado.

## Tiempo y gráficos

`LineChartComponent` acepta timestamps ISO con zona explícita (`Z` o desplazamiento), valida fecha y finitud, excluye valores inválidos y todos los duplicados de un mismo instante en cada serie, y ordena por instante. No usa la zona local del navegador. Las coordenadas X son proporcionales a milisegundos dentro de un dominio compartido entre paneles; las etiquetas muestran fecha/hora UTC. Cada panel conserva su propia escala Y. Se muestra un punto aislado y un estado vacío si no quedan puntos válidos. Se cortan tramos con separación superior a 1,5 veces el intervalo seleccionado; si el intervalo no es conocido no se afirma continuidad. Los puntos no se interpolan ni se crean velas. Cada gráfico tiene región horizontal enfocables por teclado cuando el ancho es insuficiente.

**Bloqueo temporal:** la API local auditada serializa `ts_utc` sin zona explícita, y C01 no verificó la semántica de todas las filas históricas productivas. Los puntos sin zona se rechazan y se informa al usuario; con las respuestas actuales que omitan zona, los gráficos/KPI temporales pueden quedar vacíos. Para habilitarlos se necesita un contrato verificado de UTC y migración/normalización segura, o timestamps con zona explícita. No se añadió `Z` por suposición.

Históricos conserva las dos series de líneas observada (`close`) y predicha (`y_hat`) en paneles separados, con la misma escala temporal y escalas Y independientes. La predicción se etiqueta como tal; su timestamp es el del registro, no se inventa el objetivo futuro. Se informa si sus períodos no se solapan o no hay timestamps verificables. **La superposición en un único eje de precio queda bloqueada:** el contrato histórico no identifica la moneda de cotización de ambas series y no permite verificar que coincidan. RSI y MACD usan paneles coordinados temporalmente y escalas separadas; no se modificaron fórmulas.

## Unidades, datos ausentes y Comparar

Se eliminó la tasa fija 950 y se retiró la selección de conversión CLP: se muestran valores nativos con «unidad de cotización no verificada», sin inferir USD para CAD/JPY u otros pares. El contrato actual de latest expone una moneda global por configuración y no identifica una quote fiable por instrumento; por ello **las señales derivadas de Comparar permanecen deshabilitadas para todos los activos** hasta contar con datos de unidades verificables. Las cotizaciones numéricas disponibles se conservan, pero se marcan parciales y con unidad no verificada. No se fabrica HOLD ni retorno 0 por falta de insumos.

Compare consulta cada bloque por separado: conserva activos y datos disponibles; expone estado parcial, sin datos (404) o error y detalle del bloque afectado. Confidence/volatilidad faltantes no reciben categoría inventada. Se oculta el resumen de señales cuando no hay señales calculables. La correlación utiliza intersección exacta de timestamps válidos, excluye duplicados y devuelve ausencia para muestras insuficientes o constantes, en vez de 0 ficticio. Históricos informa error total, error parcial, lista de activos vacía o fallida y gráficos vacíos; sus KPI usan «—» cuando no existe un valor temporalmente verificable.

## OHLC

```text
OHLC_CONTRACT=AVAILABLE (contrato de API local auditado en C01)
OHLC_REAL_DATA=NOT_VERIFIED
CANDLE_RENDERING=DISABLED
FALLBACK=LINE_CHART
```

No se derivan velas desde close. Su futura activación requiere verificar OHLC finitos, orden high/low, timestamps, intervalo, duplicados, cierre de vela, fuente y moneda para cada combinación real.

## Pruebas y evidencia

- `npm test -- --watch=false --browsers=ChromeHeadless`: **85/85 PASS**, frente a 76 de la base; incluye tests de orden y dominio temporal, puntos aislados, intervalos con brechas, timestamps inválidos/sin zona/duplicados, paneles con misma escala temporal y distinta escala Y, correlación alineada, datos parciales, errores y monedas no verificadas. Karma conserva aviso preexistente `404 /base/media/bootstrap-icons.woff2`.
- `npm run build`: **PASS**, bundle inicial 810,58 kB con aviso previo de 800 kB; persisten avisos de estilos home, compare, login y trading-mode. No se cambiaron presupuestos.
- Chrome Headless con API interceptada y respuestas **simuladas**, sin datos productivos: 320, 390, 768, 992 y 1440 × 900; cuatro paneles, brechas, ausencia de selector CLP, tarjeta sin desbordamiento de página y error parcial en Comparar. El gráfico es una región con scroll horizontal y `tabindex=0`. Se inspeccionaron capturas y se corrigió un recorte móvil detectado durante la revisión. Evidencia: [320](l02-c02-evidence/h09-l02-c02-history-320.png), [390](l02-c02-evidence/h09-l02-c02-history-390.png), [768](l02-c02-evidence/h09-l02-c02-history-768.png), [992](l02-c02-evidence/h09-l02-c02-history-992.png), [1440](l02-c02-evidence/h09-l02-c02-history-1440.png).
- La revisión con lectores de pantalla, dispositivos físicos y datos de producción **NO SE EJECUTÓ**. Las capturas son ejemplos simulados, no prueba de disponibilidad ni fidelidad productiva.

## Riesgos y aceptación humana

El contrato de timestamp sin zona explícita y la ausencia de quote fiable impiden afirmar que la experiencia esté operativa o que exista un gráfico superpuesto de precio y predicción con datos reales. La supresión de señales en Comparar es deliberada y afecta funcionalidad previamente visible. Antes de C03/integración, acordar cómo validar/normalizar UTC y añadir una cotización identificada por instrumento, y revisar la decisión de no mostrar señales hasta entonces. No se realizó push, merge ni despliegue.
