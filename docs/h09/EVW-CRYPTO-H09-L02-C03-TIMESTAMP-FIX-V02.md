# Validación temporal H02 · C03 V02

Validación del 29 de diciembre de 2026, sin modificar registros. El servicio
`crypto_analytics_api` de `crypto-h02-c01` estaba detenido; PostgreSQL
`crypto_analytics_db` estaba saludable y Redis detenido. El servicio habitual
publica `127.0.0.1:5000`. Su imagen no identifica un commit y los hashes de
sus tres controladores históricos difieren de los del repositorio actual
`bf3574a`. No se inició esa imagen con su arranque habitual.

Para la prueba se ejecutó temporalmente el código `app/` actual montado en
solo lectura sobre la imagen de desarrollo, en `127.0.0.1:15050`, con caché
desactivada, transacciones PostgreSQL por defecto de solo lectura y sin
workers, scheduler ni migraciones. Se conservaron `FEATURES_VERSION=f1` y
`MODEL_VERSION=m2` del servicio H02. La autenticación se desactivó solo en
este contenedor temporal. Esto prueba el código actual con las dependencias de
la imagen, no identifica la revisión original de esa imagen.

Se consultaron `/api/v1/history/{prices,features,predictions}` para BTC,
`limit=25`, `order=desc`, y horizonte `5m` en predicciones. Todas las
respuestas fueron HTTP 200. Los totales son metadatos de la API; los rechazos
corresponden únicamente a las 25 filas recibidas por consulta.

| Intervalo | Total precios | Total features | Total predicciones m2 | Rechazo por gráfico |
| --- | ---: | ---: | ---: | --- |
| 1m | 1497 | 1483 | 195 | cierre 25/25; RSI 25/25; MACD 25/25; predicción 25/25 |
| 5m | 800 | 786 | 91 | cierre 25/25; RSI 25/25; MACD 25/25; predicción 25/25 |
| 15m | 600 | 586 | 32 | cierre 25/25; RSI 25/25; MACD 25/25; predicción 25/25 |

Las 225 filas HTTP tenían `ts_utc` sin zona, por ejemplo
`2026-12-28T20:56:00`; `chartTimestamp` exige `Z` u offset explícito y las
rechaza. En cada muestra no hubo timestamps duplicados ni valores no finitos o
nulos en las métricas solicitadas. RSI y MACD comparten la misma muestra de
features, por eso aparecen como dos gráficos en la tabla. Las muestras no
certifican la calidad ni la procedencia de todas las filas de la base.

Ejemplo real 1m: cierre `48582.06`, RSI `44.098316026910766`, MACD
`-24.886995995730103` y predicción `48627.50638762467`, todos con el texto
temporal indicado arriba. El precio incluye `source=binance`; las respuestas
no proporcionan `market_symbol` ni `quote_currency`. La fuente no identifica
el par ni certifica la moneda. El RSI es un índice; el MACD depende de la
unidad del instrumento. La predicción no es una observación de mercado.

La ingesta actual convierte epoch CCXT a UTC y elimina `tzinfo` antes de
persistir. Features copia el timestamp del precio y el algoritmo de predicción
actual usa el timestamp del último precio como referencia; esto no prueba la
procedencia de cada registro histórico ni que el timestamp sea un cierre de
vela o un objetivo de predicción. Los escritores aceptan otras entradas y no
hay linaje inmutable por observación. No se encontró evidencia para certificar
una cohorte; tiempo, instrumento y moneda permanecen `UNKNOWN`. No se añade
zona a las fechas naive ni se superponen precio y predicción. Hace falta el
contrato de procedencia R04 y una estrategia de persistencia revisada para
nuevas observaciones verificables; cualquier migración o clasificación histórica
requiere trabajo y autorización separados.

La primera ejecución aislada omitió `MODEL_VERSION` y heredó el valor por
defecto `m1`, devolviendo cero predicciones; se corrigió la configuración y se
repitieron las nueve consultas con `m2`. Las pruebas Karma de Históricos y
gráficos pasaron 14/14 con datos de prueba; no equivalen a una validación visual
de extremo a extremo con la API real.

## Recuperación funcional y transición versionada

El 29-12-2026 se sirvió el código local de API conectado a H02 con
`transaction_read_only=on`, sin workers ni migraciones. Las respuestas BTC de
precios, features y predicciones (horizonte 5m) fueron HTTP 200. Con límite 200:

| Timeframe | Precios | Features | Predicciones | Rechazos de secuencia por fecha, duplicado o valor |
| --- | ---: | ---: | ---: | ---: |
| 1m | 200 | 200 | 195 | 0 |
| 5m | 200 | 200 | 91 | 0 |
| 15m | 200 | 200 | 32 | 0 |

Todas las referencias observadas carecen de zona; anteriormente se excluían
por esa regla. La vista provisional ordena literalmente referencias válidas,
no las convierte a UTC y utiliza puntos aislados con leyenda de secuencia no
verificada. Los indicadores y predicciones mantienen su valor; las unidades
siguen UNKNOWN. Hay paneles independientes y el modelo no se presenta como una
observación. Para un eje temporal se exige tanto zona como estado VERIFIED.

Chrome local, mediante un proxy a esa API de solo lectura, mostró 25 puntos en
cada uno de los cuatro gráficos para BTC en las tres temporalidades, sin alertas
de consulta. Capturas: [1m](c03-evidence/recovery-h02-btc-1m.png),
[5m](c03-evidence/recovery-h02-btc-5m.png),
[15m](c03-evidence/recovery-h02-btc-15m.png). El perfil de navegador y la sesión
local se usaron exclusivamente para la prueba. Los datos reflejan H02, no
constituyen evidencia de producción.

El contrato optativo `versioned` permite elegir una versión de instrumento,
descubrir más versiones por páginas y consultar una página de hasta 200 puntos
por gráfico sin cargar el grafo de linaje. Las filas ambiguas se excluyen. Una
API sin las tablas o rutas versionadas muestra error en ese modo; el modo
histórico continúa siendo el predeterminado. La ingesta versionada permanece
apagada por defecto y el coste cuadrático del linaje aún limita su adopción.

El backend configurado para la UI publicada responde 200 en `/health`; las
consultas GET a `/assets` y `/history/{prices,features,predictions}` respondieron
401 sin sesión. No se conocen por ello los tamaños, timestamps o rechazos en
producción, ni puede establecerse una comparación de datos con H02.

### Preparación para revisión y eventual despliegue

No se ha desplegado ni solicitado modificar la base persistente. Antes de una
decisión de despliegue, revisar los commits y las capturas, obtener una sesión
HTTP de solo lectura para verificar producción y registrar las versiones y
artefactos API/UI actualmente publicados. Conservar esos artefactos y sus
configuraciones como respaldo; comprobar su disponibilidad y el procedimiento de
reinstalación. La recuperación legacy de UI puede evaluarse separadamente de
la activación versionada. No habilitar captura ni migraciones sin autorización
específica y revisión del coste. Ante regresiones, restaurar los artefactos y
configuraciones previos mediante el procedimiento operativo aprobado; no
revertir migraciones de linaje con datos almacenados ni borrar versiones. Tras
el rollback, comprobar salud y respuestas autenticadas. Este plan no ejecuta
respaldo, despliegue ni rollback.
