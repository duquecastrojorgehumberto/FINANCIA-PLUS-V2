# Decisiones de arquitectura — FINANCIA+ versión 1

Cada decisión dice qué se decidió, por qué, qué alternativa se descartó y qué consecuencia
trae. **Todas las decisiones están confirmadas por el estudiante (17 de noviembre de 2026).** Las que
nacieron como propuesta llevan la nota "Confirmada". Ya no hay decisiones abiertas.

## Índice

| # | Decisión | Estado |
| --- | --- | --- |
| D-01 | Seis tablas; nada para funcionalidades futuras | Tomada |
| D-02 | Propiedad con claves foráneas compuestas | Tomada |
| D-03 | Un solo `movimiento` con cinco tipos | Tomada |
| D-04 | La transferencia es una sola fila | Tomada |
| D-05 | El cargo de una transferencia es un EGRESO enlazado | Tomada |
| D-06 | Una sola categoría por movimiento | Tomada |
| D-07 | Tipo de categoría = tipo de movimiento, con una FK | Tomada |
| D-08 | Meta = bolsillo con monto objetivo (sin tabla de metas) | Tomada |
| D-09 | Valor del bolsillo: historial; el último registro es el valor actual | Tomada |
| D-10 | Bolsillos sin relación con cuentas ni movimientos | Tomada |
| D-11 | Saldos y demás datos derivados se calculan | Tomada |
| D-12 | Ajuste de saldo como movimiento propio, calculado por el sistema | Confirmada |
| D-13 | Categorías de dos niveles y padre inmutable | Confirmada |
| D-14 | Cero triggers; reglas de varios pasos en servicios con transacción | Tomada |
| D-15 | Borrado lógico reforzado con permisos del rol | Confirmada |
| D-16 | Tipo de cuenta como CHECK, sin tabla de catálogo | Confirmada |
| D-17 | Correcciones en sitio, sin historial de versiones | Confirmada |
| D-18 | Flask como API JSON + psycopg + SQL a mano | Confirmada (cambiada el 21/11/2026) |
| D-19 | Migraciones: archivos SQL numerados y un script propio | Confirmada |
| D-20 | Una cuenta solo se archiva con saldo 0; un bolsillo se archiva con cualquier valor | Tomada |
| D-21 | POO por capas e interfaz React + Vite + TypeScript separada | Confirmada |
| **Versión 2** | *(confirmadas por el estudiante el 13/12/2026; ver la sección «Versión 2» al final)* | |
| D-22 | Planes de distribución por usuario, creados desde plantillas | Tomada (etapa 1) |
| D-23 | Porciones con naturaleza NECESIDAD, OCIO o RESERVA; suman 100 %; un solo plan en uso | Tomada (etapa 1) |
| D-24 | Categorías de ingreso marcadas «repartir»; sin excepciones por ingreso | Reabierta por D-30 (14/12/2026) |
| D-25 | El reparto queda ligado al ingreso (reabre D-10 y amplía RN-42) | Tomada (etapa 2) |
| D-26 | Ingresos no repartidos = plata libre, que se puede pasar a mano a bolsillos | Tomada (etapa 2) |
| D-27 | Categorías de egreso con naturaleza NECESIDAD, OCIO o NINGUNA | Tomada (etapa 3) |
| D-28 | Límite de ocio por porcentaje, bolsillo Gustos y aviso al 80 % | Tomada (etapa 3) |
| D-29 | Subbolsillos, traslados entre bolsillos y bolsillo con monto fijo | Tomada (etapa 4) |
| D-30 | «Aplicar mi plan» se elige en cada ingreso; la categoría solo lo sugiere (reabre D-24) | Tomada (14/12/2026) |
| D-31 | En los formularios, la subcategoría es obligatoria si la principal tiene; «Sueldo» pasa a «Sueldo mensual» | Tomada (14/12/2026) |
| D-32 | «Agregar dinero» a un bolsillo dice de dónde sale: sin asignar, para vivir o para disfrutar (amplía D-26) | Tomada (14/12/2026) |
| D-33 | El bolsillo «Gustos» pasa a llamarse «Me lo gané»: recompensa con celebración, racha y meta (amplía D-28) | Tomada (14/12/2026) |
| D-34 | El impuesto «por mil» de una transferencia se calcula (4 por defecto, tasa editable) (reabre RN-36) | Tomada (14/12/2026) |
| D-35 | Un gasto se paga con un bolsillo: el bolsillo baja y el gasto no cuenta en el presupuesto del mes (migración 0012; amplía D-10) | Tomada (15/12/2026) |
| D-36 | Categorías por defecto: Salud, Educación y Ropa en «No cuenta»; «Cuidado personal» aparte; «Gastos grandes» es el de imprevistos (migración 0013) | Tomada (15/12/2026) |
| D-37 | Al crear una categoría de egreso se elige su marca, con una guía de cuándo usar cada una | Tomada (15/12/2026) |
| D-38 | «No cuenta» pasa a llamarse «Bolsillo»; las categorías del gasto se agrupan en Necesidad, Ocio y Bolsillo, y el bolsillo solo se pide en ese grupo (cambia D-35) | Tomada (15/12/2026) |
| D-39 | Una categoría de «Ahorro» (antes «Bolsillo») dice con qué bolsillo se paga; varias pueden ir al mismo bolsillo, y al registrar el gasto ese bolsillo viene elegido (migración 0014; cambia el nombre de D-38) | Tomada (15/12/2026) |
| D-40 | Una cuenta nueva viene lista: cuenta «Efectivo», plan 50/30/20 en uso con su bolsillo «Ahorro», «Salario» para repartir y categorías de Ahorro unidas a ese bolsillo; nuevas «Comidas fuera» (Ocio) y «Deudas y créditos» (sin migración) | Tomada (15/12/2026) |
| D-41 | Borrar la cuenta: la función `borrar_usuario` (SECURITY DEFINER) borra todo lo de un usuario; el rol de la app solo puede llamarla y sigue sin DELETE (excepción controlada a D-15; migración 0015). Política de privacidad pública | Tomada (18/12/2026) |
| D-42 | Recuperar la contraseña: enlace de un solo uso que vence en 1 hora, guardado solo como hash SHA-256 (tabla `recuperacion_clave`, migración 0016); se envía por la API de Brevo; máximo 3 por hora | Tomada (18/12/2026) |
| D-43 | Sesión con token para la app de Android: «X-Cliente: app» al entrar devuelve un token (90 días, solo su hash en `sesion_token`, migración 0017) que se envía como `Authorization: Bearer`; CORS solo para los orígenes de Capacitor y sin cookies; la web sigue con la cookie | Tomada (18/12/2026) |

---

