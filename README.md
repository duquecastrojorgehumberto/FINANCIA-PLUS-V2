# FINANCIA+ v2

> **Versión 2.** Parte de la versión 1.0 (repositorio `financia-plus`, etiqueta `v1.0`) y le agrega la
> **distribución automática del ingreso**. Usa su propia base de datos (`financia_v2`) y sus propios roles
> (`financia_v2_admin`, `financia_v2_app`): no comparte nada con la versión 1. Las decisiones y cada cambio
> de la v2 están en [`docs/PUNTO_DE_PARTIDA_V2.md`](docs/PUNTO_DE_PARTIDA_V2.md).

Administrador de finanzas personales con **registro manual**. Proyecto del curso Base de
Datos 1 (UTP, Colombia).

> **Estado:** todo lo de la versión 1 más las 4 etapas de la distribución automática del ingreso
> (migraciones `0001` a `0007`), con **708 pruebas automáticas del backend y 116 de la interfaz**, todas
> aprobadas, y revisado en el navegador. El estado de la versión 1 está en
> [`docs/ESTADO_PROYECTO.md`](docs/ESTADO_PROYECTO.md); el de la v2, en
> [`docs/PUNTO_DE_PARTIDA_V2.md`](docs/PUNTO_DE_PARTIDA_V2.md).

## Qué hace (versión 1)

- El usuario crea sus **cuentas** (Nequi, Nubank, Efectivo...) y registra a mano sus
  **ingresos**, **egresos** y **transferencias**. El saldo de cada cuenta se calcula.
- Una transferencia puede llevar **cargos** (4×1.000, comisiones), que cuentan como gasto.
- Cada ingreso o egreso tiene **una categoría** (con subcategorías).
- Los **bolsillos** son reservas virtuales, independientes de las cuentas. El usuario escribe
  directamente cuánto quiere tener reservado; cada cambio queda en un historial. Un bolsillo
  con monto objetivo es una **meta** y muestra su progreso.
- Indicadores: saldo total de cuentas, total reservado y **disponible no reservado**.
- Si el saldo calculado no coincide con el del banco, se registra un **ajuste de saldo**.

No hay conexión con bancos. Quedan aplazados: facturas, Gmail, tarjetas de crédito,
presupuestos, recurrentes, informes tributarios, notificaciones y auditoría avanzada.

## Qué agrega la versión 2: distribución automática del ingreso

- **Planes de distribución** (pantalla «Planes»): el usuario reparte el 100 % de su ingreso en
  porciones de *necesidad*, *ocio* o *reserva*. Hay 5 plantillas (50/30/20, 6 jarras…) o uno propio.
  Solo un plan está «en uso».
- **Reparto automático:** las categorías de ingreso marcadas con «Repartir» (por ejemplo, Salario) se
  reparten solas al registrarlas. Cada porción de reserva guarda su parte en un bolsillo. Si el ingreso
  se corrige o se anula, los bolsillos se ajustan.
- **Este mes con su plan** (en el Resumen): cuánto queda para gastar en necesidades y en ocio, con
  aviso al 80 % del ocio. Cada categoría de egreso es Necesidad, Ocio o «No cuenta».
- **Cierre del mes:** lo que sobra del ocio pasa al bolsillo **«Me lo gané»** (antes «Gustos», D-33), una
  recompensa para un gusto grande; si se pasó, se cubre con él y lo que falte se resta del mes siguiente.
- **Subbolsillos con porcentajes:** un bolsillo puede tener subbolsillos; con porcentajes, lo que le
  llega se reparte solo entre ellos.
- **Pasar dinero entre bolsillos** y **agregar dinero** a un bolsillo.
- **Monto fijo mensual:** un bolsillo puede apartar cada mes un monto de las necesidades (por
  ejemplo, Moto: $ 1.500.000 al año = $ 125.000 al mes).

## Tecnología

Python + Flask como API JSON, programada con **orientación a objetos** por capas; PostgreSQL;
`psycopg` con SQL escrito a mano. El esquema se define con archivos SQL numerados
(migraciones), sin ORM. La interfaz es una aplicación aparte en React + Vite + TypeScript
(carpeta `frontend/`, se desarrolla en otra asignatura).

## Organización

