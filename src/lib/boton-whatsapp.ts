// El botón flotante de WhatsApp mientras se recorre la página. Al quedarse quieta, se corre al
// primer hueco que no tape textos ni botones; sin ninguno cerca, se esconde hasta el próximo
// movimiento. `data-moviendo` marca el movimiento: qué se hace con eso lo decide el CSS (en la
// ficha del teléfono se aparta, o tapa los renglones que van pasando).
import { primeraLibre, tapaAlgo } from './hueco-libre';

let espera: ReturnType<typeof setTimeout> | undefined;
const elBoton = () => document.querySelector<HTMLElement>('.wa-flotante');

function acomodar() {
  const boton = elBoton();
  if (!boton) return;
  if (!boton.hidden) {
    // El sitio original sale del CSS (`bottom` cambia con la barra de compra), no de lo que
    // se ve: a mitad de una transición mediría un punto intermedio.
    const bajo = window.innerHeight - parseFloat(getComputedStyle(boton).bottom);
    const { left } = boton.getBoundingClientRect();
    const [ancho, alto] = [boton.offsetWidth, boton.offsetHeight];
    const subida = primeraLibre((s) => tapaAlgo(new DOMRect(left, bajo - alto - s, ancho, alto), boton));
    boton.toggleAttribute('data-sin-hueco', subida === null);
    if (subida !== null) boton.style.translate = `0 ${-subida}px`;
    // Fija el sitio nuevo ANTES de mostrarlo: sin esto aparece deslizándose sobre el texto.
    void boton.offsetWidth;
  }
  boton.removeAttribute('data-moviendo');
}

function pronto() {
  clearTimeout(espera);
  espera = setTimeout(acomodar, 180);
}

function alMover() {
  elBoton()?.setAttribute('data-moviendo', '');
  pronto();
}

export function vigilarBoton() {
  // Las islas llegan después de la carga y cambian el alto: por eso también se mira el <main>.
  const alto = new ResizeObserver(pronto);
  function vigilar() {
    alto.disconnect();
    const main = document.querySelector('main');
    if (main) alto.observe(main);
    pronto();
  }

  window.addEventListener('scroll', alMover, { passive: true });
  window.addEventListener('resize', pronto);
  document.addEventListener('astro:page-load', vigilar);
  vigilar();
}