## D-01. Seis tablas; nada para funcionalidades futuras
**Decisión.** `usuario`, `cuenta`, `categoria`, `movimiento`, `bolsillo`, `bolsillo_valor`.
**Por qué.** El enunciado prohíbe tablas vacías "por si acaso". Cada tabla responde a un requisito de la versión 1.
**Descartado.** Conservar las 26 tablas del diseño anterior, o dejar creadas las de facturas y Gmail.
**Consecuencia.** Lo aplazado llegará con migraciones nuevas. No se necesitan tablas de preferencias (no hay alertas configurables) ni de catálogos.

## D-02. Propiedad con claves foráneas compuestas
**Decisión.** Toda tabla hija lleva `id_usuario`, declara `UNIQUE (id_usuario, id_x)` y las FK apuntan a esa pareja.
**Por qué.** Es la única forma **declarativa** de impedir que un registro de un usuario se enlace con uno de otro. Con una FK simple (`id_cuenta`), un error del backend podría guardar un movimiento de U1 en una cuenta de U2 y la base lo aceptaría.
**Descartado.** Confiar solo en el filtro del backend; usar triggers de validación.
**Consecuencia.** `id_usuario` se repite en las tablas hijas (redundancia controlada: la FK garantiza que coincide). Es lo más valioso que se conserva del diseño anterior.

## D-03. Un solo `movimiento` con cinco tipos
**Decisión.** INGRESO, EGRESO, TRANSFERENCIA, AJUSTE_AUMENTO y AJUSTE_DISMINUCION viven en una tabla, con la columna `tipo` y un CHECK que indica qué columnas usa cada uno.
**Por qué.** El historial y el saldo de una cuenta salen de una sola consulta. Los cinco tipos comparten casi todas sus columnas.
**Descartado.** Una tabla por tipo (obliga a `UNION` en cada consulta de saldo e historial).
**Consecuencia.** Tres columnas admiten NULL según el tipo; el CHECK de forma evita combinaciones inválidas.

## D-04. La transferencia es una sola fila
**Decisión.** Una transferencia es una fila con `id_cuenta` (origen) e `id_cuenta_destino`.
**Por qué.** El enunciado exige que nunca quede registrada solo una de sus dos partes. Con una fila, eso es **imposible por construcción**: no hay dos partes que guardar.
**Descartado.** Dos filas enlazadas (una salida y una entrada): exige transacción, un identificador de pareja y validar que los montos coincidan.
**Consecuencia.** El saldo de una cuenta debe mirar dos columnas (origen y destino).

## D-05. El cargo de una transferencia es un EGRESO enlazado
**Decisión.** Cada cargo (4×1.000, comisión) es una fila EGRESO normal, con su categoría, y la columna `id_transferencia` apunta a la transferencia. La FK incluye `id_cuenta`, de modo que el cargo sale obligatoriamente de la cuenta de origen.
**Por qué.** El enunciado pide que el cargo "se contabilice como un egreso independiente" con trazabilidad. Al ser un EGRESO de verdad, aparece solo en saldos, historial y totales por categoría, sin consultas especiales.
**Descartado.**
- Columnas `cargo_monto` y `cargo_categoria` dentro de la transferencia: sería una sola fila, pero todo reporte de gastos tendría que acordarse de sumar esas columnas. Es la clase de detalle que se olvida y produce totales errados. Además limita a un cargo por transferencia.
- Tabla aparte `cargo_transferencia`: una tabla más para guardar lo mismo que ya sabe guardar `movimiento`.
**Consecuencia.** Son dos o más filas, así que la atomicidad depende de una transacción en el servicio (RN-37). Se admiten varios cargos por transferencia.

## D-06. Una sola categoría por movimiento
**Decisión.** `movimiento.id_categoria`; sin tabla de líneas.
**Por qué.** Lo fija el enunciado. Es lo más simple de registrar y de explicar.
**Descartado.** `movimiento_linea` del diseño anterior.
**Consecuencia.** Una compra mixta se registra como dos egresos. La evolución a líneas es una migración sin pérdida de datos (`MODELO_DATOS.md`, sección 7).

## D-07. Tipo de categoría = tipo de movimiento, con una FK
**Decisión.** `FOREIGN KEY (id_usuario, id_categoria, tipo) REFERENCES categoria (id_usuario, id_categoria, tipo)`.
**Por qué.** La columna `tipo` del movimiento participa en la FK; si el movimiento es EGRESO, solo encuentra pareja en una categoría EGRESO. Regla cumplida sin trigger.
**Descartado.** Trigger de validación; validar solo en el backend.
**Consecuencia.** `categoria` necesita la superclave `UNIQUE (id_usuario, id_categoria, tipo)`. En transferencias y ajustes `id_categoria` es NULL y la FK no se evalúa.

## D-08. Meta = bolsillo con monto objetivo
**Decisión.** No hay tabla de metas. Un bolsillo es "con meta" cuando `monto_objetivo` tiene valor.
**Por qué.** La meta no tiene vida propia: solo agrega dos atributos opcionales (monto y fecha objetivo) a un bolsillo. Una tabla aparte obligaría a una relación 1 a 1 y a un JOIN para cada pantalla, sin ganar nada.
**Descartado.** Tabla `meta_ahorro` (diseño anterior); columna `modalidad` (sería un dato derivable que podría contradecir a `monto_objetivo`).
**Consecuencia.** Convertir un bolsillo genérico en meta es llenar un campo.

## D-09. Valor del bolsillo: historial; el último registro es el valor actual
**Decisión.** `bolsillo_valor` guarda cada valor que el usuario escribe. No hay columna de valor actual en `bolsillo`.
**Por qué.** Lo fija el enunciado. Guardar además el valor actual en `bolsillo` sería duplicarlo.
**Descartado.** Aportes y retiros (diseño anterior); columna `valor_actual` + historial.
**Consecuencia.** Leer el valor actual requiere buscar el último registro; el índice `(id_bolsillo, registrado_en DESC, id_bolsillo_valor DESC)` lo hace inmediato. El historial es de solo inserción.

## D-10. Bolsillos sin relación con cuentas ni movimientos
**Decisión.** Ninguna FK une `bolsillo` con `cuenta` o `movimiento`.
**Por qué.** Lo fija el enunciado: la reserva es independiente de dónde esté el dinero; gastar lo reservado son dos acciones separadas.
**Descartado.** El modelo anterior (bolsillo dentro de una cuenta, con movimientos APARTADO y RETIRO).
**Consecuencia.** El disponible se calcula a nivel de usuario, no por cuenta. El total reservado puede superar el saldo total; se avisa y no se bloquea.

## D-11. Saldos y demás datos derivados se calculan
**Decisión.** No se guarda saldo de cuenta, valor actual de bolsillo, total reservado, disponible ni progreso.
**Por qué.** Un dato calculado no puede desincronizarse de sus registros fuente. El volumen de un usuario es pequeño.
**Descartado.** Columna `saldo_actual` actualizada en cada movimiento (exige triggers o disciplina perfecta del backend, y se corrompe con anulaciones y correcciones).
**Consecuencia.** Si algún día el cálculo fuera lento, la solución documentada es un índice o una vista materializada, no un saldo guardado a mano.

