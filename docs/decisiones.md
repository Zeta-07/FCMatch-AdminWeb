# Decisiones técnicas — Fase 0

## Bloque B Fase 4 — mantenimiento y contrato, sin interfaz deportiva — 01/12/2026

La autorización vigente permite sincronizar el contrato de torneos, no crear pantallas, navegación ni permisos deportivos en AdminWeb. Se copia el modelo canónico del Backend F4 aprobado; no hay imports entre repositorios. La configuración pública compartida incorpora opcionalmente el origen Web para enlaces del cliente móvil; AdminWeb no lo consume como función deportiva. El sistema Arena Elite y sus tokens no cambian.

La auditoría inicial detecta un aviso crítico de `cross-spawn` en las dependencias anteriores. `npm update --ignore-scripts` aplica actualizaciones compatibles con los rangos existentes, sin paquetes funcionales nuevos ni cambio de stack: auditoría completa posterior cero, build/lint/formato correctos. TypeScript 7.0.2 permanece incompatible con los peers Angular/typescript-eslint; se conserva 6.0.3. Node de CI se alinea a 26.14.0 LTS y npm a 12.2.3. Los resultados históricos siguientes no sustituyen esta comprobación ni se borran. Verificación final del consumidor se registra al completar su check; sin push, PR ni fusiones.

Verificación efectiva del consumidor: `npm run check` correcto (build, lint, formato y **12/12** pruebas de infraestructura/accesibilidad), auditoría completa cero. No acredita autenticación/funciones administrativas nuevas, CI remota, ni interfaz deportiva. Las advertencias NG0913 de los PNG oficiales se conservan; no se modifican logos ni se debilitan controles.

## Contrato compartido de notificaciones — 29/11/2026

La autorización de Fase 2 afecta a Backend y Web/móvil; AdminWeb recibe exclusivamente una copia exacta de `FCMatch-Backend/src/shared/api/types.gen.ts` en `src/app/core/api/types.gen.ts`, para mantener los modelos idénticos en los tres clientes según AGENTS 3.3. El contrato aditivo incorpora los tipos de notificaciones y conserva la identidad numérica de Fase 1 ya existente. Referencias cruzadas: contrato OpenAPI y `docs/decisiones.md` de Backend, y modelos de `FCMatch-Frontend/web` y `FCMatch-Frontend/mobile`. No hay imports entre repositorios en ejecución.

Esta sincronización de tipos no implementa ni consume notificaciones en AdminWeb: no añade UI, rutas, servicios, permisos, autenticación ni funciones del propietario. Temas, marca, dependencias y lockfile permanecen intactos. Por alcance explícito, `npm outdated` se consulta y reporta sin actualizar AdminWeb. Se autorizan únicamente rama y commit locales; no push, PR, fusiones ni cambios de `main`/`develop`.

La validación se limita a igualdad binaria de los cuatro modelos, tipos de aplicación, lint, formato documental y build. El archivo generado conserva las exclusiones existentes de ESLint/Prettier para no alterar el canónico. No se repiten pruebas de navegador ni se declara evidencia visual nueva: no hay cambios de interfaz ni se toca el servidor de API existente.

Resultados locales: Node 26.13.0; `tsc -p tsconfig.app.json --noEmit`, `npm run lint`, Prettier sobre este documento, `npm run build` y `git diff --check` correctos; bundle inicial 437,45 kB. SHA-256 idéntico en Backend/AdminWeb/Web/móvil: `6007376B768F2699E8ECABECF9D6B2C482A58148D8AEB132D37FC709D38D0A75`. `npm outdated` devuelve código 1 por versiones posteriores de Angular/build/CLI, Ionic, Playwright, angular-eslint, ESLint, ionicons, Stylelint, TypeScript y typescript-eslint; no se modifican paquetes ni lockfile y no se afirma que AdminWeb esté actualizado.

## Aprobación personal y evolución documentada — 28/11/2026

El propietario aprueba Arena Elite tras revisión personal y mantiene intacta su estética, tipografía y campos. La copia versionada de `DESIGN.md` documenta la evolución futura de los clientes: Ajustes dentro de Perfil y Buscar dentro de Amigos cuando se autoricen sus fases. Es una decisión futura, no una reorganización actual ni una modificación de la navegación propia de AdminWeb. No se adelantan funciones de Fase 10. Las optimizaciones de compilación deben mantener comportamiento y diseño, sin elevar presupuestos ni instalar dependencias. Informe coordinado: `FCMatch-Frontend/docs/arena-elite-ajustes-finales-2026-11-28.md`.

Se sustituyen imports del barrel Ionic por exports públicos granulares de las mismas clases y providers. El build inicial final de AdminWeb baja a 437,45 kB, eliminando la advertencia original sin cambiar el presupuesto de 500 kB, CSS, componentes, navegación o funcionalidades. Regresión completa AdminWeb 24/24 y calidad estática/build correctos. El sistema común se distribuye desde los canónicos de Frontend y no se importa entre repositorios en ejecución.

## Arena Elite — estructura existente, 28/11/2026

El propietario aprueba las ocho referencias de Arena Elite y autoriza su implementación. `DESIGN.md` es copia versionada del documento canónico de Frontend, con componentes y estilos comunes distribuidos por `sync-design.mjs`. `themes.scss` permanece idéntico en los tres clientes; colores fijos solo allí. Se mantienen logos oficiales completos, cambio automático de logo/favicon, oscuro predeterminado y preferencia persistente; sol/luna con etiquetas accesibles en el selector.

AdminWeb adapta exclusivamente `/sistema`, manteniendo «Base técnica de AdminWeb», conectividad real, mensajes y reintento. No añade autenticación, roles, CRUD, métricas, navegación de jugador ni funciones pendientes de Fase 10. No incorpora datos ficticios de las maquetas. El documento de diseño no amplía permisos ni reemplaza DERCAS. Radios, superficies, degradados y sombras comparten los tokens documentados en `FCMatch-Frontend/docs/decisiones.md` del 28/11.

Pruebas del nuevo shell se suman a las existentes; validación de tipos E2E reutiliza una ruta explícita a Node types ya instalados, sin paquetes o lockfiles nuevos. No se relajan presupuestos ni workflows, no se modifica Backend Fase 2 y S7-D-001 conserva su cierre por retirada. Sin commits, push, PR, fusiones o declaración de cierre de fases. Resumen de validación en `FCMatch-Frontend/docs/arena-elite-implementacion-2026-11-28.md`.

## Cierre específico S7-D-001 — 26/11/2026

El propietario autoriza el cierre de S7-D-001 **por retirada del aviso, no por parche o actualización de dependencias**. Véase `FCMatch-Backend/docs/cierre-s7-d-001-2026-11-26.md`. Se conservan auditorías fallidas y excepción anteriores como historia, sin renovación; las menciones previas a abierto/alta ya no son el estado vigente. No se declara cerrada Fase 1 ni completada Fase 2.