```
FINANCIA-PLUS-V2/
├── README.md              Este archivo
├── .env.example           Variables de entorno necesarias (valores de ejemplo)
├── .gitignore
├── requirements.txt       Dependencias con las versiones probadas
├── pytest.ini             Configuración de las pruebas
├── app/                   API FLASK, orientada a objetos
│   ├── __init__.py        Fábrica de la aplicación (create_app)
│   ├── config.py          Lee la configuración de .env
│   ├── bd.py              Conexión con PostgreSQL y transacciones
│   ├── errores.py         ErrorNegocio, NoEncontrado y su conversión a JSON
│   ├── csrf.py            Protección CSRF de las peticiones que modifican datos
│   ├── sesion.py          Sesión del usuario y decorador @requiere_sesion
│   ├── entidades/         Clases de datos (una por tabla)
│   ├── rutas/             Reciben peticiones JSON bajo /api/ y responden JSON
│   ├── servicios/         Reglas de negocio y transacciones
│   └── repositorios/      SQL escrito a mano
├── db/                    BASE DE DATOS
│   ├── migraciones/       Archivos .sql numerados que crean y cambian el esquema
│   ├── semillas/          Datos iniciales (categorías por defecto) y de prueba
│   └── consultas/         Consultas de referencia para la sustentación
├── frontend/              INTERFAZ React + Vite + TypeScript (todas las pantallas; ver frontend/LEEME.md)
├── config/                Configuración por entorno (pendiente)
├── scripts/               Utilidades (aplicar migraciones, cargar datos)
├── tests/                 Pruebas automáticas
└── docs/                  DOCUMENTACIÓN
    ├── REQUISITOS.md               Requisitos y criterios de aceptación
    ├── ARQUITECTURA.md             Capas, flujos, seguridad, concurrencia
    ├── MODELO_DATOS.md             Las 6 tablas, relaciones y diagrama E-R
    ├── REGLAS_NEGOCIO.md           Reglas RN-xx con ejemplos
    ├── DECISIONES_ARQUITECTURA.md  Qué se decidió y por qué (D-22 a D-29 son de la v2)
    ├── PUNTO_DE_PARTIDA_V2.md      Qué es la v2, sus etapas y el registro de cambios
    ├── AUDITORIA_DISENO_ANTERIOR.md  Qué se conservó y qué se descartó del diseño de 26 tablas
    ├── ESTADO_PROYECTO.md          Qué está hecho, qué falta, qué hay que confirmar
    └── GUIA_CONTINUIDAD_OPUS.md    Instrucciones para continuar el desarrollo
```

Cada carpeta de trabajo tiene un `LEEME.md` que explica qué va ahí y en qué estado está.

## Por dónde empezar

1. Lee `docs/PUNTO_DE_PARTIDA_V2.md`: qué cambió en la v2 y por qué.
2. Para la base que viene de la versión 1, `docs/ESTADO_PROYECTO.md`.

## Instalación (Windows)

El código está en GitHub: https://github.com/duquecastrojorgehumberto/FINANCIA-PLUS-V2

Para descargarlo (con Git instalado), en PowerShell:

```powershell
git clone https://github.com/duquecastrojorgehumberto/FINANCIA-PLUS-V2.git
```

```powershell
cd FINANCIA-PLUS-V2
```

(Sin Git: en la página de GitHub, botón **Code → Download ZIP**, y descomprimir.)

