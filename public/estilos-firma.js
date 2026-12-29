const dedicationFonts = ['clasica', 'cursiva', 'moderna', 'manuscrita', 'retro', 'marcador', 'poster'];
const dedicationColors = ['fucsia', 'violeta', 'azul', 'verde', 'negro'];

function styleDedication(element, { font, color }) {
  element.dataset.letter = dedicationFonts.includes(font) ? font : dedicationFonts[0];
  element.dataset.ink = dedicationColors.includes(color) ? color : dedicationColors[0];
}