Las correcciones de contraseña autorizadas afectan solo a Web/móvil: no se crean campos, autenticación o funciones en AdminWeb. Stitch queda bloqueado antes de crear/subir/generar por no garantizar privacidad efectiva y coste adicional cero; informe en Frontend del 26/11. Temas, logos, nueve skills, fuentes de AdminWeb y Backend Fase 2 permanecen sin cambios. Sin dependencias/locks/workflows nuevos ni commits, push, PR o fusiones.

## Preparación visual y skills compartidas — 25/11/2026

El propietario aprueba las tres skills documentales `frontend-design`, `heuristic-evaluation` y `design-md` en el catálogo canónico de Backend, preservando originales, licencias, hashes y las seis existentes. Su disponibilidad se comprueba localmente desde AdminWeb mediante configuración privada del workspace; este repositorio conserva el SHA remoto publicado y no copia fuentes ni recibe dependencias de aplicación. Referencia: `FCMatch-Backend/docs/skills-design-installation-2026-11-25.md`.

La renovación de `FCMatch-Frontend/docs/plan-renovacion-visual-2026-11-25.md` contempla la identidad común y las particularidades de AdminWeb, **sin añadir funciones del propietario todavía no definidas**. Solo se evalúa la base actual `/sistema`; no se inventan autenticación administrativa existente, campos de contraseña, notificaciones, CRUD o métricas. Ninguna dirección visual se adopta ni implementa; temas y logos permanecen intactos.

La revisión específica de S7-D-001 confirma retirada upstream y cinco auditorías completas sin avisos (26/11 UTC, 25/11 local), con locks conservados. El hallazgo sigue **abierto/alta** pendiente del propietario, sin renovación de la excepción del 24/11; los resultados fallidos siguientes son históricos y se conservan. No hay cierre de fases, generación/subida Stitch, commits, push, PR ni fusiones. Referencias cruzadas: decisiones de Backend y Frontend de esta fecha.

**Aceptación del propietario — 21/11/2026:** las verificaciones locales de los Bloques A–E quedan aceptadas en sus respectivos alcances, incluida la corrección mínima LF/OpenAPI. S7-D-001 continúa abierto, con severidad alta; las auditorías completas permanecen fallidas. La revisión de la excepción está prevista para el 24/11/2026, sin renovación automática. No existe conformidad técnica completa ni se autoriza publicación, integración o cierre definitivo de la Fase 1. Los estados y resultados anteriores se conservan como historial. La autorización posterior se limita a las notas documentales y los ocho commits locales en `feature/etapa-7-validacion`, sin push, PR, fusiones ni modificaciones de `main` o `develop`.

## Corrección mínima S7-E-001 — política LF y reparación acotada (21/11/2026)

El propietario autoriza crear `.gitattributes` para imponer LF solo en los formatos de texto comprobados por Prettier, incluida `.prettierrc`, y convertir exclusivamente los seis archivos AdminWeb inventariados de CRLF a LF. Se comprueba antes de escribir que los bytes normalizados coinciden exactamente con HEAD/índice; no se reformatea contenido. Los seis archivos mantienen su contenido canónico sin añadir diffs de lógica, tema o configuración. Lockfile, modelo generado, guías excluidas y binarios quedan fuera de la corrección; no se modifica Git global ni Prettier.

Backend aplica su política equivalente y actualiza solo la descripción de OpenAPI; referencias: FCMatch-Backend `docs/decisiones.md` y `docs/fase-1-etapa-7-bloque-e.md`, apartado11. Las evidencias anteriores se conservan y los hashes del árbol reparado se registran por separado. S7-D-001 sigue abierto/alta y su revisión24/11/2026 no se renueva automáticamente. Sin dependencias/lockfiles, funciones nuevas, commits, push, PR, fusiones, main, Fase2 o declaración de Fase1 completada. Esperar revisión del propietario.

## Excepción temporal S7-D-001 — validación funcional local (17/11/2026)

El propietario autoriza completar solo Bloque D; AdminWeb mantiene exclusivamente `/sistema`, conexión, temas/marca, modelos y compilación, sin autenticación administrativa ni Fase10. S7-D-001 (GHSA-fc5q-39xc-vjpf/CVE-2026-112366, `picomatch@4.0.7`) permanece **abierto, severidad alta**. Auditorías completas fallidas conservadas sin cambiar umbrales/CI. No se modifican producción/dependencias/lockfiles ni se autorizan downgrades, overrides, forks, parches Git o actualizaciones generales.

Aprobación:17/11/2026; revisión inicial:24/11/2026, sin renovación tácita para nuevo trabajo. Suspender si cambia exposición/grafo, aparecen entradas no confiables o ejecución productiva afectada, fallan controles o surge otro bloqueante. Responsable: Zeta-07. No permite despliegue, publicación, integración, main, Bloque E/Fase2 ni aprobación completa de Fase1. Registro de controles efectivamente verificados y limitaciones: FCMatch-Backend `docs/fase-1-etapa-7-bloque-d.md`; decisión cruzada en Backend/Frontend `docs/decisiones.md`. No equivale a corregir el hallazgo.

## DT-013 — Contrato aditivo de búsqueda unificada

Se sincronizan exclusivamente modelos generados de OpenAPI para el filtro opcional query de GET /users. No se incorporan pantallas de búsqueda/perfil, funciones administrativas ni cambios visuales. Filtros anteriores y representaciones conservados; decisiones Backend DT-016 y Frontend DT-014. Verificar check de mantenimiento; PR #5 sigue abierto sin merge y sin avanzar fases.

## DT-012 — Mantenimiento compartido de correcciones Etapa 6

Se sincronizan exclusivamente modelos OpenAPI, tokens de themes.scss y componente compartido de tema con luna/sol accesible, junto con sus pruebas de infraestructura. Tokens nuevos documentados en Frontend DT-013; contrato numérico opt-in y UUID anteriores preservados según Backend DT-015. No se incorporan perfiles, búsquedas, pantallas de identidad del cliente ni funciones de administración. Logos y tema pre-render conservados; Angular 22.2.4/TS 6.0.3 mantienen excepciones aprobadas. Cambios autorizados para publicación en feature/fase-1-identidad tras todas las verificaciones, PR #5 abierto y sin merge. Etapa 6 sigue pendiente de revisión visual; no Etapa 7 ni Fase 10.

## DT-011 — Modelos de Etapa 5 sin adelantar administración

Etapas 3–4 aprobadas y Etapa 5 autorizada exclusivamente en Backend. Se regeneran los modelos compartidos cuya descripción de Avatar aclara S3 local real de desarrollo (HTTP solo 127.0.0.1) y R2 HTTPS para producción, integración real pendiente por decisión del propietario. AdminWeb no recibe pantallas, perfiles editables, credenciales de almacenamiento, funciones o permisos administrativos; continúa sin adelantar Fase 10. Tema/logos y excepciones Angular 22.2.4/TypeScript 6.0.3 intactos. Publicación autorizada tras verificaciones y actualización de PR #5, sin merge ni Etapa 6. Referencias: Backend DT-014/informe Etapa 5 y Frontend DT-012. Apartados anteriores históricos.

## DT-010 — Publicación aprobada sin adelantar AdminWeb

