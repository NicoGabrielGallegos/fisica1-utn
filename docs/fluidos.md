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
| Presión hidrostática (estanque de forma libre, punto arrastrable, presión manométrica y absoluta) | Hecha |
| Vasos comunicantes | Hecha |
| Principio de Pascal con N tubos y pistones | Pendiente |
| Empuje hidrostático | Pendiente |

## Recipientes de forma libre

- El recipiente es una polilínea abierta (`paredes`): empieza en el borde izquierdo de la abertura, baja, rodea y termina en el borde derecho. Al cerrarla queda el polígono interior.
- En modo edición los vértices se arrastran. Doble clic en una pared agrega un vértice, y doble clic en un vértice lo quita (salvo los bordes de la abertura).
- Una forma solo se acepta si el contorno (abertura incluida) no se cruza consigo mismo. Las paredes pueden subir por encima de la boca. El líquido nunca supera el borde más bajo de la boca, porque por ahí rebalsa.
- Si se arrastra un vértice hacia una posición inválida, avanza hasta el borde de lo válido y se desliza a lo largo del obstáculo (`moverVerticeHacia`).
- Ctrl+Z / Ctrl+Y deshacen y rehacen los cambios de la forma, de los líquidos (espesores, interfaces, tipo de líquido, capas agregadas o quitadas) y del punto de medición. Los cambios seguidos del mismo tipo (un arrastre, un slider) cuentan como un solo paso (`useHistorial`).

### A futuro

- Guardar y cargar formas personalizadas (por ejemplo, en el almacenamiento del navegador), y exportarlas e importarlas como archivo para compartirlas.

## Varios líquidos

- Cada líquido es una **capa** con densidad y espesor. Las capas se acomodan solas por densidad (la más densa abajo) en bandas horizontales: en equilibrio hidrostático las interfaces entre líquidos no miscibles son horizontales.
- La presión a la altura y es `P_atm + Σ ρᵢ·g·hᵢ`, donde hᵢ es la parte de la capa i que queda por encima de y. Por eso la curva P(h) tiene un quiebre en cada interfaz.
- En la escena se puede arrastrar la superficie libre y cada interfaz. Al mover una interfaz, las capas de arriba quedan donde estaban.

## Aire atrapado

- El aire queda encerrado bajo cada **pico del techo**: un máximo local del contorno que no es la abertura, con el interior por debajo (`picosDelTecho`).
- Cada bolsón tiene una **altura de sello**: la altura a la que se separa de la abertura. Para encontrarla se corta el recipiente con líneas horizontales a la altura de cada vértice y se mira cuándo el pedazo que contiene al pico deja de contener a la abertura (`piezasArriba`, que devuelve las piezas por separado).
- Cuando el líquido de afuera supera esa altura, el bolsón queda sellado a `P_atm`. Si el nivel sigue subiendo, el aire se comprime a temperatura constante (**Boyle**): `P·A = P_atm·A₀`, con áreas de la sección en lugar de volúmenes porque la profundidad es constante. La presión del aire es la del líquido en la superficie del bolsón, así que la única incógnita es la altura de esa superficie, y se resuelve por bisección.
- El estado depende solo de las capas actuales, como si el recipiente se hubiera llenado desde vacío.
- Con agua el efecto es chico: 15 cm de agua son solo un 1,5 % de una atmósfera. Se ve mucho mejor con mercurio o con una presión atmosférica baja (por ejemplo, la de Marte).
- Limitación: si dos picos comparten el mismo bolsón al sellarse, se tratan como un único cuerpo de aire aunque al comprimirse queden separados.

## Vasos comunicantes: red de tubos

- Un canal horizontal de base y varios tubos verticales encima, abiertos arriba (`tubos.ts`).
  - La base tiene posición, ancho y alto libres.
  - Cada tubo tiene forma (recto, cónico, con bulbos o zigzag), ancho, alto y su posición sobre la base, medida al centro de su boca inferior.
  - Los tubos no se pueden superponer y su boca inferior tiene que quedar sobre la base (`esSistemaValido`). Un cambio inválido llega hasta el contacto (`acercarSistema`).
  - El zigzag siempre sube, para que no atrape aire.
- Interfaz: el panel lateral muestra los controles del objeto seleccionado (la base o un tubo). Los objetos se arrastran, se redimensionan desde sus bordes y los tubos se deslizan a lo largo de la base.
- La base y la parte de abajo de cada tubo tienen el **líquido principal**. En cada tubo se pueden echar líquidos más livianos, que flotan encima (más liviano arriba).
- **Equilibrio:** el líquido principal es continuo por la base, así que a una misma altura dentro de él la presión es igual en todos los tubos. Su superficie en el tubo k queda en `yₖ = Y − Σ (ρₑ/ρ_principal)·eₑ`, donde Y es un nivel común "equivalente".
- **Conservación:** la cantidad de líquido principal se conserva (área de la sección × profundidad constante de 5 cm). Y se busca por bisección para que lo repartido en la base y los tubos sume esa cantidad. Por eso, al echar aceite en un tubo, el agua sube en los otros.
- Límites: un líquido vertido no puede empujar al principal fuera de su tubo hacia la base, y ningún tubo puede rebalsar. Al cambiar un espesor, se llega hasta donde entra.
- A futuro: mostrar en la escena las diferencias de altura (h) entre niveles, por ejemplo entre la superficie de un tubo con otro líquido encima y la de un tubo con el líquido de la base, con cotas como las de densidad.
- Es el mismo modelo que va a usar el **principio de Pascal**: los pistones son otra condición de borde en la boca de un tubo (p = P_atm + F/A en lugar de P_atm).

## Empuje: objetos apoyados sobre varios objetos

La escena es **estática**: los objetos se colocan (sueltos, uno al lado del otro, apilados, o apoyados sobre dos objetos a la vez) y se resuelve el equilibrio. No hay caída ni movimiento.

Un objeto apoyado sobre dos cuerpos que flotan es un problema indeterminado si no se define cómo se reparte su peso. **Decisión: implementar los dos modelos** y que el usuario pueda elegir entre ellos (todavía no se implementó ninguno):

1. **Grupo rígido.** Todo lo que está en contacto se mueve junto, en vertical y sin inclinarse. El grupo se resuelve como un solo cuerpo: empuje total = peso total. Es simple, pero los apoyos se hunden lo mismo aunque la carga esté de un solo lado.
2. **Regla de la palanca.** El peso del objeto de arriba se reparte entre sus apoyos según dónde cae su centro de masa (equilibrio de fuerzas y de momentos). Cada apoyo se hunde según su propia carga, y el objeto de arriba queda inclinado. Es más realista y es estática de Física 1.