## D-12. Ajuste de saldo como movimiento propio, calculado por el sistema *(Confirmada)*
**Decisión.** El usuario indica el saldo real; el sistema registra la diferencia como AJUSTE_AUMENTO o AJUSTE_DISMINUCION, con motivo obligatorio y sin categoría. Los ajustes no cuentan como ingreso ni gasto en los resúmenes.
**Por qué.** El usuario no escribe sobre el saldo (no puede, porque no se guarda): solo puede agregar un registro visible, fechado, explicado y anulable. La historia queda intacta.
**Descartado.**
- Editar el saldo inicial: reescribe el pasado y cambia saldos históricos.
- Registrar el ajuste como INGRESO o EGRESO en una categoría "Ajustes": infla los ingresos o gastos del resumen con dinero que no se ganó ni se gastó en esa fecha.
- Un tipo AJUSTE con monto con signo: rompe la regla "monto siempre mayor que cero".
**Consecuencia.** Dos valores más en el CHECK de `tipo`. Los resúmenes deben mostrar los ajustes aparte.

## D-13. Categorías de dos niveles y padre inmutable *(Confirmada)*
**Decisión.** Categoría y subcategoría, nada más. El padre no cambia después de crear la categoría.
**Por qué.** El enunciado habla de "categorías y subcategorías". Con el padre inmutable no pueden formarse ciclos, así que desaparece el trigger con consulta recursiva del diseño anterior. Con dos niveles, la consolidación es un JOIN sencillo.
**Descartado.** Árbol de profundidad libre con posibilidad de mover ramas (diseño anterior): necesita trigger anticiclos y candados.
**Consecuencia.** El límite de dos niveles lo valida el servicio, no la base. Si más adelante se quieren más niveles, la tabla ya lo soporta (`id_padre` es recursivo): basta quitar la validación y usar una consulta recursiva.

## D-14. Cero triggers
**Decisión.** La versión 1 no tiene triggers ni funciones almacenadas.
**Por qué.** Con el modelo simplificado, todo lo que antes pedía trigger se resolvió de otra forma: restricciones (D-02, D-04, D-07), diseño (D-10, D-11, D-13) o una transacción explícita en el servicio. Para un principiante, la lógica visible en Python se entiende y se depura mejor que la lógica oculta en la base.
**Descartado.** Los 77 triggers del diseño anterior.
**Consecuencia.** Ocho reglas dependen de que el servicio haga bien su trabajo (`MODELO_DATOS.md`, sección 6). Deben tener pruebas. Si alguna resultara frágil, ese es el momento de agregar un trigger, justificado.

## D-15. Borrado lógico reforzado con permisos del rol *(Confirmada)*
**Decisión.** Nada se borra. La aplicación se conecta con un rol sin permiso `DELETE` y sin `UPDATE` sobre `bolsillo_valor`.
**Por qué.** Es una garantía declarativa (un `GRANT`) en lugar de un trigger que rechace el borrado.
**Descartado.** Trigger `prohibir_delete` (diseño anterior); confiar solo en que el backend no borre.
**Consecuencia.** Se necesitan dos roles: uno dueño de las tablas (migraciones) y uno de la aplicación.

## D-16. Tipo de cuenta como CHECK *(Confirmada)*
**Decisión.** `cuenta.tipo` con `CHECK (tipo IN ('EFECTIVO','AHORROS','CORRIENTE','BILLETERA_DIGITAL','OTRA'))`.
**Por qué.** Es una lista corta, fija y sin atributos propios. En el diseño anterior era tabla porque guardaba "es electrónico" para el módulo de renta, que está aplazado.
**Descartado.** Tabla `tipo_cuenta`.
**Consecuencia.** Agregar un tipo es una migración que cambia el CHECK.

## D-17. Correcciones en sitio, sin historial de versiones *(Confirmada)*
**Decisión.** Un movimiento vigente se corrige con UPDATE; solo se registra `actualizado_en`.
**Por qué.** La auditoría avanzada está aplazada. Anular sí deja rastro (la fila se conserva).
**Descartado.** Bitácora de cambios por trigger (diseño anterior).
**Consecuencia.** No se puede saber qué valor tenía un movimiento antes de corregirlo. Aceptado para la versión 1.

## D-18. Flask como API JSON + psycopg + SQL a mano *(Confirmada; cambiada el 21/11/2026)*
**Decisión.** Ver `ARQUITECTURA.md`, sección 2. Flask expone una API JSON bajo `/api/`; ya no renderiza plantillas.
**Por qué.** El curso pide SQL explícito. La interfaz pasó a ser una aplicación React aparte (D-21), así que el servidor responde datos y no HTML.
**Descartado.** ORM (oculta el SQL); plantillas Jinja2 en el servidor (era la propuesta inicial, reemplazada por D-21).
**Consecuencia.** El SQL se escribe y se mantiene a mano en `app/repositorios/`.

## D-19. Migraciones: archivos SQL numerados y un script propio *(Confirmada)*
**Decisión.** `db/migraciones/0001_nombre.sql`, `0002_...`. Un script aplica en orden los que falten y anota cada uno en una tabla de control. Una migración aplicada no se edita: los cambios van en una nueva.
**Por qué.** SQL legible, versionado y explicable. El script cabe en una página.
**Descartado.** Alembic (pensado para SQLAlchemy); ejecutar archivos a mano sin registro.
**Consecuencia.** La tabla de control (`migracion_aplicada`) es infraestructura, no parte del modelo de negocio; por eso no se cuenta entre las seis tablas.

## D-20. Una cuenta solo se archiva con saldo 0
**Decisión.** El servicio rechaza archivar una cuenta cuyo saldo calculado no sea 0. Una cuenta archivada no recibe movimientos, y sus movimientos no se corrigen, anulan ni reactivan mientras siga archivada. Los bolsillos, en cambio, se archivan con cualquier valor y dejan de sumar en el total reservado.
**Por qué.** Decisión del estudiante. Evita que desaparezca dinero del saldo total al archivar: si la cuenta tenía saldo, primero se transfiere o se ajusta, y eso queda en el historial. Un bolsillo es solo una reserva virtual; archivarlo no hace desaparecer dinero, lo libera.
**Descartado.** Archivar con saldo y excluirlo del total (la propuesta inicial): el saldo total bajaría sin ningún movimiento que lo explique.
**Consecuencia.** La regla la valida el servicio dentro de una transacción que bloquea la fila de la cuenta (igual que el ajuste de saldo), para que no entre un movimiento entre el cálculo y el archivado. La base no la garantiza: el saldo es un dato calculado y no puede ir en un CHECK.

