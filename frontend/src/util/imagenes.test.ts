// Pruebas de qué dibujo le toca a cada categoría (v2, diseño móvil): npm test
import { describe, expect, it } from "vitest";

import { imagenDeCategoria, imagenDeMovimiento } from "./imagenes";

describe("imagenDeCategoria", () => {
  // Todas las de app/servicios/categorias_por_defecto.py, menos «Otros…» (usan la general).
  it.each([
    ["Salario", "salario"], ["Sueldo mensual", "salario"], ["Primas y bonificaciones", "salario"],
    ["Trabajo independiente", "independiente"], ["Rendimientos", "rendimiento"], ["Regalos", "regalo"],
    ["Reembolsos", "reembolso"], ["Alimentación", "mercado"], ["Mercado", "mercado"], ["Vivienda", "vivienda"],
    ["Arriendo", "vivienda"], ["Servicios públicos", "servicios"], ["Hogar y aseo", "hogar"],
    ["Transporte", "bus"], ["Transporte público", "bus"], ["Combustible", "combustible"],
    ["Taxis y aplicaciones", "taxi"], ["Salud", "salud"], ["Medicamentos", "medicamento"], ["Consultas", "salud"],
    ["Educación", "educacion"], ["Matrículas", "educacion"], ["Libros y cursos", "libros"],
    ["Entretenimiento", "diversion"], ["Suscripciones", "suscripcion"], ["Salidas", "salida"],
    ["Comidas fuera", "restaurante"], ["Restaurantes", "restaurante"], ["Domicilios", "domicilio"],
    ["Cuidado personal", "cuidado"], ["Ropa", "ropa"], ["Deudas y créditos", "tarjeta"],
    ["Tarjeta de crédito", "tarjeta"], ["Préstamos", "tarjeta"], ["Impuestos y comisiones", "impuesto"],
    ["4×1.000", "impuesto"], ["Comisiones bancarias", "impuesto"],
  ])("%s → %s", (nombre, esperada) => {
    expect(imagenDeCategoria(nombre)).toBe(esperada);
  });

  it("reconoce las que crea el usuario y no confunde palabras parecidas", () => {
    expect(imagenDeCategoria("Bares")).toBe("cafe");
    expect(imagenDeCategoria("GASOLINA moto")).toBe("combustible");
    expect(imagenDeCategoria("Compras del hogar")).toBe("hogar");
    expect(imagenDeCategoria("Barbería")).toBe("cuidado");
    expect(imagenDeCategoria("Cosas varias")).toBeNull();
  });
});

describe("imagenDeMovimiento", () => {
  const base = { nombre_categoria: null, id_transferencia: null };
  it("transferencias, ajustes, cargos y categorías sin dibujo propio", () => {
    expect(imagenDeMovimiento({ ...base, tipo: "TRANSFERENCIA" })).toBe("transferencia");
    expect(imagenDeMovimiento({ ...base, tipo: "AJUSTE_AUMENTO" })).toBe("ajuste");
    expect(imagenDeMovimiento({ ...base, tipo: "EGRESO", id_transferencia: 7 })).toBe("impuesto");
    expect(imagenDeMovimiento({ ...base, tipo: "INGRESO", nombre_categoria: "Otros ingresos" })).toBe("ingreso");
    expect(imagenDeMovimiento({ ...base, tipo: "EGRESO", nombre_categoria: "Otros gastos" })).toBe("gasto");
  });
});