Requisitos: Windows con PowerShell. El script instala con `winget` lo que falte (Python 3.13,
Git y PostgreSQL 17), crea el entorno virtual, el archivo `.env` con claves aleatorias, los
roles `financia_v2_admin` (dueño de las tablas) y `financia_v2_app` (el de la aplicación, sin
permiso DELETE), las bases `financia_v2` y `financia_v2_pruebas`, aplica las migraciones y ejecuta
las pruebas. Pide la contraseña del usuario `postgres` sin mostrarla y no la guarda.

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\preparar_windows.ps1
```

La interfaz necesita además **Node.js** (versión LTS). Si no está instalado:

```powershell
winget install --id OpenJS.NodeJS.LTS -e
```

Y la primera vez, en la carpeta `frontend`:

```powershell
cd frontend; npm install
```

Si el entorno virtual deja de funcionar (por ejemplo, al mover la carpeta), se vuelve a crear:

```powershell
py -3.13 -m venv --clear .venv; .venv\Scripts\python -m pip install -r requirements.txt
```

## Uso diario

Aplicar migraciones nuevas (base principal y base de pruebas):

```powershell
.venv\Scripts\python scripts\migrar.py; .venv\Scripts\python scripts\migrar.py --variable DATABASE_URL_PRUEBAS
```

Ejecutar las pruebas:

```powershell
.venv\Scripts\python -m pytest tests -q
```

Arrancar la API (queda en http://127.0.0.1:5000; se detiene con Ctrl+C):

```powershell
.venv\Scripts\flask --app app run --debug
```

Comprobar que responde: abrir http://127.0.0.1:5000/api/salud debe mostrar `{"bd": "ok"}`.

Cargar los datos de demostración en la base de desarrollo (usuarios `ana@demo.example`,
`beto@demo.example` y `carla@demo.example`, contraseña `demo-financia-2026`, solo para uso local):

```powershell
.venv\Scripts\python scripts\cargar_datos_prueba.py
```

Qué debe verse en cada uno está al inicio de `db/semillas/datos_prueba.sql`.

Si un usuario olvidó su contraseña: la base no la guarda (solo su hash), así que no se puede
ver; se reemplaza por una nueva. El script la pide dos veces sin mostrarla:

```powershell
.venv\Scripts\python scripts\cambiar_clave.py
```

Si olvidó con qué correo se registró, este muestra el nombre y el correo de cada usuario:

```powershell
.venv\Scripts\python scripts\cambiar_clave.py --listar
```

Arrancar la interfaz (con la API encendida en otra ventana). La primera vez, `npm install`:

```powershell
cd frontend; npm run dev
```

Y abrir http://localhost:5173. Detalles en `frontend/LEEME.md`.

## Rutas de la API

Todas bajo `/api/`, en JSON. Las que modifican datos exigen `Content-Type: application/json` y el
encabezado `X-Requested-With: financia`. Todas, salvo registro, inicio de sesión y salud, exigen
sesión. El dinero viaja como texto (`"150000.50"`) y las fechas como `"AAAA-MM-DD"`.

| Módulo | Rutas | Detalle en |
| --- | --- | --- |
| Salud | `GET /api/salud` | `app/rutas/salud.py` |
| Sesión | `POST /api/registro`; `POST`, `GET`, `DELETE /api/sesion` | `app/rutas/autenticacion.py` |
| Cuentas | `/api/cuentas`, `/api/cuentas/<id>`, `…/archivar`, `…/reactivar` | `app/rutas/cuentas.py` |
| Ajustes | `POST /api/cuentas/<id>/ajustes`, `PUT /api/ajustes/<id>` | `app/rutas/ajustes.py` |
| Categorías | `/api/categorias`, `/api/categorias/<id>`, `…/desactivar`, `…/reactivar`, `…/reparto` (v2), `…/naturaleza` (v2) | `app/rutas/categorias.py` |
| Ingresos, egresos e historial | `/api/movimientos`, `/api/movimientos/<id>`, `…/anular`, `…/reactivar` | `app/rutas/movimientos.py` |
| Transferencias | `/api/transferencias`, `/api/transferencias/<id>`, `…/anular`, `…/reactivar`, `…/cargos` | `app/rutas/transferencias.py` |
| Bolsillos | `/api/bolsillos`, `/api/bolsillos/<id>`, `…/valor`, `…/aportar`, `…/trasladar`, `…/porcentajes`, `…/archivar`, `…/reactivar` | `app/rutas/bolsillos.py` |
| Planes (v2) | `/api/planes`, `/api/planes/plantillas`, `/api/planes/<id>`, `…/usar`, `…/dejar-de-usar`, `…/archivar`, `…/reactivar` | `app/rutas/planes.py` |
| Este mes con su plan (v2) | `GET /api/distribucion` (necesidades, ocio, «Me lo gané», sin asignar y lo que se aparta) | `app/rutas/distribucion.py` |
| Resumen | `GET /api/resumen?desde=&hasta=` (con el porcentaje de cada categoría) | `app/rutas/resumen.py` |
| Resumen mensual | `GET /api/resumen/mensual?meses=6` (ingresos y egresos de los últimos meses) | `app/rutas/resumen.py` |

Cada archivo de rutas explica al inicio sus rutas, qué recibe y qué responde.