## D-21. POO por capas e interfaz React separada *(Confirmada el 21/11/2026)*
**Decisión.** El servidor se programa con orientación a objetos: entidades (`dataclasses`), repositorios y servicios como clases; las rutas siguen siendo funciones de Flask. La interfaz es una aplicación React + Vite + TypeScript en `frontend/` que consume la API JSON.
**Por qué.** La parte de POO se evalúa en otra asignatura y la interfaz en otra. Con capas, la base, los repositorios y los servicios no dependen de la interfaz.
**Descartado.** Funciones sueltas por módulo (propuesta inicial); herencia para los tipos de movimiento (la tabla es una sola, con `tipo`); plantillas Jinja2.
**Consecuencia.** Sesión por cookie con interfaz y API en el mismo origen (proxy de Vite en desarrollo); protección CSRF por JSON obligatorio y encabezado propio (`ARQUITECTURA.md`, sección 6). Requiere Python 3.11 o superior (`enum.StrEnum`).

---

# Versión 2: distribución automática del ingreso

Decisiones conversadas y confirmadas por el estudiante el 13/12/2026. Cada etapa llega con su propia
migración (`0003` en adelante). Las de etapas futuras quedan tomadas, pero todavía no están implementadas.

## D-22. Planes de distribución por usuario, creados desde plantillas *(etapa 1, migración 0003)*
**Decisión.** Tabla `plan_distribucion`: cada usuario tiene sus planes. La aplicación trae cinco plantillas
(en Python, como las categorías por defecto): 6 jarras de Eker (plan base recomendado), 50/30/20 de Warren,
70/20/10, gasto consciente de Sethi y «Págate a ti primero». Un plan personalizado se arma partiendo de una
plantilla y cambiando sus porcentajes.
**Por qué.** Igual que las categorías (RN-26): cada usuario edita su copia sin afectar a nadie.
**Descartado.** Una tabla global de plantillas (no pertenecería a ningún usuario y rompería D-02); un plan
personalizado que empiece en blanco.
**Consecuencia.** Valores de las plantillas: 6 jarras 55/10/10/10/10/5; 50/30/20; 70/20/10 (el último 10 %
va a inversión, porque la aplicación no maneja deudas); Sethi 55/10/10/25; Págate a ti primero 10/90.

## D-23. Porciones con naturaleza; suman 100 %; un solo plan en uso *(etapa 1, migración 0003)*
**Decisión.** Tabla `plan_porcion`: nombre, porcentaje y naturaleza: `NECESIDAD` (plata para gastar del mes),
`OCIO` (plata para gastar, con límite) o `RESERVA` (plata guardada en un bolsillo). Los porcentajes de las
porciones activas suman exactamente 100 %. Un índice único parcial asegura que el usuario tenga como máximo
un plan **en uso**. Si las porciones de necesidad pasan del 55 %, el plan muestra un aviso, sin bloquear.
**Por qué.** Repartir el 100 % no significa sacar la plata de las cuentas: necesidad y ocio siguen en el
disponible como límites; solo la reserva se guarda.
**Descartado.** Validar la suma con un trigger (D-14): la valida el servicio dentro de la transacción.
**Consecuencia.** Nada se borra: una porción quitada queda con `activa = false`. La naturaleza de una porción
no cambia después de creada (para cambiarla, se quita y se agrega otra).

## D-24. Categorías de ingreso marcadas «repartir» *(etapa 2)*
**Decisión.** Cada categoría de ingreso tiene una casilla «repartir». Lo que entre en una categoría marcada
se reparte solo, con el plan en uso, sin excepciones por ingreso. Las subcategorías heredan la marca.
**Descartado.** Una casilla «no repartir este ingreso»: si una nómina trae un reembolso, se registran dos
ingresos (Salario y Reembolsos).
**Cómo quedó (migración 0004).** Columna `categoria.se_reparte`; solo se marca una categoría raíz de ingreso
(lo revisa un CHECK). Marcar o desmarcar no cambia los ingresos ya registrados: la marca se consulta cuando
el ingreso se registra o cambia.

## D-25. El reparto queda ligado al ingreso *(etapa 2; reabre D-10 y amplía RN-42)*
**Decisión.** Una tabla de reparto guarda, por cada ingreso repartido, cuánto recibió cada porción y cada
bolsillo, con el porcentaje copiado. El valor de los bolsillos sigue en `bolsillo_valor`: el reparto agrega
un registro (aporte automático), además de la edición a mano de RN-42.
- Anular el ingreso (o pasarlo a una categoría que no se reparte) quita de cada bolsillo lo que recibió.
  Si el bolsillo tiene menos, queda en 0 y se muestra un aviso con lo que faltó; nunca queda negativo.
- Reactivarlo (o pasarlo a una categoría que se reparte) lo reparte otra vez.
- Corregir el monto ajusta los bolsillos solo por la diferencia.
- Se reparte en pesos enteros; lo que sobre va a la porción más grande.
**Por qué.** Sin el enlace no se puede deshacer el reparto al anular.
**Descartado.** Dejar el bolsillo negativo (confunde los totales); bloquear la anulación.
**Cómo quedó (migración 0004).** Tabla `reparto` (una fila por porción de cada ingreso, con el porcentaje y
el bolsillo copiados) y columna `plan_porcion.id_bolsillo`. Al usar un plan, cada porción de reserva sin
bolsillo se enlaza con el bolsillo activo de su mismo nombre, o se crea; en «Editar plan» se elige otro.
Un solo método, `RepartoServicio.sincronizar`, deja el reparto como debe estar (ingreso vigente y categoría
marcada → cuenta; si no → 0) y mueve en cada bolsillo solo la diferencia. Va dentro de la transacción del
movimiento: si un bolsillo está archivado, no se guarda ni el ingreso ni el reparto. Un ingreso reactivado o
corregido usa los porcentajes con que se repartió la primera vez. Sin plan en uso, el ingreso no se reparte
y se avisa.

## D-26. Plata libre *(etapa 2)*
**Decisión.** Lo que entra en categorías que no se reparten (regalos, reembolsos) es plata libre dentro del
disponible. Al registrarla, el usuario puede pasar a mano la parte que quiera a uno o varios bolsillos.
**Cómo quedó.** Botón «Agregar plata» en cada bolsillo (`POST /api/bolsillos/<id>/aportar`): suma el monto
al valor actual con un registro más en el historial. Se puede usar en cualquier momento, no solo al registrar.