El propietario aprueba Etapas 1 y 2 y autoriza commits/push de los modelos, documentación y mantenimiento en `feature/fase-1-identidad`, sin fusiones ni force push. Autoriza publicaciones posteriores de etapas aprobadas con checks satisfactorios, incluida expresamente Etapa 3 al finalizar. Esto no autoriza pantallas, autenticación o permisos del propietario fuera de Fase 10. Etapa 4 requiere aprobación; no secretos. Referencias: DT-011 de Backend y Frontend.

## DT-009 — Excepción Angular aprobada, sin funciones nuevas

El propietario aprueba el 11/11/2026 los resultados de Etapa 1 y mantener temporalmente Angular 22.2.4. Se resuelve el pendiente histórico de DT-008; no se fuerza 22.2.5 ni se alteran dependencias incompatibles. Etapa 2 solo implementa persistencia en Backend. AdminWeb no recibe pantallas, autenticación, permisos ni modelos nuevos en esta etapa. Referencias: DT-010 de Backend y DT-010 de Frontend. Siguen prohibidos commits, push y fusiones sin autorización.

## DT-008 — Mantenimiento y modelos compartidos de Fase 1

AdminWeb no adelanta autenticación ni funcionalidades de Fase 10. En Etapa 1 recibe exclusivamente los tipos del contrato objetivo compartido y mantenimiento compatible: Ionic 9.0.11, Playwright 1.65.0, Prettier 3.10.0, typescript-eslint 8.72.2 y npm 12.2.2. TS 6.0.3 sigue justificado por peers `<6.1`. Angular se conserva en 22.2.4 ante ERESOLVE al intentar 22.2.5; la excepción temporal está pendiente de aprobación. La actualización global también encontró una transitoria Babel no publicada. Sin downgrade, force, legacy-peer-deps u override nuevo. Se conservan rutas, diseño, temas y logos. No se duplica contrato ni se importan fuentes de otro repositorio. Políticas y límites en `FCMatch-Backend/docs/fase-1-identidad.md` (DT-008/009), referencia DT-009 de Frontend. El contrato no implementa endpoints. Solo cambios locales autorizados; no commits, push o fusiones.

## DT-007 — Skills OpenCode sin duplicación

AdminWeb consume mediante OpenCode V2 el catálogo HTTP de seis skills existentes revisadas y su política alojados en `FCMatch-Backend`, fijados a un SHA completo en `opencode.json`. No se duplican originales, lockfiles ni guías completas y no se usan rutas personales ni imports de código de aplicación entre repositorios. Un clon independiente solo necesita acceso HTTPS a GitHub para la descarga inicial del catálogo público; no se incluye una credencial. No cambia funciones, dependencias, permisos ni servidores MCP. Referencias: DT-007 de Backend y `docs/skills-opencode.md`; DT-008 de Frontend. Publicación aprobada; Fase 1 no iniciada.

## DT-006 — Logo oficial por tema

Por petición del propietario, se usa `Logo.png` en claro y `Logo-modo-oscuro.png` en oscuro, incluyendo el favicon. Ambos PNG originales de 2752 × 1536 se conservan sin transformación; CSS selecciona el logo usando el tema aplicado antes del render y reacciona inmediatamente al alternarlo. Los recursos y componentes se distribuyen y verifican desde el frontend sin imports entre repositorios. No se añaden funcionalidades ni se avanza a Fase 1. Referencia cruzada: DT-007 de `FCMatch-Frontend/docs/decisiones.md`.

## DT-001 — Angular + Ionic autorizado

El propietario decidió usar Angular + Ionic en Web Cliente, móvil y AdminWeb. Capacitor queda reservado al cliente móvil. Solo se modificaron referencias técnicas del DERCAS, AGENTS y plan; las funciones y permisos se mantienen. Referencias cruzadas: `FCMatch-Frontend/docs/decisiones.md` y `FCMatch-Backend/docs/decisiones.md`.

## DT-002 — Diseño compartido, aplicación independiente

Componentes comunes, `themes.scss` y `responsive.scss` se distribuyen por copia desde el frontend. No hay imports por rutas relativas entre repositorios. AdminWeb conserva su configuración, rutas y navegación. No se reutilizan pantallas de negocio del cliente.

Tema oscuro predeterminado y claro persistente, logo original con transparencia conservada según DT-005. Tokens derivados y criterios de contraste idénticos a DT-004 del frontend, incluido el fondo de acción claro más oscuro para texto blanco legible. Colores fijos únicamente en `src/styles/themes.scss`.

## DT-003 — Compatibilidad y herramientas

Angular 22.2 + Ionic 9.0.10 estables, standalone desde `@ionic/angular`, zoneless y signals. TypeScript 6.0.3 es la última estable compatible: Angular compiler-cli exige `<6.1` y no acepta TypeScript 7.0.2. Stylelint 18 con reglas explícitas evita el preset SCSS incompatible. Override minimatch 11.0.4 corrige las dependencias transitivas de herramientas. Auditoría sin vulnerabilidades después de esta resolución.

## DT-004 — Alcance de la fase

Ruta técnica `/sistema` para comprobar API y PostgreSQL; no es una operación administrativa ni expone información privada. Autenticación, autorización de propietario y funcionalidades del panel se incorporarán en las fases correspondientes. Playwright verifica la API real localmente; en CI usa un contrato simulado explícito para conservar independencia del repositorio. El workflow está preparado, sin publicación remota autorizada.

## DT-005 — Logo sin fondo artificial

Por petición del propietario, se retiran el fondo CSS de `.brand-mark` y el token `--brand-background` en ambos temas, de forma idéntica a Web Cliente y móvil. El PNG original ya tiene transparencia real y sus copias son binariamente idénticas; no se modifica ni se genera una imagen derivada. El fondo claro procedía del estilo compartido y no de los contenedores Ionic. Se conservan diseño, colores, proporciones y tamaño de presentación. Referencia cruzada: DT-006 de `FCMatch-Frontend/docs/decisiones.md`.

## Cierre autorizado de Fase 2 — 30/11/2026

El propietario aprueba funcional y visualmente Fase 2 y autoriza publicar/fusionar a develop y main con todos los controles CI satisfactorios. AdminWeb participa exclusivamente como consumidor del contrato aditivo de notificaciones (`src/app/core/api/types.gen.ts`), sin bandeja, funciones administrativas ni cambios visuales. Backend se publica primero; resultados y SHA finales constan en los PR y Engram. Se preservan identidad Arena Elite y datos de desarrollo; ningún perfil privado, credencial, respaldo o dato personal se publica. La autorización no acredita por sí sola una fusión ni inicia Fase 3.

## DT-006 - Unificación visual B4 (07/12/2026)

Se sincroniza AdminWeb con el sistema visual compartido aprobado en móvil/Web: `themes.scss` con paleta oscura suavizada (`#18212D`, `#253141`, `#2C3A4D`, `#00FF87`, `#F1F5F9`, `#8299B1`), `arena.scss`, `responsive.scss`, los cuatro componentes de `design-system/components`, logos oficiales, `DESIGN.md` y las tipografías locales Manrope Variable y Barlow Condensed mediante `@fontsource`. No se añaden pantallas, rutas, servicios, permisos ni funciones administrativas; la vista existente de infraestructura conserva su alcance. `sync-design.mjs --check` verifica tema, componentes, logos, documentación y dependencias/hojas tipográficas. El arranque local apunta al Backend demo y muestra API/PostgreSQL conectados. Sin publicación ni fusión.

