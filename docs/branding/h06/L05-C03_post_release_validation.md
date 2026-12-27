# EVW-CRYPTO-H06 · Validación final post-release

## Trazabilidad

- Fecha de comprobación: `2026-10-29` (`America/Santiago`, UTC−03:00; proceso en UTC: `2026-10-30`).
- Repositorio: `Espacios-Virtuales/crypto-analytics-ui`.
- Referencia solicitada: `master@ebad3db58b3de571589e5caca8d1b570103b482f`.
- `HEAD` = `origin/master` = `ebad3db58b3de571589e5caca8d1b570103b482f`; la rama estaba limpia antes de crear esta ampliación y sus capturas.
- Deployment productivo: `dpl_ANTMAfgL2ShxSV5TbCMwbUy2QqhY`, `READY`, target `production`; alias `https://crypto-analytics-ui.vercel.app/`; commit fuente `master@ebad3db58b3de571589e5caca8d1b570103b482f`.
- Esta ampliación no modifica el acta [L05-C03 original](L05-C03_production_smoke.md). No hubo cambios de código, configuración, dependencias, datos de producción, credenciales, órdenes, deployment, merge ni push.

## Validación técnica

Entorno local: Node `v24.21.0`, npm `11.19.0`, Chrome Headless `137.0.0.0`. Node sigue fuera del rango `engines` declarado (`^20.19.0 || ^22.12.0`), conforme al MINOR-03 existente.

| Control | Estado | Evidencia |
| --- | --- | --- |
| Sincronización `master` / `origin/master` | PASS | Ambos resolvieron al SHA de referencia indicado arriba. |
| `npm run build` | PASS | Exit `0`; bundle inicial raw `799.79 kB`, transferencia estimada `158.05 kB`. |
| `npm test -- --watch=false --browsers=ChromeHeadless` | PASS | Exit `0`; `52/52` pruebas. |

El build conserva los cuatro warnings SCSS existentes: Home `7.98 kB` (+`3.98 kB` sobre 4 kB), Compare `7.81 kB` (+`3.81 kB`), Login `6.42 kB` (+`2.42 kB`) y Trading Mode `6.79 kB` (+`2.79 kB`). No apareció un warning nuevo. Karma volvió a reportar `404 /base/media/bootstrap-icons.woff2`; las 52 pruebas concluyeron correctamente. No se corrigió incidentalmente ninguno de estos hallazgos.

## Smoke público productivo

Prueba en Chrome Headless real sobre el alias productivo. Las rutas SPA y el CTA se inspeccionaron en el DOM ejecutado; endpoints de API consultados mediante GET.

| Control | Estado | Resultado |
| --- | --- | --- |
| Landing `/` | PASS | Título `Crypto Analytics`; monograma CA cargado con texto alternativo oficial; lema visible `Lee el mercado con contexto.`; header y navegación `Analiza / Compara / Sigue / Flujo` visibles a 768 px. |
| Navegación SPA / CTA | PASS | El CTA `Ingresar` de landing se pulsó y llevó a `/login`; los enlaces de navegación por sección están presentes. |
| Login `/login` | PASS | Renderizado, labels de correo y contraseña y CTA `Entrar`. Con correo de prueba inválido (`not-an-email`) y contraseña vacía, el formulario mostró `Email inválido.` y `Contraseña requerida.`, marcó ambos campos inválidos y mantuvo deshabilitado `Entrar`. No se ingresaron credenciales ni se envió autenticación. |
| Health UI `/health` | PASS | El botón `Probar conexión` mostró `Online`, `API READY` y `Conexión exitosa`; el navegador recibió `/api/v1/ready` con HTTP `200`. |
| API `/api/v1/health` | PASS | HTTP `200`; JSON `service=crypto-pilot-api`, `status=ok`, `version=v1`. |
| API `/api/v1/ready` | PASS | HTTP `200`; JSON `status=READY`; base de datos, features, predictions y prices `ok`; coherencia temporal `OK`. |
| Errores JS / recursos estáticos | PASS | Chrome no registró excepciones JavaScript, errores de consola, fallos de carga ni respuestas HTTP de error durante el recorrido público. |

