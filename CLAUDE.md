# FINANCIA+ v2 — instrucciones para Claude

Este archivo se lee al iniciar cada sesión. Síguelo siempre.

## Qué proyecto es este

- **FINANCIA+ v2**: segunda versión de un administrador de finanzas personales (proyecto académico, UTP).
  Nombre del producto: «FINANCIA+ v2». Nombre técnico de la carpeta y el repositorio: `FINANCIA-PLUS-V2`.
- Se creó copiando la **versión 1.0** (etiqueta `v1.0` del repositorio `financia-plus`). La v2 va a cambiar
  funciones y la lógica de la base de datos; esos cambios los define el usuario.
- **Antes de trabajar, lee `docs/PUNTO_DE_PARTIDA_V2.md`.**

## Límites: qué NO es este proyecto

| Proyecto | Carpeta | Regla |
|---|---|---|
| FINANCIA+ versión 1 | `C:\Users\thedr\proyectos\financia-plus` | Solo lectura, como referencia. **Nunca la modifiques.** |
| ProjectPOO (versión de escritorio en Python de la v1) | `C:\Users\thedr\proyectos\ProjectPOO` | No es parte de la v2. No la modifiques. |
| BuscadorLibros | `C:\Users\thedr\proyectos\BuscadorLibros` | Ejercicio aparte. No tiene relación. |

**Bases de datos:** la v2 usa **solo** `financia_v2` y `financia_v2_pruebas`, con los roles `financia_v2_admin`
y `financia_v2_app`. **Nunca te conectes a `financia` ni a `financia_pruebas`, ni toques los roles
`financia_admin` o `financia_app`:** son de la versión 1 y de ProjectPOO.

## Quién es el usuario y cómo responderle

- Estudiante que está aprendiendo: debe poder entender y sustentar cada archivo. **Simple gana a ingenioso.**
- **Todo en español**, también los mensajes cortos entre herramientas.
- **Claro y conciso:** responde lo que se pide, sin agregar ni especificar cosas que no pidió.
- Explica con palabras sencillas cuando pregunte «qué es» o «por qué».
- Usa Windows con PowerShell. Da los comandos en PowerShell, cada uno en su propio bloque.

## Reglas obligatorias

1. **Secretos:** el archivo `.env` tiene credenciales. Nunca muestres su contenido ni lo subas a Git.
   Antes de cada commit, comprueba con `git status` que `.env` no aparece.
2. **Contraseña de `postgres`:** nunca la pidas en el chat. Los scripts la piden sin mostrarla.
3. **Git:** haz commit o push solo cuando el usuario lo pida. No inventes nombre ni correo.
4. **No borres nada sin autorización:** ni archivos ni datos. Nunca uses `DROP DATABASE`.
5. **Modelo de datos:** cámbialo solo cuando el usuario lo pida. Cada cambio va en una **migración nueva**
   (`db/migraciones/0003_...sql` en adelante), no editando `0001` ni `0002`, y se registra como decisión
   (D-22 en adelante) en `docs/DECISIONES_ARQUITECTURA.md` y en `docs/PUNTO_DE_PARTIDA_V2.md`.
   Si una decisión anterior parece estar mal, pregunta antes de reabrirla.
6. **Código:** nombres en español y `snake_case`; SQL escrito a mano y siempre **parametrizado**;
   dinero con `Decimal` (nunca `float`); el `id_usuario` sale siempre de la sesión.
7. **Verifica antes de afirmar:** ejecuta las pruebas o revisa el resultado antes de decir que algo funciona.
   Si algo no se pudo verificar, dilo.
8. **Registra los cambios** de la v2 en la sección «Registro de cambios» de `docs/PUNTO_DE_PARTIDA_V2.md`.

## Puertos

La v1 y la v2 usan los mismos puertos (API 5000, interfaz 5173): **no se pueden ejecutar al mismo tiempo**.
Antes de iniciar la v2, cierra las ventanas de la v1.
