# FINANCIA+ v2 — punto de partida

Copia de la versión 1.0 hecha el 13 de diciembre de 2026, para construir la versión 2.
Este documento dice de dónde parte la v2, qué se separó de la v1 y dónde se anotan los cambios.

## 1. De dónde parte

- **Origen:** repositorio `financia-plus`, etiqueta `v1.0` (commit `a70c156`, 27 de noviembre de 2026).
- **Qué hace la v1:** cuentas con saldo calculado, categorías y subcategorías (dos niveles), ingresos, egresos,
  transferencias entre cuentas con sus cargos (4×1.000, comisiones), ajustes de saldo, bolsillos con o sin meta
  e historial de valores, historial de movimientos con filtros, y resumen con indicadores y gráficos.
  Todo con registro manual, en pesos colombianos, un usuario por sesión.
- **Estado al copiarla:** las 15 tareas de la guía terminadas; 555 pruebas del backend (pytest) y 99 del
  frontend (Vitest). En la v2 se ejecutaron el 13/12/2026 sobre `financia_v2_pruebas`: todas pasaron.

## 2. Tecnologías

| Parte | Tecnología |
|---|---|
| Backend | Python 3.13 · Flask 3.1 · psycopg 3.3 · SQL escrito a mano · POO por capas (entidades, repositorios, servicios, rutas) |
| Base de datos | PostgreSQL 17 · 6 tablas · sin triggers · migraciones SQL numeradas |
| Frontend | React 19 · TypeScript · Vite · React Router · Recharts |
| Pruebas | pytest (backend) · Vitest (frontend) |

## 3. Qué se separó de la v1

| Pieza | Versión 1 (no se toca) | Versión 2 |
|---|---|---|
| Carpeta | `C:\Users\thedr\proyectos\financia-plus` | `C:\Users\thedr\proyectos\FINANCIA-PLUS-V2` |
| Git | repositorio `financia-plus`, etiqueta `v1.0` | Git nuevo, sin el historial de la v1 |
| Base principal | `financia` | `financia_v2` |
| Base de pruebas | `financia_pruebas` | `financia_v2_pruebas` |
| Rol dueño | `financia_admin` | `financia_v2_admin` |
| Rol de la aplicación | `financia_app` | `financia_v2_app` |
| `.env` | el de la v1 | uno propio (lo crea el script de preparación) |

Los roles son distintos porque en PostgreSQL los roles son compartidos entre bases: si la v2 usara los de la v1,
el script de preparación les cambiaría la contraseña y la v1 y ProjectPOO dejarían de conectarse.

## 4. Preparar la v2 (una sola vez)