Los valores de health/ready se reducen a estado y checks operativos; no se conserva contenido de cuenta ni credenciales.

## Smoke autenticado

**AUTHENTICATED_SMOKE: NOT_VALIDATED_AUTH.** No había una sesión autorizada disponible al iniciar la prueba. Se abrió Chrome en un perfil temporal aislado en `/login` para permitir que el responsable inicie sesión manualmente. No se observaron, copiaron ni registraron contraseñas, tokens, cookies o contenido de sesión. Mientras no se complete ese recorrido, no se declara PASS para vistas privadas ni se declara apta L05-C03 para cierre.

| Control | Estado | Límite actual |
| --- | --- | --- |
| Login exitoso → `/dashboard` | NOT_VALIDATED_AUTH | Requiere intervención manual con cuenta de prueba autorizada. |
| Dashboard, activo e indicadores | NOT_VALIDATED_AUTH | No se accedió sin sesión autorizada. |
| Assets | NOT_VALIDATED_AUTH | No se accedió sin sesión autorizada. |
| History, tablas y gráficos | NOT_VALIDATED_AUTH | No se accedió sin sesión autorizada. |
| Compare | NOT_VALIDATED_AUTH | No se accedió sin sesión autorizada. |
| Trading Mode, lectura analítica sin órdenes | NOT_VALIDATED_AUTH | No se accedió sin sesión autorizada; no se ejecutaron órdenes. |
| Logout | NOT_VALIDATED_AUTH | No hubo sesión que finalizar. |
| `/dashboard` después de logout | NOT_VALIDATED_AUTH | No equivale a comprobar únicamente el guard sin sesión. |

## Cobertura tablet y estados vacíos

Viewport de landing: `768 × 1024` CSS px en Chrome. La captura evidencia header, hero, navegación y CTA en el primer viewport. `document.documentElement.scrollWidth = 753` y `clientWidth = 753`; por tanto, no hubo overflow horizontal de página en landing. El viewport medido es 768 px; los 15 px restantes corresponden al scrollbar vertical de Chrome. Las tablas pueden conservar scroll interno.

| Control | Estado | Evidencia / límite |
| --- | --- | --- |
| Landing tablet: header, hero, navegación y CTA | PASS | Captura nueva `production-landing-768.png`. |
| Overflow DOM a 768 px | PASS · Landing | Medición `scrollWidth/clientWidth = 753/753`. No se extrapola a vistas privadas sin sesión. |
| Estados vacíos | NOT_VALIDATED | Se localizaron plantillas vacías implementadas en Assets, Compare, History/gráficos y grilla; las specs existentes no incluyen fixtures visuales vacíos para ellas. No se alteraron datos reales ni se fabricó un estado productivo. |

Capturas públicas sanitizadas: [landing 768 × 1024](screenshots/L05-C03-post-release/production-landing-768.png) y [login 768 × 1024](screenshots/L05-C03-post-release/production-login-768.png). No contienen datos de usuario.

## MINOR preservados y aceptación

Se mantienen exactamente los cuatro MINOR de L05-C01/L05-C02, sin corrección ni reclasificación incidental:

1. `MINOR-01`: tonos financieros físicos heredados en Dashboard.
2. `MINOR-02`: helpers gold heredados sin consumidores.
3. `MINOR-03`: Node local `v24.21.0` fuera del rango declarado en `engines`.
4. `MINOR-04`: symlink local autorreferente en `node_modules` que afecta `npm ls --depth=0`.

No se añade un MINOR nuevo. No se detectaron bloqueantes en build, suite o superficie pública. La validación autenticada y logout permanecen como requisito pendiente para la aceptación de L05-C03; las limitaciones de fixtures vacíos y overflow de páginas privadas se mantienen separadas como límites de cobertura.

- `L05_C03_ACCEPTANCE`: PENDIENTE · no apta para cierre mientras el recorrido autenticado y logout sigan `NOT_VALIDATED_AUTH`.
- `H06_ACCEPTANCE`: PENDIENTE · falta acreditar el recorrido autenticado requerido; los restantes límites visuales se conservan separados.
- No se cerró ni cambió automáticamente ningún objeto del workbook.