## D-27. Categorías de egreso con naturaleza *(etapa 3)*
**Decisión.** Cada categoría de egreso es `NECESIDAD`, `OCIO` o `NINGUNA` (no cuenta en ningún límite; por
ejemplo, ropa pagada con lo ahorrado en un bolsillo). Por defecto, «Entretenimiento» es ocio; el usuario
puede crearle subcategorías (Café, Rumba...), que heredan la naturaleza.
**Descartado.** Un campo «pagado con el bolsillo X» en el egreso: el bolsillo se sigue bajando a mano (RN-47
se mantiene).
**Cómo quedó (migración 0005).** Columna `categoria.naturaleza`, obligatoria solo en las raíces de egreso (un
CHECK); una categoría de egreso nueva empieza como NECESIDAD. En la interfaz, NINGUNA se muestra «No cuenta».

## D-28. Límite de ocio, bolsillo Gustos y aviso *(etapa 3)*
**Decisión.** Límite de ocio del mes = porcentaje de ocio del plan × ingresos repartidos del mes (crece si se
gana más). Lo que sobra al cerrar el mes pasa al bolsillo **Gustos**. Si se pasa, el exceso se cubre primero
con Gustos y lo que falte se resta del límite del mes siguiente. Aviso al llegar al 80 % del límite.
**Descartado.** Límite fijo en pesos; racha de meses sin pasarse (complica mucho y aporta poco).
**Cómo quedó (migraciones 0005 y 0006).** El ocio del mes es lo que recibieron las porciones de OCIO de los
ingresos repartidos del mes (tabla `reparto`). Tabla `cierre_ocio`: una fila por mes cerrado, que no se cambia
(el rol de la aplicación solo tiene SELECT e INSERT). No hay un proceso a medianoche: los meses que ya
terminaron se cierran, en orden, la primera vez que se consulta el Resumen después (`GET /api/distribucion`).
Se empieza en el mes del primer ingreso repartido. Si se corrige un movimiento de un mes ya cerrado, el cierre
no cambia. Gustos es el bolsillo activo llamado «Gustos»; se crea solo cuando sobra algo.

## D-29. Subbolsillos, traslados y monto fijo *(etapa 4)*
**Decisión.** Un bolsillo puede tener subbolsillos (dos niveles, como las categorías); su valor es la suma de
los hijos. Con porcentajes, lo que llega se reparte solo entre ellos; sin porcentajes, se queda en el padre.
El usuario puede pasar plata a mano entre bolsillos. Una porción de necesidad puede apartar un monto fijo al
mes en un bolsillo (fondo de amortización; ejemplo: Moto, $1.500.000 al año = $125.000 al mes).

**Cómo quedó (migración 0007).** Columnas nuevas en `bolsillo`: `id_padre` (FK de dueño, D-02), `porcentaje`
(solo en subbolsillos) y `aporte_mensual`. El servicio exige los dos niveles; no se cambia el padre después de
crear. Cada bolsillo guarda en `bolsillo_valor` solo su valor **propio**; el padre muestra además la suma de
sus hijos activos (`valor_total`), y el total reservado del Resumen no cuenta nada dos veces. Los porcentajes
se definen todos a la vez en el padre (`PUT /api/bolsillos/<id>/porcentajes`, deben sumar 100) o se quitan;
mientras existan no se agrega, archiva ni reactiva un hijo. Toda la plata que llega a un bolsillo (reparto
de un ingreso, «Agregar plata», traslado, Gustos, aporte mensual) pasa por `PlataBolsillos.mover`: con
porcentajes se reparte entre los hijos en pesos enteros (lo que sobra va al de mayor porcentaje). Al anular
un ingreso se resta con los porcentajes actuales; cada hijo queda en 0 como mínimo, con aviso.
Traslado: `POST /api/bolsillos/<id>/trasladar`, sale del valor propio del origen. El monto fijo quedó en el
**bolsillo** (no en la porción): durante el mes se descuenta de «queda para gastar (necesidades)», y al
cerrar el mes pasa al bolsillo (tabla `cierre_aporte`, una fila por bolsillo y mes). Si lo repartido a
necesidades no alcanza, recibe lo que haya, en el orden en que se crearon los bolsillos.

## D-30. «Aplicar mi plan» en cada ingreso *(reabre D-24, 14/12/2026)*
**Decisión.** El estudiante pidió reabrir D-24: no se entendía a qué ingresos se aplicaba el plan, y no había
forma de repartir, por ejemplo, un regalo sin marcar todos los regalos. Ahora cada ingreso tiene la casilla
«Aplicar mi plan de distribución», que se elige al registrarlo o corregirlo. La marca «Repartir» de la
categoría se conserva, pero solo dice cómo viene marcada la casilla (la sugerencia). Un bombillo 💡 junto a
la casilla explica con qué plan y porcentajes se va a repartir.
**Descartado.** Quitar la marca de las categorías: sin ella habría que marcar la casilla en cada sueldo.
**Cómo quedó (migración 0008).** Columna `movimiento.aplicar_plan` (boolean, false por defecto); un CHECK
impide marcarla en algo que no sea un INGRESO. Cada ingreso que ya existía recibió la marca de su categoría
(o de su raíz): justo la regla con la que se volvía a repartir antes, así que nada cambia para lo guardado, y
los repartos ya hechos no se tocaron. La regla del reparto es ahora «vigente y `aplicar_plan`»
(`RepartoServicio.sincronizar`). En la API `aplicar_plan` es opcional: sin enviarlo, al registrar (o al
cambiar de categoría) se usa la marca de la categoría, y al corregir sin cambiar de categoría se conserva la
que tenía. Desmarcar una categoría no toca los ingresos guardados.

## D-31. Subcategoría obligatoria en los formularios y «Sueldo mensual» *(14/12/2026)*
**Decisión.** El estudiante pidió aclarar la elección de la categoría: con «Salario» aparecían «Ninguna, solo
«Salario»» y «Sueldo», y no se distinguían (salario y sueldo parecen sinónimos). Ahora, en los formularios
(movimientos y cargos de transferencias), si la categoría principal tiene subcategorías hay que elegir una:
la lista empieza en «Elija una subcategoría» y el navegador no deja guardar sin ella. Aplica a todas las
categorías con subcategorías, no solo a Salario. Además, la subcategoría por defecto «Sueldo» se llama ahora
«Sueldo mensual».
**Lo que no cambia.** La API sigue aceptando la principal sola (RN-27); la regla es solo de la interfaz. Un
movimiento o cargo guardado antes en la principal muestra, al corregirlo, la opción «Solo «Salario» (como
estaba)». Los filtros del historial siguen ofreciendo «Todas las de «Salario»».
**Descartado.** Quitar «Ninguna» solo en Salario y dejar «Sueldo mensual» elegida: sería una regla especial
para una categoría y las demás seguirían con la misma confusión.
**Cómo quedó (migración 0009).** Cambia el nombre «Sueldo» a «Sueldo mensual» en las subcategorías de la
raíz de ingreso «Salario» que todavía se llamaban así (si el usuario la renombró, no se toca). Los
movimientos no cambian: apuntan al id de la categoría. También cambiaron las categorías por defecto de los
usuarios nuevos (`app/servicios/categorias_por_defecto.py`) y la semilla de datos de prueba.