## DT-WS-002 — Despliegue anticipado, entornos y sincronización escalable (07/12/2026)

Decisión del propietario, exclusivamente de planificación. No autoriza contratar servicios, configurar infraestructura, desplegar, publicar ni añadir funciones administrativas. Referencia cruzada: DT-WS-002 del espacio de trabajo y la misma decisión en Backend y Frontend.

Al cerrar y publicar las fases 5, 6 y 7 se planifica un despliegue anticipado en staging remoto con CI/CD que incluye Backend, PostgreSQL, almacenamiento, correo, Web Cliente, AdminWeb y APK de pruebas. Antes de seleccionar proveedores se evaluarán alternativas, costos y planes gratuitos (límites, región y latencia, respaldo, seguridad y salida). El desarrollo local se mantiene; staging se asocia a `develop` y producción a `main`. AdminWeb conserva su CI/CD y su alcance actual: solo recibe el sistema visual y la infraestructura compartida, sin operaciones administrativas nuevas.

Antes de producción (Fase 11) se sustituirá el polling como mecanismo principal por SSE, con polling de respaldo y pruebas de carga, reconexión, seguridad, consumo de recursos y escalabilidad horizontal. Google Play y App Store quedan para una etapa posterior a producción. El despliegue anticipado no forma parte de la entrega de este miércoles y no se implementa en esta tarea.

## Contrato de expulsión con consulta privada (07/12/2026)

Se regeneran y copian los tipos OpenAPI del Backend con los nuevos endpoints `GET /tournaments/{id}/removal` y `GET /tournaments/{id}/members/{memberId}/removal`, el esquema `TournamentRemovalDetail` y los tipos de notificación de participación diferenciados. AdminWeb no incorpora pantallas, permisos, operaciones administrativas ni funciones nuevas; sigue siendo un consumidor del contrato compartido. La explicación de la baja no se expone en listados ni en respuestas públicas. Sin publicación ni fusión.

## B5 — validación integral y contrato compartido (08/12/2026)

Regresión de cierre sin cambios funcionales en AdminWeb: `npm run check` con API simulada 12/12, lint, formato, build y auditoría sin vulnerabilidades. Los tipos OpenAPI coinciden con Backend, Web y móvil; el tema compartido coincide (SHA-256 `453e2431…`). Se ajustó únicamente el formato de `docs/decisiones.md`. La suite heredada de torneos y las pruebas reales de la UI F4 se retiraron del Frontend; AdminWeb no se ve afectado. Informe en `FCMatch-Frontend/docs/b5-validacion-integral-2026-12-08.md`. Sin publicación ni fusión.

## Complemento R1 — contrato y decisión de avisos de bajas (12/12/2026)

- Se registra la decisión autorizada: las nuevas retiradas voluntarias no generan autoaviso para el actor; se conservan auditoría, destinatarios restantes y avisos históricos. Precisión R1 añadida a DERCAS, equivalente a Backend y Frontend.
- Solo se actualizan los tipos generados del contrato Backend con la consulta contextual de aviso de baja; ninguna pantalla, permiso ni función administrativa se añade a AdminWeb. No se altera su sistema visual ni navegación.
- Referencias: Backend/Frontend `docs/decisiones.md`, apartado complemento R1. Commit local, sin push ni merge; R2 no iniciada.

## B6 - publicación y cierre técnico de las fases 5-7 (11/12/2026)

Se fusionó el PR #12 en `develop` (`62dfe36`) con la sincronización del contrato y del sistema visual de las fases 5-7, sin funciones administrativas nuevas. CI de PR y develop verdes (`npm run check` 12/12 y `npm audit`). `css-what` 8.1.0 corrige la vulnerabilidad moderada detectada antes de publicar. La aceptación real de torneos v2 se ejecutó en el repositorio Frontend contra la referencia publicada del Backend `a8dece128f579f53fcb83e4bcf56ad391ccdc032`. La promoción a `main` usa el mismo árbol validado. Sin staging ni fases posteriores. Referencia: `FCMatch-Frontend/docs/b6-publicacion-fases-5-7-2026-12-11.md`.

## R4 - cierre documental, DESIGN.md compartido y calidad (14/12/2026)

- `DESIGN.md` de AdminWeb queda sincronizado byte a byte con el canónico de `FCMatch-Frontend/DESIGN.md`, según el mecanismo `sync-design` existente: incorpora las secciones de R2 Web/móvil, R3 y la conciliación R4 (R1, R1.1, R3.1, navegación actual de clientes y límites). AdminWeb solo recibe el documento del sistema visual compartido; no se añaden pantallas, rutas, permisos, dependencias ni funciones administrativas.
- La conciliación documental R4 alinea además `AGENTS.md` (workspace y tres repositorios), el plan del workspace y las decisiones de los tres repositorios con A1–A4, publicación explícita, fecha de inicio retirada solo del formulario, transición automática de grupos, Arena Elite con paleta oscura suavizada/tipografías Manrope Variable y Barlow Condensed/logos oficiales por tema PNG intactos, y los refinamientos R1/R1.1/R2/R3/R3.1 (`d9f2ea5`). La navegación móvil verificada tiene cuatro pestañas (Torneos, Avisos, Perfil, Ajustes) y `/buscar` existe sin enlace visible desde Perfil; no se documenta ese acceso como implementado.
- **R4 completado:** el Frontend reduce el bundle inicial (~730 → 630 kB) con `@defer ConfirmDialog` y `ToastController` dinámico sin bajar presupuestos (persisten avisos inicial y CSS heredado); normaliza y verifica Prettier LF; corrige la prueba móvil a cuatro pestañas reales con cobertura de `/buscar`; y supera regresiones focalizadas R1–R4 y smoke público. AdminWeb recibe el `DESIGN.md` y los archivos del sistema visual compartido ya aprobado (sin funciones administrativas nuevas); build, lint, formato, auditoría y 12/12 pruebas con API simulada correctos. Demo operativa con datos preservados. Sin push ni merge.
- **Límites y referencias:** las funciones concretas de AdminWeb siguen pendientes de definición en el DERCAS; actualizaciones de dependencias por separado; validación nativa Android/iOS, Capacitor nativo, staging, SSE y tiendas fuera de R4. Referencias oficiales Angular, Ionic, Playwright y Prettier; política en `FCMatch-Backend/docs/skills-policy.md`.

## Fase 3 — Etapa 0: conciliación documental compartida, sin UI social ni Fase 10 (20/12/2026)

