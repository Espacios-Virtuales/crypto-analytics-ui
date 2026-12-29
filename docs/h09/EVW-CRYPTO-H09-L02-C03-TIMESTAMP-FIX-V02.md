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
