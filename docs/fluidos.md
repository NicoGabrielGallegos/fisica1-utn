# Fluidos — diseño y pendientes

Notas de diseño de la parte de mecánica de fluidos (unidad 4). Se van actualizando a medida que se implementan las simulaciones.

## Modelo

- **Hidrostática = Bernoulli con v = 0.** En todo el fluido conectado se cumple `p + ρ·g·y = cte`. Cuando llegue hidrodinámica, la misma geometría se reutiliza agregando `½·ρ·v²` y la ecuación de continuidad (`A₁·v₁ = A₂·v₂`).
- **Recipientes** como polígonos 2D con "bocas" que fijan la condición de borde:
  - superficie libre → `p = P_atm`
  - pistón → `p = P_atm + F/A`
- Cada solver devuelve un `EstadoFluido` (`presion(punto)`, `velocidad(punto)` ≡ 0 en hidrostática, `nivel(boca)`). Las escenas solo dibujan ese estado, así que no dependen de qué solver lo generó.
- La lógica física vive en TS puro en `src/lib/fluidos/` (sin React), y el dibujo en `src/components/escena/`.
- Ejemplo puente previsto entre hidrostática e hidrodinámica: **Torricelli / vaciado de un tanque**. En cada instante el tanque es hidrostático y en el orificio se aplica Bernoulli.

## Simulaciones

| Simulación | Estado |
| --- | --- |
| Densidad | Hecha |
| Presión hidrostática (estanque de forma libre, punto arrastrable, presión manométrica y absoluta) | Pendiente |
| Vasos comunicantes | Pendiente |
| Principio de Pascal con N tubos y pistones | Pendiente |
| Empuje hidrostático | Pendiente |

## Empuje: objetos apoyados sobre varios objetos

La escena es **estática**: los objetos se colocan (sueltos, uno al lado del otro, apilados, o apoyados sobre dos objetos a la vez) y se resuelve el equilibrio. No hay caída ni movimiento.

Un objeto apoyado sobre dos cuerpos que flotan es un problema indeterminado si no se define cómo se reparte su peso. **Decisión: implementar los dos modelos** y que el usuario pueda elegir entre ellos (todavía no se implementó ninguno):

1. **Grupo rígido.** Todo lo que está en contacto se mueve junto, en vertical y sin inclinarse. El grupo se resuelve como un solo cuerpo: empuje total = peso total. Es simple, pero los apoyos se hunden lo mismo aunque la carga esté de un solo lado.
2. **Regla de la palanca.** El peso del objeto de arriba se reparte entre sus apoyos según dónde cae su centro de masa (equilibrio de fuerzas y de momentos). Cada apoyo se hunde según su propia carga, y el objeto de arriba queda inclinado. Es más realista y es estática de Física 1.