- **Alcance de Etapa 0:** sincronización documental de `docs/DERCAS.md`, `AGENTS.md`, `DESIGN.md` (copia exacta del canónico de `FCMatch-Frontend/DESIGN.md`) y este archivo sobre la rama `chore/fase-3-contrato-docs` (creada desde `develop` sincronizado `dd00444`). Sin pantallas, rutas, permisos ni lógica administrativa nueva; sin publicación ni inicio de Etapa 1.
- **Decisiones cerradas registradas (20/12/2026):** enmienda de Fase 3 (RF-08, RF-09, bloqueo bilateral y recepción segura de denuncias en Backend con cinco categorías definitivas del prototipo aprobado (`Acoso, discriminación o amenazas`; `Contenido sexual o riesgo para menores`; `Suplantación o vulneración de privacidad`; `Contenido violento u ofensivo`; `Spam u otros motivos`), límites configurables `10/h` y `30/d` sin consumo de cuota en duplicados, y metadatos + `content_version` + snapshots textuales sin copias adicionales en R2 ni TTL todavía). Se documentan la limitación de no recuperación de imágenes eliminadas por el ciclo ordinario y los requisitos previos a usuarios reales/moderación real (política de retención, vía alternativa para casos graves, moderación operativa, términos y privacidad).
- **Límite de AdminWeb preservado:** la gestión administrativa de denuncias queda reservada a **Fase 10** y el resto de operaciones de AdminWeb continúan pendientes de definición. AdminWeb solo sincronizará `types.gen.ts` cuando avance el contrato OpenAPI en etapas posteriores.
- **Referencias cruzadas:** `docs/decisiones.md` del espacio de trabajo, `FCMatch-Backend/docs/decisiones.md`, `FCMatch-Frontend/docs/decisiones.md` y Engram `#203`–`#205`.

## Fase 3 — Etapa 1: sincronización de contrato `types.gen.ts` (20/12/2026)

- **Sincronización de contrato:** `src/app/core/api/types.gen.ts` se actualiza byte a byte desde `FCMatch-Backend/src/shared/api/types.gen.ts` (SHA-256 `6ad776af4332b35b052a5f2eb48c1f556dc0ab499286f0b16d146ef7b45b3f72`), manteniendo paridad exacta con el contrato OpenAPI y con `FCMatch-Frontend/{web,mobile}`.
- **Alcance preservado:** sin pantallas, rutas, servicios ni permisos nuevos en AdminWeb; la gestión administrativa de denuncias continúa reservada a Fase 10.
- **Verificación:** `npm run lint`, `npm run format:check` y `npm run build` en verde. Sin push ni merge. Referencia cruzada: `FCMatch-Backend/docs/decisiones.md` y `FCMatch-Frontend/docs/decisiones.md`.

## Fase 3 — Etapa 7: confirmación de paridad y calidad en cierre técnico (20/12/2026)

- **Paridad verificada:** `src/app/core/api/types.gen.ts` (SHA-256 `6ad776af4332b35b052a5f2eb48c1f556dc0ab499286f0b16d146ef7b45b3f72`), `src/styles/themes.scss` (SHA-256 `453e24310950afa16015bfff92cc11c002cde5cec2bd789937abc7013c3e89dd`), `DESIGN.md` (`48cdcc1e…`), `AGENTS.md` (`e266aad2…`) y `sync-design.mjs --check --target ../FCMatch-AdminWeb` confirmados idénticos al cierre de Fase 3.
- **Verificación y alcance:** `npm run lint`, `npm run format:check` y `npm run build` en verde (`451.22 kB`), sin añadir pantallas, rutas ni permisos administrativos (gestión de denuncias reservada a Fase 10). Commit exclusivamente local, sin push ni merge; aprobación visual y funcional del cierre de Fase 3 pendiente de revisión manual del propietario. Referencias cruzadas: `docs/decisiones.md` del espacio de trabajo, `FCMatch-Backend/docs/decisiones.md` y `FCMatch-Frontend/docs/decisiones.md`.

### Sincronización del sistema visual tras revisión visual de Fase 3 (21/12/2026)

- **Sincronización compartida (`sync-design.mjs --target ../FCMatch-AdminWeb`):** recibe únicamente el ajuste de foco visible por teclado `ion-segment-button::part(native):focus-visible` en `src/styles/arena.scss` (`H-10`) y la actualización de `DESIGN.md` con los ajustes visuales de Fase 3 (`H-01` a `H-10`), conservando `themes.scss` (SHA-256 `453e2431…`) y `types.gen.ts` idénticos.
- **Alcance y verificación:** sin nuevas pantallas, rutas ni permisos administrativos (Fase 10 reservada). `npm run format:check`, `npm run lint` (sin colores fijos) y `npm run build` (`451.38 kB`) en verde. Commit exclusivamente local, sin push ni merge. Referencias cruzadas: `docs/decisiones.md` del espacio de trabajo y `FCMatch-Frontend/docs/decisiones.md`.

## Parche de seguridad `domutils` publicado y Fase 10 adelantada — Etapa 1 local (24/12/2026)

- **Publicación previa autorizada (`fix/domutils-audit`):** simulado con `--dry-run` y aplicado con `npm audit fix --ignore-scripts` (`domutils 4.0.2 → 4.1.2`, `dom-serializer 3.1.1 → 3.2.0`, `entities@9.0.0`; `package.json` sin cambios, `0` vulnerabilidades). Publicado mediante `PR #19` → `develop` (`12d8e7d`, CI verde) y `PR #20` → `main` (`2d0c183`, CI verde), con sincronización local `--ff-only`.
- **Etapa 1 de AdminWeb (`feature/adminweb-etapa-1-auth` desde `develop` `12d8e7d`):** implementa exclusivamente acceso del propietario en 2 pasos (`/iniciar-sesion` → `/verificacion-mfa` TOTP / código de recuperación), estado explícito de indisponibilidad (`/servicio-no-disponible`), shell autenticado Arena Elite (`Inicio` · `Seguridad` · `Sistema`) y la sección **Seguridad** (`/seguridad`) con cambio de contraseña, rotación voluntaria de TOTP, regeneración de 10 códigos de recuperación, cierre de sesión única y modal diferido `@defer <fc-reauth-modal />` de reautenticación reciente.
- **Aislamiento de sesión y disponibilidad (`src/app/core/session/admin-session.ts`, `admin-auth-api.ts`, `admin-guards.ts`):** máquina de estados (`unknown | unauthenticated | mfa_required | authenticated | unavailable`), `navigator.locks('fcmatch-admin-session')` y `BroadcastChannel('fcmatch-admin-session')` compatibles con múltiples pestañas sobre la única familia activa. Distingue rollback confirmado (`503` con `rollbackConfirmed: true`, permite comprobar disponibilidad y recuperar sesión), fallo de transporte ambiguo (`0`/`502`/`504`/timeout, nunca reintenta `/refresh` automáticamente) y sesión revocada/caducada (`401`, redirige a `/iniciar-sesion`). Cero tokens en `localStorage`/`sessionStorage`; `themes.scss` intacto (SHA-256 `453e2431…`) y cero colores fijos fuera de `themes.scss`.
- **Contrato y paridad:** `src/app/core/api/types.gen.ts` sincronizado con Backend y Frontend (SHA-256 `6fcdf6dc525e2bf63eb3df17b1854c55aa79a06a052eb635ff198e84962b410f`); `e2e/infrastructure.spec.ts` sincronizado desde `FCMatch-Frontend/client-tooling/infrastructure.spec.ts` (`sync-design.mjs --check --target ../FCMatch-AdminWeb` PASS).
- **Verificación:** `npm run lint`, `npm run format:check`, `npm run build` (`540.45 kB`, aviso no bloqueante de presupuesto inicial sin relajar umbrales), `npm audit --audit-level=low` (`0` vulnerabilidades), **15/15** pruebas Playwright (`admin-etapa1-auth`, `arena-admin`, `infrastructure`), inspección visual de capturas en tema oscuro/claro y 390 px, y E2E real completo contra Backend compilado + PostgreSQL 18.6 efímero aislado.
- **Referencias cruzadas:** `FCMatch-Backend/docs/decisiones.md`, `FCMatch-Frontend/docs/decisiones.md` y Engram `#233`. Entrega exclusivamente local en rama de trabajo; sin push, PR, merge ni avance a Etapa 2.