En PowerShell, en `C:\Users\thedr\proyectos\FINANCIA-PLUS-V2`:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\preparar_windows.ps1
```

El script crea el entorno virtual, el `.env` con claves aleatorias, los roles y las bases de la v2, aplica las
migraciones y ejecuta las pruebas. Pide la contraseña de `postgres` sin mostrarla.

Luego, para la interfaz:

```powershell
cd frontend
npm install
```

## 5. Documentación heredada de la v1

Está en `docs/` y sigue siendo válida mientras la v2 no la cambie:

| Documento | Contenido |
|---|---|
| `MODELO_DATOS.md` | Las 6 tablas, sus columnas y restricciones. |
| `REGLAS_NEGOCIO.md` | Reglas RN-xx. |
| `REQUISITOS.md` | Requisitos RF-xx y criterios de aceptación CA-xx. |
| `ARQUITECTURA.md` | Capas, flujos y seguridad. |
| `DECISIONES_ARQUITECTURA.md` | Decisiones D-01 a D-21. Las de la v2 siguen desde D-22. |
| `ESTADO_PROYECTO.md` | **Historial de la v1**, tal como quedó. No describe la v2: no se actualiza. |
| `GUIA_CONTINUIDAD_OPUS.md` | Guía escrita para la v1. Su regla de no rediseñar el modelo se reemplaza en la v2 por la regla 5 de `CLAUDE.md`. |

## 6. Cambios de la v2

**Distribución automática del ingreso** (decisiones D-22 a D-30 en `DECISIONES_ARQUITECTURA.md`; D-30 reabre D-24).
Se construye por etapas, de la más simple a la más completa:

| Etapa | Qué agrega | Migración | Estado |
|---|---|---|---|
| 1 | Planes de distribución: 5 plantillas, plan personalizado (suma 100 %), elegir el plan en uso. | `0003` | Hecha (13/12/2026) |
| 2 | Categorías de ingreso marcadas «repartir»; reparto automático a los bolsillos; anular, reactivar y corregir con reversa; plata libre que se pasa a mano a bolsillos. | `0004` | Hecha (13/12/2026) |
| 3 | Naturaleza de las categorías de egreso; «te queda para gastar» y «te queda para ocio» en el Resumen; bolsillo Gustos; aviso al 80 %. | `0005`, `0006` | Hecha (13/12/2026) |
| 4 | Subbolsillos con porcentajes, traslados entre bolsillos y bolsillo con monto fijo (Moto). | `0007` | Hecha (13/12/2026) |

## 7. Registro de cambios

| Fecha | Cambio | Archivos | Decisión |
|---|---|---|---|
| 2026-12-13 | Copia de la v1.0; base, roles y nombres separados para la v2. | `.env.example`, `scripts/`, `db/migraciones/0002`, `tests/`, `README.md` | — |
| 2026-12-13 | Preparada la v2: roles y bases creados, migraciones `0001` y `0002` aplicadas; 555 pruebas del backend y 99 del frontend aprobadas. | `db/migraciones/LEEME.md` | — |
| 2026-12-13 | Diseño de la distribución automática del ingreso, en 4 etapas. | `docs/DECISIONES_ARQUITECTURA.md`, este documento | D-22 a D-29 |
| 2026-12-13 | Etapa 1: planes de distribución (tablas `plan_distribucion` y `plan_porcion`, 5 plantillas, plan personalizado, plan en uso), API `/api/planes` y pantalla «Planes». Migración aplicada en `financia_v2` y `financia_v2_pruebas`. Pruebas: 610 del backend y 116 del frontend, todas aprobadas. Revisada en el navegador con el usuario de demostración (crear desde plantilla, editar, usar, archivar y reactivar). | `db/migraciones/0003_planes_distribucion.sql`, `app/entidades/plan.py`, `app/repositorios/planes.py`, `app/servicios/planes.py`, `app/servicios/plantillas_plan.py`, `app/rutas/planes.py`, `app/__init__.py`, `tests/test_planes.py`, `tests/test_permisos_bd.py`, `tests/test_restricciones_bd.py`, `frontend/src/api/planes.ts`, `frontend/src/api/tipos.ts`, `frontend/src/util/planes.ts`, `frontend/src/util/planes.test.ts`, `frontend/src/paginas/Planes.tsx`, `frontend/src/App.tsx`, `frontend/src/componentes/Plantilla.tsx` | D-22, D-23 |
| 2026-12-13 | Cargados los datos de demostración (`ana`, `beto`, `carla` @demo.example) en `financia_v2`, con `scripts/cargar_datos_prueba.py`, para revisar la interfaz. Ana quedó con un plan de prueba «6 jarras (Eker)». | — | — |
| 2026-12-13 | Etapa 2: reparto automático del ingreso. Casilla «Repartir» en las categorías raíz de ingreso (columna `categoria.se_reparte`; las subcategorías heredan). Cada porción de reserva se enlaza a un bolsillo (`plan_porcion.id_bolsillo`): al usar el plan, al activo de su mismo nombre o a uno nuevo; se puede cambiar en «Editar plan». Tabla `reparto`: al registrar, corregir (monto o categoría), anular o reactivar un ingreso, `RepartoServicio.sincronizar` suma o resta en los bolsillos solo la diferencia; si a un bolsillo le falta, queda en $ 0 con aviso. Pesos enteros; lo que sobra va a la porción más grande. «Agregar plata» en los bolsillos (`POST /api/bolsillos/<id>/aportar`). Movimientos muestra cómo quedó repartido el ingreso. Migración aplicada en `financia_v2` y `financia_v2_pruebas`. Pruebas: 646 del backend y 116 del frontend, todas aprobadas. Revisada en el navegador con Ana (marcar Salario, usar el plan, registrar, anular con bolsillo bajado a mano, reactivar, agregar plata, editar el bolsillo de una porción). Ana quedó con Salario marcado, el plan «6 jarras (Eker)» en uso, 3 bolsillos nuevos y un ingreso de prueba anulado. | `db/migraciones/0004_reparto_ingresos.sql`, `app/entidades/reparto.py`, `app/repositorios/repartos.py`, `app/servicios/repartos.py`, `app/entidades/categoria.py`, `app/repositorios/categorias.py`, `app/servicios/categorias.py`, `app/rutas/categorias.py`, `app/entidades/plan.py`, `app/repositorios/planes.py`, `app/servicios/planes.py`, `app/rutas/planes.py`, `app/repositorios/bolsillos.py`, `app/servicios/bolsillos.py`, `app/rutas/bolsillos.py`, `app/servicios/movimientos.py`, `app/rutas/movimientos.py`, `tests/test_repartos.py`, `tests/test_planes.py`, `tests/test_permisos_bd.py`, `tests/test_restricciones_bd.py`, `frontend/src/api/*.ts`, `frontend/src/paginas/Categorias.tsx`, `frontend/src/paginas/Planes.tsx`, `frontend/src/paginas/Bolsillos.tsx`, `frontend/src/paginas/Movimientos.tsx`, `frontend/src/util/categorias.test.ts`, `frontend/src/estilos.css` | D-24, D-25, D-26 |
| 2026-12-13 | Etapa 3: necesidades y ocio del mes. Cada categoría raíz de egreso es Necesidad, Ocio o «No cuenta» (columna `categoria.naturaleza`; Entretenimiento es ocio y las demás necesidad; las subcategorías heredan). Tabla `cierre_ocio`: al consultar el Resumen se cierran los meses que ya terminaron; lo que sobra del ocio pasa al bolsillo Gustos y el exceso se cubre con Gustos y luego se resta del mes siguiente. API `GET /api/distribucion`; tarjeta «Este mes con su plan» en el Resumen (queda para gastar, queda para ocio, aviso al 80 %); selector de naturaleza en Categorías. La migración `0006` solo agrega tres comentarios que faltaron en `0005`; por eso la etapa 4 pasa a `0007`. Se ajustaron la semilla de demostración y `tests/test_restricciones_bd.py`, que insertan categorías con SQL directo. Migraciones aplicadas en `financia_v2` y `financia_v2_pruebas`. Pruebas: 674 del backend y 116 del frontend, todas aprobadas. Revisada en el navegador con Ana: se reactivó su ingreso de diciembre y se registró un egreso de $ 170.000 en Entretenimiento › Salidas (aviso del 85 %). El cierre del mes solo se probó con pruebas automáticas (en el navegador habría que esperar a que termine el mes). | `db/migraciones/0005_ocio_del_mes.sql`, `db/migraciones/0006_comentarios_cierre_ocio.sql`, `db/semillas/datos_prueba.sql`, `app/entidades/categoria.py`, `app/repositorios/categorias.py`, `app/repositorios/distribucion.py`, `app/servicios/categorias.py`, `app/servicios/categorias_por_defecto.py`, `app/servicios/autenticacion.py`, `app/servicios/distribucion.py`, `app/rutas/categorias.py`, `app/rutas/distribucion.py`, `app/__init__.py`, `tests/test_distribucion.py`, `tests/test_permisos_bd.py`, `tests/test_restricciones_bd.py`, `frontend/src/api/distribucion.ts`, `frontend/src/api/categorias.ts`, `frontend/src/api/tipos.ts`, `frontend/src/paginas/Resumen.tsx`, `frontend/src/paginas/Categorias.tsx`, `frontend/src/util/categorias.test.ts`, `frontend/src/estilos.css` | D-27, D-28 |
| 2026-12-13 | Etapa 4: subbolsillos, traslados y monto fijo mensual. Un bolsillo puede tener subbolsillos (dos niveles, columna `bolsillo.id_padre`); el padre muestra lo propio más lo de sus hijos. Con porcentajes (`bolsillo.porcentaje`, suman 100) lo que llega al padre se reparte entre los hijos, también el reparto de un ingreso. «Pasar a otro bolsillo» (`POST /api/bolsillos/<id>/trasladar`). «Apartar cada mes» (`bolsillo.aporte_mensual`): se descuenta de lo que queda para necesidades y pasa al bolsillo al cerrar el mes (tabla `cierre_aporte`). El cálculo de pesos se movió a `app/servicios/montos.py` y el movimiento de plata a `app/servicios/plata_bolsillos.py`, que usan el reparto, los bolsillos y el cierre del mes. Migración aplicada en `financia_v2` y `financia_v2_pruebas`. Pruebas: 708 del backend y 116 del frontend, todas aprobadas. Revisada en el navegador con Ana: subbolsillos CDT y Acciones dentro de «Libertad financiera» (60/40), traslado de $ 50.000 desde «Gastos grandes» (quedó $ 30.000 / $ 20.000) y bolsillo Moto con $ 125.000 al mes (el Resumen bajó lo que queda para necesidades a $ 1.375.000). El paso del aporte al bolsillo al cerrar el mes solo se probó con pruebas automáticas. | `db/migraciones/0007_subbolsillos_y_aporte_mensual.sql`, `app/entidades/bolsillo.py`, `app/repositorios/bolsillos.py`, `app/repositorios/distribucion.py`, `app/servicios/bolsillos.py`, `app/servicios/montos.py`, `app/servicios/plata_bolsillos.py`, `app/servicios/repartos.py`, `app/servicios/distribucion.py`, `app/rutas/bolsillos.py`, `tests/test_subbolsillos.py`, `tests/test_distribucion.py`, `tests/test_permisos_bd.py`, `tests/test_restricciones_bd.py`, `frontend/src/api/bolsillos.ts`, `frontend/src/api/tipos.ts`, `frontend/src/paginas/Bolsillos.tsx`, `frontend/src/paginas/Resumen.tsx`, `frontend/src/graficos/datos.ts`, `frontend/src/graficos/*.test.ts(x)`, `frontend/src/estilos.css` | D-29 |
| 2026-12-13 | Creado el repositorio público `duquecastrojorgehumberto/FINANCIA-PLUS-V2` en GitHub y subida la rama `main` (antes se revisó que ninguna clave del `.env` estuviera en el historial). README actualizado a la v2: estado, qué agrega la v2, árbol de carpetas, dirección para clonar y rutas nuevas de la API. | `README.md` | — |
| 2026-12-13 | Rediseño de la interfaz, fase 1: menú lateral a la izquierda agrupado en «Día a día», «Mi plan» y «Configuración» (en pantallas angostas pasa arriba), y botón «+ Registrar» siempre visible, que lleva a Movimientos (ingreso o egreso) o a Transferencias con el formulario ya abierto (`?nuevo=`). Solo frontend. Pruebas: 116 del frontend aprobadas; revisado en el navegador en escritorio y celular. | `frontend/src/componentes/Plantilla.tsx`, `frontend/src/paginas/Movimientos.tsx`, `frontend/src/paginas/Transferencias.tsx`, `frontend/src/estilos.css` | — |
| 2026-12-13 | Rediseño de la interfaz, fase 2: guía de inicio en 3 pasos (`/bienvenida`: bienvenida, crear las cuentas con sugerencias Efectivo, Bancolombia, Nequi y Nubank, y «¡Listo!» con enlaces a registrar el primer ingreso, elegir un plan o ir al inicio). Se abre al registrarse y desde el menú («¿Cómo empiezo? Guía de inicio»). Mensaje guía «Primero cree una cuenta» en Movimientos y «Necesita al menos dos cuentas» en Transferencias. Solo frontend; crea las cuentas con la misma API de la pantalla Cuentas. Pruebas: 119 del frontend aprobadas (3 nuevas). Revisado en el navegador con dos usuarios de prueba nuevos (`prueba.guia@demo.example` y `prueba.guia2@demo.example`, contraseña de demostración del README), que quedaron en `financia_v2`. | `frontend/src/paginas/Bienvenida.tsx`, `frontend/src/paginas/Bienvenida.test.tsx`, `frontend/src/componentes/AvisoSinCuentas.tsx`, `frontend/src/componentes/Plantilla.tsx`, `frontend/src/paginas/Registro.tsx`, `frontend/src/paginas/Movimientos.tsx`, `frontend/src/paginas/Transferencias.tsx`, `frontend/src/App.tsx`, `frontend/src/estilos.css` | — |
| 2026-12-13 | Rediseño de la interfaz, fase 3: en Movimientos el formulario «Registrar movimiento» está siempre abierto arriba (después de guardar queda en blanco con el mismo tipo; «Limpiar» lo vacía; «Corregir» lo usa y sube la página). Debajo, «Historial» con los filtros plegados en una línea («Filtrar el historial · mostrando todo» o «N filtros en uso») que se despliega al tocarla. Solo frontend. Pruebas: 119 del frontend aprobadas; revisado en el navegador con Ana. | `frontend/src/paginas/Movimientos.tsx`, `frontend/src/componentes/AvisoSinCuentas.tsx`, `frontend/src/estilos.css` | — |
| 2026-12-13 | Rediseño de la interfaz, fase 4: el Resumen pasa a ser el «Inicio» y va de lo más útil a lo más detallado: saludo, «Este mes con su plan» (o, sin plan, una tarjeta que invita a elegir uno), «Su plata hoy» (saldo, reservado, disponible) y «Análisis» (gráficos y periodo); las tablas de detalle quedan plegadas («Ver el detalle en tablas»). Solo frontend. Pruebas: 119 del frontend aprobadas; revisado en el navegador con Ana (la tarjeta de invitación sin plan no se revisó en el navegador). | `frontend/src/paginas/Resumen.tsx`, `frontend/src/estilos.css` | — |
| 2026-12-13 | Rediseño de la interfaz, fase 5: en el celular el menú queda plegado (barra con «FINANCIA+», botón «Menú» y «+ Registrar»); se despliega al tocar «Menú» y se pliega al elegir una pantalla. Al cambiar de pantalla la página vuelve arriba. Se quitó una regla vieja de estilos del menú superior de la v1 (`.encabezado`, `order: 3`) que ponía los enlaces debajo de «Cerrar sesión». En el computador no cambia nada. Solo frontend. Pruebas: 119 del frontend aprobadas; revisado en el navegador a 375 px y a 1280 px. | `frontend/src/componentes/Plantilla.tsx`, `frontend/src/estilos.css` | — |
| 2026-12-13 | Rediseño: ayudas con bombillo 💡. Al tocarlo se abre una explicación corta con ejemplos (en el celular sale abajo, a lo ancho). En Planes: cada plantilla (autor, libro, para qué sirve y qué es cada porcentaje; se ve al elegirla en «Nuevo plan» y en el plan que conserva su nombre), cada porción (Necesidades = gastos básicos, con ejemplos como arriendo, servicios, mercado y transporte) y la columna Naturaleza. «Necesidad (para gastar)» pasa a decir «Necesidad (gastos básicos)». También en el Inicio (saldo total, reservado, disponible, lo que queda para necesidades y ocio), Bolsillos, Transferencias, Ajustes de saldo y Categorías («Repartir» y la naturaleza del gasto). Los textos están juntos en `util/explicaciones.ts`. Solo frontend; no cambia ningún cálculo. Pruebas: 120 del frontend aprobadas (1 nueva); revisado en el navegador en escritorio y celular. | `frontend/src/componentes/Ayuda.tsx`, `frontend/src/componentes/Ayuda.test.tsx`, `frontend/src/util/explicaciones.ts`, `frontend/src/util/planes.ts`, `frontend/src/paginas/Planes.tsx`, `frontend/src/paginas/Resumen.tsx`, `frontend/src/paginas/Bolsillos.tsx`, `frontend/src/paginas/Transferencias.tsx`, `frontend/src/paginas/Ajustes.tsx`, `frontend/src/paginas/Categorias.tsx`, `frontend/src/estilos.css` | — |
| 2026-12-14 | D-30 (reabre D-24, pedido por el estudiante): casilla «Aplicar mi plan de distribución» en cada ingreso, con 💡 que explica el plan y sus porcentajes. Viene marcada según la casilla «Repartir» de la categoría y se puede cambiar antes de guardar (por ejemplo, repartir un regalo solo esa vez). Migración 0008: columna `movimiento.aplicar_plan`; los ingresos que ya existían recibieron la marca de su categoría, así que nada cambia para lo guardado. Aplicada en `financia_v2` y `financia_v2_pruebas`; en `financia_v2` se revisó que todo ingreso ya repartido quedó marcado y ningún egreso. Sin enviar `aplicar_plan`, la API se comporta como antes. Pruebas: 718 del backend (10 nuevas) y 120 del frontend, todas aprobadas. Revisado en el navegador con Ana sin guardar: Salario viene marcada y Regalos no; la casilla y el 💡 funcionan. El guardado se probó solo con pruebas automáticas (también por la API). | `db/migraciones/0008_aplicar_plan_por_ingreso.sql`, `app/entidades/movimiento.py`, `app/repositorios/movimientos.py`, `app/servicios/movimientos.py`, `app/servicios/repartos.py`, `app/rutas/movimientos.py`, `tests/test_repartos.py`, `frontend/src/api/tipos.ts`, `frontend/src/paginas/Movimientos.tsx`, `frontend/src/util/movimientos.test.ts`, `frontend/src/estilos.css`, `docs/DECISIONES_ARQUITECTURA.md` | D-30 |