## D-32. «Agregar dinero» dice de dónde sale *(14/12/2026; amplía D-26)*
**Problema.** «Agregar dinero» solo subía el valor del bolsillo. El dinero salía de «lo libre» sin decir de
dónde, y si se agregaba más de lo que había sin destino, el «otro dinero libre» de Inicio quedaba en negativo
y no se sabía de qué presupuesto había salido.
**Decisión.** Como en el método de sobres (cada peso tiene un trabajo; si un sobre recibe más, otro recibe
menos), al agregar dinero se elige el origen:
- **Dinero sin asignar:** lo libre que no es del presupuesto del mes ni de un bolsillo
  (libre − lo que queda para vivir − lo que queda para disfrutar). No se puede tomar más de lo que hay.
- **Para vivir** o **Para disfrutar** de este mes: ese presupuesto baja en esa cantidad. Tampoco más de lo que queda.
- Para sacarlo de otro bolsillo ya existe «Pasar a otro bolsillo» (D-29).
**Cómo quedó (migración 0010).** Tabla `aporte_presupuesto` (mes, naturaleza NECESIDAD u OCIO, bolsillo,
monto), solo SELECT e INSERT para la aplicación. Lo tomado se resta de lo que queda para vivir y del límite
de ocio del mes; por eso, al cerrar el mes, no va a Gustos. `POST /api/bolsillos/<id>/aportar` exige
`origen`; `GET /api/distribucion` devuelve `sin_asignar`. En Inicio, «Otro dinero libre» se llama
«Sin asignar». «Cambiar valor» sigue igual: es para corregir el valor a mano.
**Datos de antes de esta regla.** Si «Sin asignar» quedó en negativo (se agregó más de lo que había), la
aplicación no adivina de dónde salió. En Inicio, el botón «Corregir» deja decirlo: salió de «Para vivir» o
de «Para disfrutar» de este mes (se anota en `aporte_presupuesto` contra el bolsillo que lo recibió; el
bolsillo no cambia) o se devuelve desde un bolsillo. Nunca más de lo que falta
(`POST /api/distribucion/corregir-sin-asignar`). No necesitó otra migración.

## D-33. «Me lo gané» en vez de «Gustos» *(14/12/2026; amplía D-28)*
**Problema.** Lo que sobra del ocio iba a un bolsillo «Gustos» que no decía por qué existe. El riesgo es que
el usuario sienta que «lo que no gastó este mes lo gasta el siguiente» y no gane nada por controlar el ocio
(por ejemplo, si el ocio incluye malos hábitos).
**Decisión.** Presentarlo como una **recompensa**: el bolsillo se llama «Me lo gané» y es para un gusto
grande que de verdad quiere (unas vacaciones, una bicicleta). Ver el progreso hacia algo deseado refuerza el
hábito más que «no gastar». En Inicio se muestra:
- lo que ganó el mes pasado («¡En noviembre se ganó $ 150.000 por controlar su ocio!»), o lo que cubrió si se pasó;
- la racha: meses cerrados seguidos en que sobró ocio;
- su meta con barra de progreso, o una invitación a ponerle una.
**Cómo quedó (migración 0011).** Renombra los bolsillos activos «Gustos» a «Me lo gané» (si el usuario no
tiene ya uno con ese nombre) y cambia la descripción que puso la aplicación. Las reglas de D-28 no cambian.
Las columnas `cierre_ocio.sobrante_a_gustos` y el campo `gustos` de la API conservan su nombre; la API
agrega `me_lo_gane` (valor, meta, progreso, ganado y cubierto el mes anterior, racha).

## D-34. El 4 × 1000 se calcula *(14/12/2026; reabre RN-36)*
**Problema.** RN-36 decía que el usuario escribe el valor real de cada cargo y que el sistema no calcula
tarifas. Para el 4 × 1000 eso obligaba a sacar la calculadora o a buscar el cobro en la app del banco.
**Decisión (pedida por el estudiante).** En «Nueva transferencia», la casilla «Me cobraron un impuesto por
mil» agrega ese cargo con su valor calculado: monto × tasa / 1000, redondeado al peso (la mitad sube). La tasa
es 4 por defecto y se puede cambiar (otro banco u otro país, hasta 2 decimales). La categoría por defecto es
«Impuestos y comisiones › 4×1.000» y se puede cambiar. Los demás cargos se siguen escribiendo a mano.
**Cómo quedó.** Solo en la interfaz (`frontend/src/util/impuestoPorMil.ts`, en centavos con BigInt). La API
no cambia: recibe el cargo como cualquier otro, con la descripción «4 por mil». No necesitó migración.

## D-35. Pagar un gasto con un bolsillo *(15/12/2026; migración 0012)*
**Problema.** Si el estudiante pagaba la matrícula con lo ahorrado en el bolsillo Educación, tenía que
registrar el gasto y después bajar el bolsillo a mano con «Cambiar valor». Si lo olvidaba, el bolsillo
seguía mostrando el dinero ya gastado; y si la categoría era «Necesidad», el gasto se descontaba también de
«Para vivir»: contaba dos veces.
**Decisión (pedida por el estudiante).** El formulario del egreso pregunta «¿De dónde sale este dinero?»:
«De mi presupuesto del mes» (como antes) o «De un bolsillo». Con un bolsillo:
* En la misma transacción se registra el gasto y el bolsillo baja en el monto (su valor propio, como
  «Pasar a otro bolsillo»). No se saca más de lo que tiene.
* El gasto no cuenta en «Para vivir» ni en «Para disfrutar» (`gastado_por_naturaleza` excluye
  `id_bolsillo IS NOT NULL`). Sí sale de la cuenta y sí aparece en Análisis: es un gasto real.
* Anular el gasto devuelve el dinero al bolsillo; reactivarlo lo vuelve a sacar.
* Al corregir no se cambian el bolsillo ni el monto (sí la fecha, la cuenta, la categoría y la
  descripción). Si se equivocó, se anula y se registra de nuevo: así nunca quedan descuadrados.
* Al elegir una categoría «No cuenta», la interfaz sugiere «De un bolsillo» (se puede cambiar).
**Base de datos.** `movimiento.id_bolsillo` (opcional) con FK de propiedad a `bolsillo` y el CHECK
`ck_movimiento_bolsillo`: solo un EGRESO que no es cargo de una transferencia. Los movimientos que ya
existían quedan en NULL: cuentan igual que antes.
**Relación con D-10.** D-10 decía que no hay ninguna FK entre bolsillos y cuentas o movimientos. Esta es la
única excepción: el gasto guarda de qué bolsillo salió. El bolsillo sigue siendo virtual (no está en ninguna
cuenta). `test_bolsillos_no_se_relacionan_con_cuentas_ni_movimientos` ahora admite solo esa FK.

