# Subir FINANCIA+ v2 a internet (Render + Neon, plan gratis)

Esta guía deja la aplicación en una dirección pública, como `https://financia-plus.onrender.com`.

| Pieza | Dónde | Qué hace |
|---|---|---|
| Base de datos PostgreSQL | **Neon** (gratis, 1 GB) | Guarda los datos |
| API Flask + interfaz React | **Render** (gratis) | Atiende a las personas. Flask entrega también la interfaz compilada (`app/rutas/interfaz.py`) |

**Límites del plan gratis.** La API se duerme a los 15 minutos sin uso, y la siguiente persona espera
cerca de un minuto. Neon deja de guardar datos nuevos al llegar a 1 GB, y nunca cobra sin avisar.

**Regla de oro:** las claves se escriben **solo** en las páginas de Neon y Render. Nunca en el chat, en
Git ni en este archivo.

---

## Paso 1. Crear la base en Neon

1. Entre a <https://neon.com> y regístrese con su cuenta de GitHub.
2. Cree un proyecto:
   - Nombre: `financia-v2`.
   - Postgres: la versión más reciente.
   - Región: **AWS US East (N. Virginia)**, la misma que usaremos en Render, para que estén cerca.
3. En **Connect**, desactive *Connection pooling* y copie la **cadena de conexión**. Se ve así:
   `postgresql://neondb_owner:XXXX@ep-algo.us-east-1.aws.neon.tech/neondb?sslmode=require`
   Esa es la conexión del **dueño** de la base. Guárdela por ahora en un lugar privado, como el Bloc de notas
   sin guardar el archivo.

## Paso 2. Inventar dos claves (en su computador)

Ejecute esto en PowerShell, desde la carpeta del proyecto. Imprime dos claves al azar:

```powershell
.venv\Scripts\python.exe -c "import secrets; print('SECRET_KEY:', secrets.token_hex(32)); print('Clave app:', secrets.token_urlsafe(18))"
```

- `SECRET_KEY` firma las sesiones.
- `Clave app` será la contraseña del rol `financia_v2_app`, con el que se conecta la aplicación (D-15: sin
  permiso para borrar).

## Paso 3. Armar las dos conexiones

| Variable | Valor |
|---|---|
| `DATABASE_URL_MIGRACIONES` | La cadena de Neon, **tal cual** |
| `DATABASE_URL` | La misma cadena, cambiando `neondb_owner:XXXX` por `financia_v2_app:<Clave app>` |

Ejemplo de `DATABASE_URL`:
`postgresql://financia_v2_app:<Clave app>@ep-algo.us-east-1.aws.neon.tech/neondb?sslmode=require`

No cree el rol `financia_v2_app` en la página de Neon: lo crea solo `scripts/preparar_servidor.py`, por
SQL. Los roles creados en la página reciben permiso para borrar en todas las tablas.

## Paso 4. Crear el servicio en Render

1. Entre a <https://render.com> y regístrese con su cuenta de GitHub.
2. Elija **New → Web Service** y conecte el repositorio `FINANCIA-PLUS-V2`.
3. Llene así:

| Campo | Valor |
|---|---|
| Name | `financia-plus` (será parte de la dirección) |
| Region | **Virginia (US East)** |
| Branch | `main` |
| Runtime | Python 3 |
| Build Command | `pip install -r requirements.txt && npm --prefix frontend ci && npm --prefix frontend run build` |
| Start Command | `python scripts/preparar_servidor.py && gunicorn --bind 0.0.0.0:$PORT "app:create_app()"` |
| Instance Type | **Free** |

4. En **Environment Variables** agregue:

| Nombre | Valor |
|---|---|
| `SECRET_KEY` | la del paso 2 |
| `DATABASE_URL` | la del paso 3 |
| `DATABASE_URL_MIGRACIONES` | la del paso 3 |
| `PRODUCCION` | `1` (la cookie de sesión solo viaja por HTTPS) |
| `PYTHON_VERSION` | `3.13.2` (la misma de su computador) |

5. En **Advanced → Health Check Path** escriba `/api/salud`.
6. Presione **Create Web Service**. La primera vez tarda unos minutos.
   - En el *build* instala Python y Node y compila la interfaz.
   - Al arrancar, `preparar_servidor.py` crea el rol y aplica las migraciones 0001 a 0014.

## Paso 5. Probar

Abra la dirección que muestra Render, cree una cuenta y registre un movimiento.

Si algo falla, abra **Logs** en Render y copie aquí **solo el mensaje de error**. Revise que no tenga
claves antes de pegarlo.

---

## Paso 6. Correos para recuperar la contraseña (D-42)

Sin esto, la aplicación funciona, pero «¿Olvidó su contraseña?» no envía nada.

Los correos salen por **Brevo** (gratis, 300 al día). El plan gratis de Render bloquea el envío por SMTP
(Gmail directo), pero no la API web de Brevo.

1. Cree una cuenta gratis en **brevo.com**.
2. Confirme su Gmail como remitente: menú de su cuenta → **Senders, Domains & Dedicated IPs** → **Senders** →
   **Add a sender**. Brevo le envía un correo: ábralo y confírmelo.
3. Cree la clave: menú de su cuenta → **SMTP & API** → pestaña **API Keys** → **Generate a new API key**,
   con el nombre `FinanciaPlus`. Cópiela (empieza por `xkeysib-`). No la pegue en ningún chat.
4. En Render → su servicio → **Environment**, deje o agregue:

| Nombre | Valor |
|---|---|
| `CORREO_USUARIO` | el Gmail que confirmó en Brevo |
| `BREVO_CLAVE_API` | la clave de Brevo |
| `URL_PUBLICA` | `https://financia-plus-v2.onrender.com` (sin `/` al final) |

5. Guarde. Render se reinicia solo. Pruebe «¿Olvidó su contraseña?» y busque en **Logs** la línea
   «Recuperación:»: dice si el enlace se envió o qué falló.

---

## Después: cómo se actualiza

```
Cambio en su computador → pruebas → «commit y push» → Render ve el push y se actualiza solo (2 a 5 minutos)
```

- Si el cambio trae una **migración nueva**, se aplica sola al arrancar.
- Antes de una migración, haga una copia de seguridad en Neon: **Branches → Create branch**. Una rama es una
  copia instantánea de la base.
- Si un cambio sale mal, en Render: **Events → Rollback** vuelve a la versión anterior.