### Revisión visual y de accesibilidad exhaustiva — Etapa 1 (`VA-01` a `VA-10`, 25/12/2026)

- **Alcance y criterios:** auditoría con Playwright sobre 32 estados reales compilados (acceso `/iniciar-sesion` con error, `/verificacion-mfa` TOTP y código de recuperación, `/inicio` + menú móvil abierto, `/seguridad` en estados inicial/rotación TOTP/10 códigos, modal `fc-reauth-modal`, `/sistema` y `/servicio-no-disponible` `503`/`504`) en temas oscuro y claro y viewports `1440`, `768`, `390`, `320` y `390×480`, contrastados contra las propuestas aprobadas en Stitch (`#228`), `DESIGN.md`, Web Cliente y móvil.
- **Correcciones aplicadas en `FCMatch-AdminWeb` (sin tocar `themes.scss` ni añadir colores fijos):**
  - `VA-01` (contraste WCAG AA): `.admin-status-badge` usa texto `--text-primary` con borde/fondo/icono semánticos, elevando el contraste en tema claro de `2.89:1`/`3.42:1` a `14.81:1`/`16.12:1`.
  - `VA-02` (colisión en cabecera `320 px`): compensación `margin-inline` del PNG oficial en `.admin-arena-identity .arena-brand fc-brand-logo` (idéntica a Web Cliente/móvil) y espaciado compacto `≤ 36rem`/`≤ 22rem`, eliminando el solapamiento entre `FCMatch` y el selector de tema.
  - `VA-03` (objetivos táctiles `≥ 44 px`): `.modal-close-btn` (`44×44 px`, antes `40×44 px`) y enlace `.arena-brand` (`min-height: 2.75rem`, antes `27 px` en móvil).
  - `VA-04` (semántica destructiva): `ion-button.danger-action[fill='outline']` restaura `--action-danger` (`6.53:1` oscuro / `6.47:1` claro) en «Revocar sesión y cerrar en todas las pestañas».
  - `VA-05` (alternar modo MFA): `ion-button.admin-mfa-toggle-btn[fill='clear']` evita rectángulo gris residual tras enfocar y usa `--arena-action`.
  - `VA-06` (coherencia Arena Elite / Stitch / Web Cliente): tipografía `Barlow Condensed` itálica en `.arena-display`, cabecera `77 px` sin sombra `::after`, grid `2fr / 1.1fr` con `container-type: inline-size` y `:host` flex en páginas públicas.
  - `VA-07`/`VA-08`/`VA-09`/`VA-10`: aire etiqueta/valor en `ion-input` y listas `dt/dd`, `copyTotpText()`/`copyAllCodes()` con feedback contextual en la tarjeta correspondiente, compactación `@media (max-height: 540px)` en `fc-reauth-modal`, chips `<code>` con tokens y `:focus-visible` consistente.
- **Verificación:** `lint` (ESLint + Stylelint + `check-colors`), `format:check`, `build`, `sync-design.mjs --check --target ../FCMatch-AdminWeb`, **32/32** estados sin incidencias en la auditoría visual Playwright y **15/15** suite E2E de AdminWeb en verde. Commit exclusivamente local en `feature/adminweb-etapa-1-auth`; sin push ni avance a Etapa 2.

### Ajustes finales de revisión visual y QR TOTP local — Etapa 1 (25/12/2026)

- **Hero administrativo propio (`src/app/shared/admin/admin-hero.ts`):** conserva `src/app/shared/design/arena-hero.ts` intacto para mantener la paridad de `sync-design.mjs --check` con Web Cliente y móvil, y reemplaza los textos de jugador en AdminWeb por «Supervisa la plataforma de torneos de FC Mobile» y «Panel del propietario». En pantallas estrechas (`≤ 48rem`), compacta el titular (ocultando saltos forzados y marca/cancha decorativa) para acercar el formulario al primer pantallazo.
- **Reducción de textos, desplegables `<details>` y errores simplificados:** se acortan los párrafos informativos en Acceso, MFA, Inicio, Seguridad e Indisponibilidad conservando las advertencias esenciales y moviendo detalles técnicos (`admin:recover`, alcance de Etapa 2, configuración manual Base32/URI y explicación de rollback confirmado vs corte ambiguo) a secciones desplegables accesibles `<details class="admin-details">`. Los mensajes de error en `admin-auth-api.ts`, `admin-session.ts` y páginas de auth/Seguridad se simplifican manteniendo exactamente el mismo tratamiento por código HTTP y código de error.
- **Código QR TOTP 100 % local (`src/app/shared/admin/totp-qr.ts`, dependencia `lean-qr@2.7.4` en commit separado):** `lean-qr@2.7.4` (MIT, cero dependencias transitivas, `0` vulnerabilidades en `npm audit`) genera la matriz ISO 18004 en memoria (`lean-qr/nano` + `lean-qr/extras/svg`) y la renderiza como `<svg>` inline con zona silenciosa de 4 módulos usando exclusivamente tokens de `themes.scss` (`var(--color-on-danger)` y `var(--arena-hero-base)`), sin llamadas de red externas ni exposición de secretos, preservando la configuración manual Base32/URI en desplegable y sin incrementar el chunk inicial `main.js`.
- **Ajuste pendiente registrado para Etapa 2:** la **barra lateral definitiva de las propuestas aprobadas en Stitch** (destinos operativos `Inicio`, `Denuncias`, `Usuarios`, `Torneos`, `Auditoría`, `Seguridad`, `Sistema` secundario y campana administrativa con contador de no leídas) queda registrada como ajuste pendiente de implementación en la **Etapa 2**, evitando introducir enlaces inactivos o placeholders en Etapa 1.

### Corrección de hallazgos de auditoría de seguridad Etapa 1 (`SEC-01`, `SEC-02`, `SEC-08`, `SEC-09`, `SEC-11`, 25/12/2026)