## D-36. Categorías por defecto y bolsillo de imprevistos *(15/12/2026; migración 0013)*
**Problema.** Salud, Educación y «Ropa y cuidado personal» venían como «Necesidad», pero no son gastos fijos
de cada mes. Con las 6 jarras, la educación ya tiene su propia jarra.
**Decisión (del estudiante, revisada con guías del 50/30/20, las 6 jarras y YNAB).** Para los usuarios
nuevos: Salud, Educación y Ropa vienen en «No cuenta» (se pagan con un bolsillo, D-35); «Ropa y cuidado
personal» se separa en «Cuidado personal» (Necesidad: aseo, corte de pelo) y «Ropa». «Impuestos y
comisiones» sigue como Necesidad (cuota de manejo, 4 × 1000, predial). Cada usuario puede cambiar las marcas
en «Categorías». No existe un bolsillo «Imprevistos»: ese papel lo hace «Gastos grandes» (6 jarras), cuya
descripción ahora lo dice. La migración 0013 solo cambia esa descripción si no la escribió el usuario; las
categorías de los usuarios que ya existen no cambian.

## D-37. Elegir la marca al crear una categoría de egreso *(15/12/2026)*
**Problema.** Una categoría de egreso nueva quedaba como «Necesidad» sin preguntar ni explicar.
**Decisión (pedida por el estudiante).** El formulario de nueva categoría de egreso pregunta «¿Qué tipo de
gasto es?» con las tres opciones, cuándo usar cada una y ejemplos. No viene ninguna marcada: hay que elegir.
La API acepta `naturaleza` al crear (solo en una raíz de EGRESO); sin ella sigue siendo NECESIDAD.

## D-38. Tres grupos: Necesidad, Ocio y Bolsillo *(15/12/2026; cambia la interfaz de D-35)*
**Problema.** Con D-35, cada gasto preguntaba «¿De dónde sale este dinero?» además de la categoría: muchas
decisiones para registrar algo sencillo, y la marca «No cuenta» no decía qué era.
**Decisión (pedida por el estudiante).**
* La marca NINGUNA se muestra como **«Bolsillo»** (en la base sigue siendo NINGUNA: no hay migración).
* En el formulario del gasto, la lista de categorías se divide en tres grupos: «Necesidad · sale de «Para
  vivir»», «Ocio · sale de «Para disfrutar»» y «Bolsillo · sale de lo que ahorró».
* Ya no está la pregunta «¿De dónde sale este dinero?». Si la categoría es del grupo Bolsillo, aparece solo
  «¿De qué bolsillo sale?» y es obligatoria; si no tiene bolsillos con dinero, se le dice que agregue dinero
  a uno o elija otra categoría.
* Al corregir un gasto se ofrecen solo las categorías de su mismo grupo (pagado con bolsillo → Bolsillo;
  del presupuesto → Necesidad y Ocio), además de la que ya tiene.
**Lo que se pierde.** Ya no se elige pagar con un bolsillo un gasto de una categoría Necesidad u Ocio. Para
eso se crea la categoría en el grupo Bolsillo (por ejemplo, «Mantenimiento de la moto»). La API no cambió:
sigue aceptando `id_bolsillo` en cualquier egreso.

## D-39. Cada categoría de «Ahorro» dice con qué bolsillo se paga *(15/12/2026; migración 0014; amplía D-35 y D-38)*
**Problema.** Con D-38, el grupo de categorías «Bolsillo» se confundía con los bolsillos de la página
Bolsillos: se creaban categorías que parecían bolsillos con plata, sin relación con los bolsillos del plan
(Educación, Gastos grandes, Libertad financiera, Dar), y en cada gasto había que elegir el bolsillo desde cero.
**Decisión (pedida por el estudiante).**
* El grupo se llama **«Ahorro»** y debajo dice **«Se paga con ahorro»** (en la base sigue siendo NINGUNA).
* Una categoría de Ahorro dice **con qué bolsillo se paga**. Varias categorías pueden ir al mismo bolsillo,
  como en las jarras: Matrícula, Libros y Fotocopias con «Educación»; Vacaciones y la moto con «Gastos grandes».
  No se unió cada categoría a su propio bolsillo, porque eso llenaría el plan de jarras pequeñas.
* Al crear una categoría de Ahorro hay un tercer paso obligatorio: «¿Con qué bolsillo se paga?», con un enlace
  para crear un bolsillo nuevo si no encaja en ninguno. En la tarjeta de la categoría se lee «Se paga con
  «Educación»» y se puede cambiar.
* Al registrar un gasto de esa categoría, ese bolsillo **viene elegido** si tiene dinero; se puede cambiar por
  otro. El gasto guarda el bolsillo que de verdad usó (D-35), así que cambiar el de la categoría no cambia los
  gastos anteriores.
**Cómo quedó (migración 0014).** Columna `categoria.id_bolsillo`, opcional, con FK al bolsillo del mismo usuario
(`fk_categoria_bolsillo`) y `ck_categoria_bolsillo`: solo NINGUNA tiene bolsillo. Las subcategorías heredan el
de su categoría. `POST /api/categorias` exige `id_bolsillo` cuando `naturaleza` es NINGUNA;
`POST /api/categorias/<id>/bolsillo` lo cambia. El bolsillo debe estar activo. Si la categoría deja de ser
NINGUNA, pierde su bolsillo.
**Lo que queda abierto.** Las categorías que ya existían y las que trae una cuenta nueva (Salud, Educación,
Ropa) quedan sin bolsillo, porque todavía no hay bolsillos: se crean al usar un plan. Su tarjeta pide elegirlo
y, mientras tanto, el gasto pide el bolsillo como antes. Si se archiva un bolsillo, sus categorías vuelven a
pedir uno.

## D-40. Una cuenta nueva viene lista para usar *(15/12/2026; sin migración; amplía RN-26 y cierra lo abierto en D-39)*
**Problema.** Al registrarse, el usuario solo recibía categorías: sin cuentas, sin plan y sin bolsillos. Inicio
no mostraba el presupuesto hasta que eligiera un plan, y las categorías de Ahorro (Salud, Educación, Ropa)
quedaban sin bolsillo, con aviso. Para quien empieza era poco ilustrativo.
**Decisión (pedida por el estudiante; la lista la propuso Claude y él la dejó a su criterio).** En la MISMA
transacción del registro, el usuario recibe:
* La cuenta **«Efectivo»** con saldo 0. Los bancos cambian de persona a persona; los crea él.
* El plan **50/30/20** creado y **en uso**. Es el más fácil de entender, y al usarlo se crea el bolsillo
  **«Ahorro»** (su 20 %). Si prefiere otro, como las 6 jarras, lo cambia en Planes.
