# EVW-CRYPTO-H09-L02-C03 · Validación cruzada de contratos y gráficos

Decisión: **BLOCKED_WITH_CONTRACT_ACTIONS**. C03 está preparado para revisión humana, pero no se recomienda cerrar ni integrar L02 mientras Históricos pueda quedar vacío y Comparar carezca de señales con el contrato actual. Base UI `f8d11f62cd7f5d74c7a4de034130f84aab1a2820`; API consultada `c326bfaa18bb4b99b145cee0eaed72343f998f68`. La revisión del código no demuestra el estado de la base productiva.

## Matriz de contratos

| Contrato | Evidencia en API | Conclusión |
|---|---|---|
| UTC, precios | `ingestion_service._ms_to_utc_dt` convierte milisegundos a UTC y elimina tzinfo. `Price.ts_utc` es DateTime sin zona; `history_controller` serializa con `isoformat()`. | El pipeline actual pretende UTC sin zona; no se demuestra la procedencia de todas las filas existentes. |
| UTC, features y predicciones | `features_service` copia el timestamp del precio; `predictions_service` usa el último timestamp de precio y exige feature coincidente. | La semántica se hereda en ese pipeline, pero los tres writers aceptan diccionarios sin validar ni probar procedencia histórica; no existe garantía general por registro. |
| `/assets` | Snapshot basado en base de datos, activos y temporalidades/horizontes. | No establece mercado ni moneda por observación. |
| `/latest/price`, `/latest/prediction` | Ambos presentan `quote_currency` desde `MARKET_QUOTE_CURRENCY` global. La conversión solicitada usa esa misma base global. | No verifica moneda individual, par ni conversión aplicable. |
| `/history/prices`, `/history/predictions` | El primero devuelve OHLC y `source`; el segundo `y_hat`, confianza y explicación. Ninguno identifica el par o moneda de la observación. | No se pueden verificar unidades de series históricas ni una superposición. |
| Modelo y unidad | El servicio actual calcula `y_hat` desde los cierres de la misma serie. | Comparte la unidad de sus entradas bajo ese pipeline; no prueba la procedencia o unidad de registros históricos y latest arbitrarios. |

`config/assets.py` mapea, **solo para ingesta Kraken**, BTC y ETH a USD, EURJPY y CADJPY a JPY, AUDCAD a CAD; el fallback usa `asset/quote` y por defecto la ingesta usa USDT en Binance. EURCAD está explícitamente sin ruta configurada. Estos ejemplos describen configuración de origen, no prueban que las filas actuales provengan de esa configuración: `prices` guarda `source`, pero no símbolo ni quote, y su clave de unicidad tampoco los incluye. No se infiere moneda de visualización ni tasa de conversión. Las señales siguen bloqueadas para toda moneda, incluidas USD, USDT, CAD, JPY y desconocida.

## Muestra y límites

| ASSET | TIMEFRAME | SOURCE | TIMESTAMP_FORMAT | UTC_CONTRACT | QUOTE_CURRENCY | PRICE_UNIT | PREDICTION_UNIT | DATA_FRESHNESS | OHLC_INTEGRITY | RESULT |
|---|---|---|---|---|---|---|---|---|---|---|
| BTC, ETH | 1m (fixture) | fixtures UI | ISO Z / offset | explícito en fixture | no verificada | nativa desconocida | desconocida | no verificada | no verificada | prueba técnica solamente |
| EURJPY, AUDCAD | 1m (configuración) | Kraken configurado, no observado | no observado | no verificado por fila | JPY / CAD en ruta configurada solamente | no verificada | no verificada | no verificada | no verificada | contrato productivo bloqueado |

`127.0.0.1:5000/api/v1/assets` no aceptó conexión. No se consultaron otros entornos ni se usaron credenciales. `PRODUCTION_DATA=NOT_VERIFIED`, `OHLC_REAL_DATA=NOT_VERIFIED`, `CANDLE_RENDERING=DISABLED`. Estas muestras no prueban datos reales ni disponibilidad de API.

## QA y cambios

Los gráficos aceptan zona explícita, convierten offsets, rechazan fechas inválidas, duplicadas o sin zona y muestran el rechazo; ordenan por instante y separan brechas. Las predicciones se dibujan en el timestamp del registro, no en un objetivo inventado; horizonte y temporalidad se consultan por separado. Precio, predicción, RSI y MACD tienen paneles y escalas independientes. En Comparar la correlación alinea instantes exactos; errores y ausencias mantienen la fila y no fabrican cero ni HOLD. Se corrigió el KPI histórico para usar la última observación aceptable por el gráfico, excluyendo timestamps duplicados y valores no finitos; se eliminó el texto que ofrecía un selector de moneda inexistente.

Cobertura nueva: offsets opuestos y brechas, etiquetas globales USD/USDT/CAD/JPY/desconocidas que no habilitan señales, y coherencia KPI/gráfico ante duplicados y datos inválidos. La base ya cubre errores HTTP, ausencia, parcialidad, timestamps sin zona, offset y paneles independientes. No se implementó normalización de UTC sin zona ni prueba de señales habilitadas porque faltan los contratos necesarios. No se ejecutó una matriz nueva de zonas horarias reales de navegador ni validación visual responsive C03; C02 documenta capturas simuladas a 320, 390, 768, 992 y 1440 px. Los estilos responsive siguen presentes; esto no sustituye una revisión visual posterior.

## Acciones requeridas para backend, fuera de esta cápsula

1. Formalizar y aplicar UTC en todas las rutas de escritura; auditar la procedencia histórica y emitir timestamps ISO 8601 con `Z` o offset explícito. Definir tratamiento de filas no verificadas y pruebas de migración/compatibilidad sin alterar datos masivamente en esta cápsula.
2. Persistir y exponer por registro/instrumento identidad estable, exchange, símbolo real, base, quote y procedencia/versionado; impedir mezcla de mercados bajo la misma clave o identificar cambios históricos. Exponer unidad de `close` y de `y_hat` y su trazabilidad al precio de entrada en latest e históricos, no solo una variable global. Cuando exista conversión, exponer moneda origen/destino, tasa, proveedor y timestamp.
3. Exponer y verificar timeframe, horizonte, timestamp de entrada y objetivo, coherencia y frescura de cada observación; establecer reglas de edad verificables para UI. Añadir pruebas con valores ausentes, mismatches y datos reales de prueba representativos. Con metadata confiable implementar activación selectiva de señales sin cambiar umbrales H08.
4. Verificar OHLC reales por mercado y timeframe: finitud, orden high/low, open/close dentro del rango, timestamps, duplicados, intervalo, cierre de vela y fuente antes de activar velas. Repetir QA responsive y multizona con API de pruebas autorizada.

Validación final: `npm test -- --watch=false --browsers=ChromeHeadless` **88/88 PASS** (aviso previo de fuente `bootstrap-icons.woff2`); `npm run build` **PASS** (avisos previos de presupuesto del bundle y estilos); `git diff --check` **PASS**. No se probaron señales habilitadas con unidades verificadas, pues el contrato necesario no está disponible.