- **Cierre seguro, ausencia de locks reentrantes y coordinación entre pestañas (`src/app/core/session/admin-session.ts`, `admin-auth-api.ts`, `admin-security-page.ts`, `admin-shell.ts`):**
  - `SEC-01`: `logout(true)` refresca el access token **fuera** de `navigator.locks` antes de invocar `POST /admin/auth/logout-all`, y ni `logout(false)` ni `logout(true)` confirman cierre local ni difunden `'closed'` si el servidor falla (`503`/red/`403`) o devuelve un `401` genérico no terminal (`ADMIN_UNAUTHENTICATED`). `AdminShell` y `AdminSecurityPage` muestran error accionable cuando no puede confirmarse la revocación.
  - `SEC-02`: `reauthenticate()` obtiene/refresca el access token **antes** de adquirir `navigator.locks('fcmatch-admin-session')`, eliminando el deadlock no reentrante cuando el access token (10 min) venció; `requestReauthentication()` reutiliza la promesa activa ante invocaciones concurrentes.
  - **Tratamiento estricto de `401` (`SEC-09`):** solo `401` con `ADMIN_SESSION_REVOKED` o `ADMIN_SESSION_EXPIRED` se interpreta como terminación confirmada de sesión (`isConfirmedSessionTermination401`); un `401` genérico limpia solo el access token en memoria sin cerrar otras pestañas, y el error de contraseña actual (`422 INVALID_CURRENT_PASSWORD`) preserva intacta la sesión.
  - `SEC-08`: «Cancelar rotación» en `/seguridad` invoca `POST /api/v1/admin/auth/totp/setup/cancel` para revocar el factor pendiente en PostgreSQL.
  - `SEC-11`: `AdminSession.token()` falla cerrado (`LOCK_UNAVAILABLE`) sin enviar `/refresh` si `navigator.locks` no está disponible.
- **Verificación y decodificación real del QR TOTP:** `types.gen.ts` sincronizado (SHA-256 `cc52126f338132fae2ac254c29f6e5811da8b47058fce5f058406df9aa823bab`), `npm run lint`, `npm run format:check`, `npm run build` y **18/18** pruebas Playwright en verde (`FCMATCH_E2E_STUB_API=1`), incluyendo decodificación ISO 18004 del SVG `<fc-totp-qr>` rasterizado en tema oscuro y claro (quiet zone ≥ 4 módulos, contraste alto, cero peticiones externas y URI `otpauth://` exacta) y regresiones `SEC-01`, `SEC-02`, `SEC-08`, `SEC-09` y `SEC-11` con dos pestañas reales. Referencias cruzadas: `FCMatch-Backend/docs/decisiones.md`, `FCMatch-Frontend/docs/decisiones.md` y Engram `#237`. Commit exclusivamente local; sin push, PR ni avance a Etapa 2.

## Fase 10 adelantada — Etapa 2 local: moderación de denuncias, consultas de solo lectura, auditoría y campana (26/12/2026)

- **Alcance y rama (`feature/adminweb-etapa-2-moderacion-consultas` desde `develop` `827f68d`):** implementa exclusivamente la Etapa 2 aprobada (D1–D6 y precisiones del propietario), sin adelantar medidas sancionadoras o de ocultación de Etapa 3 ni retención/exportación de Etapa 4. Los textos visibles de interfaz permanecen limpios de referencias al desarrollo.
- **Shell Stitch definitivo y campana pasiva (`src/app/shared/admin/admin-shell.ts`, `admin-bell.ts`, `core/api/admin-notifications-state.ts`):**
  - Barra lateral definitiva alineada a las 24 propuestas aprobadas en Stitch (`Inicio`, `Denuncias`, `Usuarios`, `Torneos`, `Auditoría`, `Seguridad` y acceso secundario `Sistema`), con menú móvil en pantallas estrechas y compactación `@media (width <= 22rem)` sin colisiones a `320 px` conservando objetivos `≥ 44 px`.
  - Campana administrativa en cabecera con contador de no leídas (`GET /admin/notifications/unread-count`, `extendIdle: false`), sondeo pasivo cada `60 s` únicamente cuando `document.visibilityState === 'visible'` y refresco al recuperar foco/visibilidad y tras mutaciones de expedientes o notificaciones (D5).
- **Componentes reutilizables y 10 vistas operativas lazy-loaded (`src/app/shared/admin/`, `src/app/features/`):**
  - Componentes propios sobre Ionic 9 (`@ionic/angular/ion-*`) y tokens exclusivos de `themes.scss` (cero colores hex/rgb/hsl fuera de `themes.scss`): `fc-admin-pager` (paginación por página con continuación transparente por cursor HMAC cuando se supera el límite de desplazamiento, D6), `fc-admin-status-badge`, `fc-admin-avatar`, `fc-admin-state-panel`, `fc-admin-confirm-dialog` (diferido con `@defer`) y `admin-labels.ts`.
  - Vistas operativas: `Inicio` (`/inicio` con indicadores enlazados a sus filtros), `Denuncias` y detalle (`/denuncias`, `/denuncias/:id` con referencia `D-XXXX`, estado de revisión/cierre/reapertura mediante `If-Match`, sin acciones de Etapa 3 [D2] y mostrando solo `reporterRef` opaco sin identidad ni correo [D3]), `Usuarios` y detalle (`/usuarios`, `/usuarios/:id` sin correos), `Torneos`, detalle y `Partidos` (`/torneos`, `/torneos/:id`, `/partidos`, `/partidos/:id` en solo lectura), `Auditoría` (`/auditoria`), `Notificaciones` (`/notificaciones` con `marcar todas como leídas` protegido por `upToSeq`) y `Sistema` (`/sistema` preservando `<fc-api-status />` y mostrando estado verificado de API/PostgreSQL, estado honesto `No verificado`/`No configurado` para almacenamiento/correo y últimas ejecuciones de jobs, D4).
  - Limpieza de estado sensible en `ionViewWillLeave()` en todas las vistas operativas para evitar retención en el caché DOM de Ionic.
- **Contrato, paridad y verificación local:** `src/app/core/api/types.gen.ts` sincronizado byte a byte con Backend y Frontend (SHA-256 `534be08a4ebd029ceb771eacfbb4c59b7ee5bfb606d99f5230fd0d4a1533a555`); `themes.scss` intacto (SHA-256 `453e24310950afa16015bfff92cc11c002cde5cec2bd789937abc7013c3e89dd`, `sync-design.mjs --check --target FCMatch-AdminWeb` PASS). Verificado localmente con Node `v26.14.0`: `npm run format:check`, `npm run lint` (ESLint + Stylelint + `check-colors`), `npm run build` (`561.84 kB` inicial con todas las vistas Etapa 2 y diálogo de confirmación en lazy chunks) y **19/19** pruebas Playwright (`admin-etapa1-auth` 6/6, `admin-etapa2-console` 1/1, `arena-admin` 4/4, `infrastructure` 8/8) en verde.
- **Referencias cruzadas:** `FCMatch-Backend/docs/decisiones.md`, `FCMatch-Frontend/docs/decisiones.md` y `docs/decisiones.md` del espacio de trabajo. Commit exclusivamente local; sin push, PR, despliegue ni avance a Etapas 3–4.

### Revisión visual y de accesibilidad exhaustiva — Etapa 2 (`VA2-01` a `VA2-10`, 26/12/2026)