* **«Salario»** marcado para repartir, así el primer sueldo ya se reparte.
* Las categorías de Ahorro (Salud, Educación, Ropa) unidas al bolsillo «Ahorro» (D-39).
* Dos categorías nuevas: **«Comidas fuera»** (Ocio), con Restaurantes y Domicilios, que salen de Alimentación:
  el mercado es necesidad, pero comer afuera es un gusto; y **«Deudas y créditos»** (Necesidad), con Tarjeta de
  crédito y Préstamos.
* **No** se crean movimientos de ejemplo: se mezclarían con su dinero real.
**Cómo quedó.** `AutenticacionServicio._preparar_cuenta_nueva` usa los mismos servicios de las pantallas
(`CuentaServicio.crear`, `PlanServicio.crear` y `usar`), así se aplican las mismas reglas. Lo que se crea está
en `app/servicios/categorias_por_defecto.py`. No cambia ninguna tabla. Los usuarios que ya existían no cambian.

## D-41. Borrar la cuenta, con una sola puerta controlada *(18/12/2026; migración 0015; excepción controlada a D-15)*
**Problema.** Google Play exige que quien crea una cuenta la pueda borrar desde la app y desde la web, y que
sus datos se borren de verdad: desactivarla no cuenta. Pero D-15 dice que la aplicación nunca borra: su rol
no tiene DELETE.
**Decisión (aprobada por el estudiante).** Se mantiene D-15 y se abre **una sola puerta**:
* La función `borrar_usuario(id)` borra **todo** lo de un usuario y el usuario, en el orden de las claves
  foráneas. Es `SECURITY DEFINER`: corre con los permisos de su dueño, el rol de las migraciones. Tiene
  `search_path` fijo.
* Solo `financia_v2_app` puede ejecutarla (`REVOKE ... FROM PUBLIC`). Ese rol sigue **sin DELETE** sobre las
  tablas: un `DELETE` directo da error (hay una prueba de eso).
* `POST /api/cuenta/borrar {clave}` toma el `id_usuario` de la sesión, **pide la contraseña otra vez**, borra
  y cierra la sesión.
* En la interfaz, «Mi cuenta» (se abre tocando el nombre en el menú) tiene la zona «Borrar mi cuenta»: primero
  se abre con un botón, explica qué se borra y pide la contraseña.
* La página pública `/privacidad` (sin sesión) dice qué datos se guardan, para qué, dónde, los derechos de la
  Ley 1581 de 2012 y cómo borrar la cuenta. Hay enlaces a ella en Iniciar sesión, Registro y Mi cuenta.
**Lo que queda abierto.** Si se agregan anuncios, hay que actualizar la política. (El correo de contacto se
agregó el mismo día, elegido por el estudiante.)

## D-42. Recuperar la contraseña con un enlace por correo *(18/12/2026; migración 0016)*
**Problema.** Quien olvidaba la contraseña perdía todos sus datos: solo se podía cambiar con un script en el
computador del administrador. Con usuarios reales eso no sirve.
**Decisión (aprobada por el estudiante).**
* En «Iniciar sesión», «¿Olvidó su contraseña?» pide el correo. La respuesta es **la misma exista o no** el
  correo: así nadie averigua quién usa la aplicación.
* Si existe, se crea un código al azar (`secrets.token_urlsafe(32)`) y se envía el enlace
  `/restablecer-clave?token=...`. En la base se guarda **solo su hash SHA-256**, como con las contraseñas
  (RN-02).
* El enlace **sirve una sola vez** y **vence en 1 hora**. Al cambiar la contraseña, todos los enlaces
  pendientes de ese usuario dejan de servir. Máximo **3 enlaces por hora** por usuario.
* Los correos salen por la **API web de Brevo** (HTTPS), usando `urllib` de Python, sin dependencias nuevas.
  Es gratis hasta 300 al día. En el computador del estudiante, sin esas variables, el correo se escribe en la
  consola de Flask.
* *Cambio del mismo día:* primero se usó Gmail por SMTP, con una contraseña de aplicación. En Render falló
  con «Network is unreachable», porque el plan gratis bloquea los puertos de SMTP (25, 465 y 587) desde
  septiembre de 2025. La API de Brevo va por el puerto 443, que no está bloqueado.
* Si el envío falla, se registra el error y la respuesta sigue siendo la misma, para no revelar nada.
**Cómo quedó.** Tabla `recuperacion_clave` (el rol de la app tiene SELECT, INSERT y UPDATE, sin DELETE).
`borrar_usuario` (D-41) también borra estas filas. Rutas `POST /api/clave/olvido` y
`POST /api/clave/restablecer`, sin sesión. Variables `CORREO_USUARIO`, `BREVO_CLAVE_API` y `URL_PUBLICA`
(ver `docs/DESPLIEGUE.md`, paso 6).

## D-43. Iniciar sesión con token para la app de Android *(18/12/2026; migración 0017)*
**Problema.** La web usa la cookie de sesión. La app de Android (Capacitor) muestra la misma interfaz, pero
desde otro origen (`https://localhost` dentro del teléfono) y llama a la API en Render. Entre orígenes
distintos las cookies no son confiables: los navegadores las bloquean cada vez más.
**Decisión (aprobada por el estudiante).**
* Al registrarse o iniciar sesión con el encabezado **`X-Cliente: app`**, el servidor **no crea la cookie**:
  responde además `{token}`, un código al azar (`secrets.token_urlsafe(32)`).
* La app lo guarda en el teléfono y lo envía en cada petición: **`Authorization: Bearer <token>`**.
  `@requiere_sesion` acepta la cookie o el token. El `id_usuario` sigue saliendo del servidor (RN-05).
* En la base solo está el **hash SHA-256** (tabla `sesion_token`). El token sirve **90 días**.
* Se **revoca** al cerrar sesión, al cambiar la contraseña con el enlace (D-42) y si el usuario está
  inactivo. Al borrar la cuenta, `borrar_usuario` borra sus filas.
* **CORS** (`app/cors.py`): solo se permiten los orígenes de `ORIGENES_APP`, que por defecto son
  `https://localhost` y `capacitor://localhost`, y **sin cookies** (sin `Allow-Credentials`). Así otro sitio no
  puede usar la cookie de nadie y la protección CSRF de la web sigue igual.
* Interfaz: si al compilar existe `VITE_API_URL` («modo app»), `api/cliente.ts` llama a esa dirección, envía
  `X-Cliente: app` y el token, y lo borra al recibir 401. En la web no existe y todo funciona como antes.
**Por qué no JWT.** Un token al azar guardado en la base es más simple de entender y se puede revocar al
instante. Un JWT no se puede anular antes de que venza sin guardar algo en la base de todas formas.