- **Alcance y metodología:** auditoría con Playwright sobre **42 estados reales compilados** (`dist/fcmatch-admin/browser`, datos ficticios en entorno local efímero) cubriendo las 10 vistas operativas de Etapa 2 (`Inicio`, `Denuncias`, `Expediente`, `Usuarios`, `Detalle de usuario`, `Torneos`, `Detalle de torneo`, `Partidos`, `Detalle de partido`, `Auditoría`, `Notificaciones`, `Sistema`), diálogos de cierre/reapertura, estados vacío y error (`503`), ambos temas (oscuro y claro) y resoluciones `1440×900`, `768×1024`, `390×844`, `320×640` y `390×480` (baja altura), contrastados con las 24 propuestas aprobadas en Stitch (`#228`), `DESIGN.md` (Arena Elite) y criterios heurísticos/WCAG AA.
- **Correcciones aplicadas en `FCMatch-AdminWeb` (0 cambios en `themes.scss`, 0 colores fijos):**
  - `VA2-01` (Sev. 3): `fc-admin-confirm-dialog` unificado con `.admin-modal-panel`, `.admin-modal-header` (icono contextual + botón de cierre `.modal-close-btn` `44×44 px`), `.admin-modal-body`, `.admin-modal-actions` y scroll fluido en `390×480`, eliminando la falta de relleno y el solapamiento entre `ion-select` e `ion-textarea`.
  - `VA2-02` (Sev. 2): `fc-admin-bell` envuelve el botón y el badge en `.admin-bell-wrap` para posicionar el contador limpiamente en la esquina superior derecha sin tapar el icono de campana, y añade `aria-current="page"` en `/notificaciones`.
  - `VA2-03` (Sev. 3 A11y): `.admin-logout-btn` incorpora `aria-label="Cerrar sesión"` explícito (preservando el nombre accesible cuando la etiqueta textual se oculta en `≤ 36 rem`) y centra el icono con `margin-inline: 0`.
  - `VA2-04` (Sev. 2): `.admin-page-head h1` adopta la escala Arena Elite de Etapa 1 (`clamp(2rem, 4vw, 2.75rem)`, `letter-spacing: -0.025em`) con separación limpia sobre el subtítulo.
  - `VA2-05` (Sev. 2): `ion-select[fill='outline']` e `ion-textarea[fill='outline']` heredan `--border-radius: var(--arena-radius-control)` (`16 px`) y los tokens de borde/foco de Arena Elite, más `admin-select-popover` acotado.
  - `VA2-06` (Sev. 2): ritmo vertical consistente (`1.15 rem`) en bloques adyacentes de `Inicio`, estados de error/vacío, detalle de usuario, `<ion-segment>` de `Notificaciones`, `Detalle de evento` en `Auditoría` y tarjetas de `Sistema`.
  - `VA2-07` (Sev. 2): `Sistema` sustituye el grid `auto-fit` (que producía distribución 3+1 en escritorio) por `.admin-services-grid` equilibrado `2×2` en escritorio y `1` columna en `≤ 48 rem`, con `.admin-card-head` alineado.
  - `VA2-08` (Sev. 2): `Auditoría` traduce `actorType` al español (`ACTOR_TYPE_LABELS`: Propietario/Sistema/Usuario), evita el salto en dos líneas de `Ver detalle` (`white-space: nowrap`) y mejora el contenedor desplazable de tablas.
  - `VA2-09` (Sev. 1): placeholder de búsqueda en `Usuarios` acortado a _«Usuario (mín. 2) o ID público»_ para evitar truncamiento en `1440 px`.
  - `VA2-10` (Sev. 2): altura homogénea `44 px` en botones de `.admin-modal-actions` y comprobación de foco visible (`--focus-color`) en ambos temas.
- **Evidencia y verificación final:** `42/42` estados sin overflow horizontal (`ox=0/0`), `0` objetivos `< 44 px`, `0` colisiones de cabecera, `0` distorsión PNG, `0` contrastes `< AA`, `0` correos filtrados y `0` referencias internas al desarrollo; `format:check`, `lint` (`eslint` + `stylelint` + `check-colors`), `build`, `sync-design.mjs --check --target FCMatch-AdminWeb` y **19/19** Playwright E2E en verde. Informe PDF final con las 42 capturas organizado por pantalla y resolución generado en `FCMatch-AdminWeb-Etapa-2-Revision-Visual.pdf` (raíz del espacio de trabajo). Commit exclusivamente local en `feature/adminweb-etapa-2-moderacion-consultas`; sin push, PR ni avance a Etapa 3.

### Ajustes finales de revisión visual — Etapa 2 (26/12/2026)

- **Auditoría en español y filtros Stitch (`admin-audit-page.ts`, `admin-labels.ts`):** traduce las 30 acciones administrativas, 7 tipos de recurso y 4 tipos de actor al español en tabla y ficha; traslada códigos internos (`action`, `resourceType`, `resourceId`, `correlationId` y metadatos) al bloque desplegable `<details class="admin-details">Identificadores técnicos</details>`; unifica el formato de fechas en `es-ES` (`dd/MM/yyyy, HH:mm`) e incorpora los filtros `Acción` y `Recurso` ejecutados en Backend (`GET /admin/audit`).
- **Filtros ejecutados 100 % en Backend:** añade **Antigüedad** (`from` UTC) en `Denuncias` (`GET /admin/reports`), **Estado / Fase / Jornada o Ronda** adaptados al formato del torneo en `Torneos → Partidos` (`GET /admin/tournaments/:id/matches`) con columna `Fase / Jornada`, y **Tipo de aviso** (`type`) en `Notificaciones` (`GET /admin/notifications`).
- **Paginación, responsive y consistencia visual (`admin-pager.ts`, `admin-filter-shell.ts`, `_stage2.scss`, `admin-arena.scss`):**
  - `fc-admin-pager` muestra «Página X de Y · Mostrando A–B de T» en todos los listados con totales y «Navegación por cursor · Mostrando N elementos» donde aplica cursor.
  - `fc-admin-filter-shell` pliega los filtros tras un botón con contador en `≤ 48 rem` (siempre visibles en escritorio) y todas las tablas incorporan la indicación discreta de desplazamiento horizontal en pantallas estrechas.
  - Uniformados los bordes `16 px` (`--arena-radius-control`) de `ion-input`, `ion-select` e `ion-textarea` (superando la especificidad `.input-fill-outline` de Ionic 9), el botón de cerrar sesión en cabecera y la semántica de estados conforme a Stitch y Arena Elite (`En curso` esmeralda, `Finalizado` neutro, `Reportado` info, `En disputa` peligro y fondos translúcidos tokenizados con texto `--text-primary` en `themes.scss` intacto).
- **Verificación focalizada y PDF actualizado:** `types.gen.ts` sincronizado (SHA-256 `96e76fce…`), `sync-design.mjs --check --target FCMatch-AdminWeb` (`themes.scss` `453e2431…`), `format:check`, `lint`, `build`, pruebas focalizadas Playwright (`admin-etapa2-console` + `arena-admin`, **5/5 PASS**) y recaptura selectiva únicamente de las vistas afectadas reutilizando el resto para regenerar `FCMatch-AdminWeb-Etapa-2-Revision-Visual.pdf` (17 páginas). Commit exclusivamente local; sin push, PR ni Etapa 3.
