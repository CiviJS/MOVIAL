// Vista previa local por file://: sin servidor, una carpeta no resuelve a su index.html.
// En http(s) no hace nada, para que los enlaces conserven su URL canónica.
if(location.protocol === 'file:'){
  Array.prototype.forEach.call(document.links, function(a){
    if(a.protocol === 'file:' && a.pathname.slice(-1) === '/') a.pathname += 'index.html';
  });
}

// Mobile menu
var boton = document.getElementById('abrirMenu');
var menu = document.getElementById('menu');
var flotante = document.querySelector('.flotante');

function setMenu(abierto){
  menu.classList.toggle('abierto', abierto);
  boton.setAttribute('aria-expanded', abierto ? 'true' : 'false');
  boton.setAttribute('aria-label', abierto ? 'Cerrar menú' : 'Abrir menú');
  document.body.classList.toggle('menu-abierto', abierto);
}
boton.addEventListener('click', function(){
  setMenu(!menu.classList.contains('abierto'));
});
menu.querySelectorAll('a').forEach(function(a){
  a.addEventListener('click', function(){
    setMenu(false);
  });
});

// Desplegable "Servicios" del header
(function(){
  var menuServ = document.querySelector('.menu-serv');
  if(!menuServ) return;
  var menuToggle = menuServ.querySelector('.menu-toggle');
  function setServ(abierto){
    menuServ.classList.toggle('abierto', abierto);
    menuToggle.setAttribute('aria-expanded', abierto ? 'true' : 'false');
  }
  menuToggle.addEventListener('click', function(e){
    e.preventDefault();
    setServ(!menuServ.classList.contains('abierto'));
  });
  document.addEventListener('click', function(e){
    if(menuServ.classList.contains('abierto') && !menuServ.contains(e.target)) setServ(false);
  });
  document.addEventListener('keydown', function(e){
    if(e.key === 'Escape' && menuServ.classList.contains('abierto')){
      setServ(false); menuToggle.focus();
    }
  });
})();
document.addEventListener('keydown', function(e){
  if(e.key === 'Escape' && menu.classList.contains('abierto')){
    setMenu(false);
    boton.focus();
  }
});

// Dynamic year
document.getElementById('anio').textContent = new Date().getFullYear();

// Hide floating WhatsApp while typing in the quote modal (keyboard clashes with fixed button)
var modalEnvioEl = document.getElementById('modalEnvio');
if(modalEnvioEl && flotante){
  modalEnvioEl.addEventListener('focusin', function(){ flotante.classList.add('oculto'); });
  modalEnvioEl.addEventListener('focusout', function(){
    setTimeout(function(){
      if(!modalEnvioEl.contains(document.activeElement)) flotante.classList.remove('oculto');
    }, 120);
  });
}

// Scroll animations for sections
// threshold is a RATIO, so a section taller than 10x the viewport could never reach it
// (the catalog is ~14,000px tall on mobile) and stayed permanently at opacity:0.
// threshold:0 + a negative bottom rootMargin reveals on entry regardless of height.
if(window.matchMedia('(prefers-reduced-motion: no-preference)').matches && 'IntersectionObserver' in window){
  var observer = new IntersectionObserver(function(entries){
    entries.forEach(function(entry){
      if(entry.isIntersecting){
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      }
    });
  }, {threshold: 0, rootMargin: '0px 0px -12% 0px'});

  document.querySelectorAll('.seccion').forEach(function(seccion){
    observer.observe(seccion);
  });
} else {
  document.querySelectorAll('.seccion').forEach(function(seccion){
    seccion.classList.add('visible');
  });
}

// Scroll reveal de las tarjetas de #proyectos: fade-in + translateY
// escalonado (--i por tarjeta, 0..7) al entrar en el viewport. Solo se
// ocultan (html.reveal) si hay IntersectionObserver y el usuario no
// prefiere movimiento reducido; sin JS o con movimiento reducido quedan
// visibles.
var tarjetas = document.querySelectorAll('#proyectos .trabajo-item');
if(tarjetas.length){
  var reducirMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(!reducirMovimiento && 'IntersectionObserver' in window){
    document.documentElement.classList.add('reveal');
    var revelador = new IntersectionObserver(function(entries){
      entries.forEach(function(entry){
        if(entry.isIntersecting){
          entry.target.classList.add('visible');
          revelador.unobserve(entry.target);
          setTimeout(function(){ entry.target.style.transitionDelay = '0s'; }, 1100);
        }
      });
    }, {threshold: 0.12});
    tarjetas.forEach(function(t, i){
      t.style.setProperty('--i', String(i % 3));
      revelador.observe(t);
    });
  } else {
    tarjetas.forEach(function(t){ t.classList.add('visible'); });
  }
}

// Lightbox de #proyectos - amplía cualquier foto de campo (una o dos por
// tarjeta) en un modal flotante
(function(){
  var caja = document.getElementById('lightbox');
  if(!caja) return;
  var img = document.getElementById('lbImg');
  var badge = document.getElementById('lbBadge');
  var txt = document.getElementById('lbTxt');
  var fichas = Array.prototype.slice.call(document.querySelectorAll('#proyectos .trabajo-img'));
  if(!fichas.length) return;
  var indice = -1;
  var origen = null;

  function pintar(i){
    var im = fichas[i];
    var item = im.closest('.trabajo-item');
    indice = i;
    img.setAttribute('src', im.getAttribute('src'));
    img.setAttribute('alt', im.getAttribute('alt') || '');
    badge.textContent = item.querySelector('.trabajo-cat') ? item.querySelector('.trabajo-cat').textContent : '';
    txt.textContent = item.getAttribute('data-pie') || '';
  }

  function abrir(i, disparador){
    origen = disparador || null;
    pintar(i);
    caja.classList.add('abierto');
    caja.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    caja.querySelector('.lb-cerrar').focus();
  }

  function cerrar(){
    if(!caja.classList.contains('abierto')) return;
    caja.classList.remove('abierto');
    caja.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    if(origen && typeof origen.focus === 'function') origen.focus();
    origen = null;
  }

  function mover(paso){
    if(!caja.classList.contains('abierto')) return;
    pintar((indice + paso + fichas.length) % fichas.length);
  }

  // En las tarjetas de una foto, tocar la foto la amplía; en las de dos fotos,
  // tocarla cambia de foto (ver la galería más abajo) y la flecha amplía la visible.
  fichas.forEach(function(im, i){
    im.addEventListener('click', function(){
      var item = im.closest('.trabajo-item');
      if(item.classList.contains('trabajo-item--par')) return;
      abrir(i, item.querySelector('.trabajo-ver'));
    });
  });
  document.querySelectorAll('#proyectos .trabajo-ver').forEach(function(btn){
    btn.addEventListener('click', function(){
      var item = btn.closest('.trabajo-item');
      var im = item.querySelector('.trabajo-foto--activa .trabajo-img') || item.querySelector('.trabajo-img');
      abrir(fichas.indexOf(im), btn);
    });
  });

  caja.addEventListener('click', function(e){
    if(e.target.closest('[data-lb-cerrar]')) cerrar();
    else if(e.target.closest('[data-lb-prev]')) mover(-1);
    else if(e.target.closest('[data-lb-next]')) mover(1);
  });

  document.addEventListener('keydown', function(e){
    if(!caja.classList.contains('abierto')) return;
    if(e.key === 'Escape'){ e.preventDefault(); cerrar(); }
    else if(e.key === 'ArrowLeft'){ mover(-1); }
    else if(e.key === 'ArrowRight'){ mover(1); }
    else if(e.key === 'Tab'){
      var foco = caja.querySelectorAll('button');
      if(!foco.length) return;
      var primero = foco[0];
      var ultimo = foco[foco.length - 1];
      if(e.shiftKey && document.activeElement === primero){ e.preventDefault(); ultimo.focus(); }
      else if(!e.shiftKey && document.activeElement === ultimo){ e.preventDefault(); primero.focus(); }
    }
  });
})();


// Google Analytics 4 (propiedad de movial.com.co).
// Si el ID no es válido no se carga nada ni se envían datos.
var GA_ID = 'G-NZRRMM7NSE';
var GA_ACTIVO = /^G-[A-Z0-9]+$/.test(GA_ID);
window.dataLayer = window.dataLayer || [];
function gtag(){ window.dataLayer.push(arguments); }
if(GA_ACTIVO){
  gtag('js', new Date());
  gtag('config', GA_ID);
  /* Después de la carga de la página: no compite con el contenido visible */
  window.addEventListener('load', function(){
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
    document.head.appendChild(s);
  });
}
/* Eventos de conversión. Se marcan como eventos clave en el panel de GA4. */
window.movialEvento = function(nombre, datos){
  if(GA_ACTIVO) gtag('event', nombre, datos || {});
};
document.addEventListener('click', function(e){
  var a = e.target.closest ? e.target.closest('a[href*="wa.me/"]') : null;
  if(!a) return;
  var boton = a.getAttribute('aria-label') || a.textContent.replace(/\s+/g, ' ').trim() || 'WhatsApp';
  var zona = a.closest('header, footer, section[id], .flotante, .modal, [role="dialog"]');
  window.movialEvento('clic_whatsapp', {
    boton: boton.slice(0, 100),
    seccion: zona ? (zona.id || zona.className || zona.tagName).toString().split(' ')[0].toLowerCase() : 'pagina',
    pagina: location.pathname
  });
}, true);

// "Ver con sonido" del video de portada (abre el Short en YouTube)
document.addEventListener('click', function(e){
  if(e.target.closest && e.target.closest('.hero-video-sonido')) window.movialEvento('video_portada_sonido', { pagina: location.pathname });
}, true);

// Galería de #proyectos: cambio de foto en las tarjetas de dos fotos,
// contador del carrusel en celular y "Ver más trabajos" en computador.
(function(){
  var red = document.getElementById('trabajosRed');
  if(!red) return;
  var items = Array.prototype.slice.call(red.querySelectorAll('.trabajo-item'));

  items.forEach(function(item){
    if(!item.classList.contains('trabajo-item--par')) return;
    var figs = item.querySelectorAll('.trabajo-foto');
    var btn = item.querySelector('.trabajo-cambiar');
    var txt = item.querySelector('.trabajo-cambiar-txt');
    var antesDespues = item.getAttribute('data-par') === 'antes-despues';
    var i = 0;
    item.querySelector('.trabajo-marco').addEventListener('click', function(e){
      if(e.target.closest('.trabajo-ver')) return;
      figs[i].classList.remove('trabajo-foto--activa');
      i = (i + 1) % figs.length;
      figs[i].classList.add('trabajo-foto--activa');
      if(txt) txt.textContent = figs[i].getAttribute('data-etiqueta') || '';
      if(btn) btn.setAttribute('aria-label', antesDespues ? (i === 0 ? 'Ver la foto de antes' : 'Ver la foto de después') : 'Ver la otra foto');
    });
  });

  // Contador "3 / 14" del carrusel (solo se ve en celular)
  var contador = document.querySelector('.trabajos-contador');
  var actual = contador ? contador.querySelector('.trabajos-actual') : null;
  if(contador && actual && items.length > 1){
    contador.hidden = false;
    var pendiente = false;
    red.addEventListener('scroll', function(){
      if(pendiente) return;
      pendiente = true;
      requestAnimationFrame(function(){
        pendiente = false;
        var paso = (items[1].offsetLeft - items[0].offsetLeft) || 1;
        var n = Math.round(red.scrollLeft / paso) + 1;
        if(red.scrollLeft + red.clientWidth >= red.scrollWidth - 2) n = items.length;
        actual.textContent = String(Math.min(items.length, Math.max(1, n)));
      });
    }, {passive: true});
  }

  // "Ver más trabajos": en computador el CSS muestra 6 tarjetas hasta tocarlo
  // (sin JS, un <noscript> las muestra todas). Las ocultas no descargan sus fotos.
  var mas = document.querySelector('.trabajos-mas');
  if(mas && items.length > 6){
    mas.hidden = false;
    mas.addEventListener('click', function(){
      red.classList.add('desplegada');
      mas.setAttribute('aria-expanded', 'true');
      mas.hidden = true;
      var siguiente = items[6].querySelector('.trabajo-cambiar, .trabajo-ver');
      if(siguiente) siguiente.focus({preventScroll: true});
    });
  }
})();

// Video de portada (MP4 propio, sin audio): con prefers-reduced-motion no
// arranca solo (queda el poster con el botón de play). Fuera de la pantalla
// se pausa para no gastar batería; al volver sigue, salvo que el usuario no
// lo haya iniciado.
(function(){
  var v = document.querySelector('.hero-video-el');
  if(!v) return;
  var btn = document.querySelector('.hero-video-play');
  var quieto = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var permitido = !quieto;
  if(quieto){
    v.removeAttribute('autoplay');
    v.autoplay = false;
    v.pause();
    if(btn) btn.hidden = false;
  }
  if(btn){
    btn.addEventListener('click', function(){
      permitido = true;
      btn.hidden = true;
      v.setAttribute('controls', '');
      var p = v.play();
      if(p && p.catch) p.catch(function(){});
    });
  }
  if('IntersectionObserver' in window){
    new IntersectionObserver(function(entries){
      entries.forEach(function(e){
        if(!permitido) return;
        if(e.isIntersecting){ var p = v.play(); if(p && p.catch) p.catch(function(){}); }
        else v.pause();
      });
    }, {threshold: 0.15}).observe(v);
  }
})();

// Videos en tarjeta (.video): al tocar la miniatura se carga el reproductor de
// YouTube o Instagram. Antes no se descarga nada de terceros. Si hay data-yt, se usa YouTube.
(function(){
  var tarjetas = document.querySelectorAll('.video');
  for(var i = 0; i < tarjetas.length; i++){
    (function(tarjeta){
      var btn = tarjeta.querySelector('.video-btn');
      if(!btn) return;
      btn.addEventListener('click', function(){
        var yt = (tarjeta.getAttribute('data-yt') || '').trim();
        var ig = (tarjeta.getAttribute('data-ig') || '').trim();
        var src = yt
          ? 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(yt) + '?autoplay=1&playsinline=1&rel=0'
          : ig ? 'https://www.instagram.com/reel/' + encodeURIComponent(ig) + '/embed/' : '';
        if(!src) return;
        var titulo = btn.getAttribute('aria-label') || 'Video de Movial SVA';
        // Sin servidor (página abierta como archivo) no hay Referer y YouTube
        // responde "Error 153": en ese caso se abre el video en YouTube.
        if(yt && location.protocol === 'file:'){
          window.open('https://www.youtube.com/shorts/' + encodeURIComponent(yt), '_blank', 'noopener');
          return;
        }
        var f = document.createElement('iframe');
        // YouTube exige el Referer del sitio para reproducir embebido (Error 153 sin él)
        f.referrerPolicy = 'strict-origin-when-cross-origin';
        f.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
        f.src = src;
        f.title = titulo;
        f.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
        f.setAttribute('allowfullscreen', '');
        if(!yt) tarjeta.classList.add('video--ig');
        tarjeta.replaceChildren(f);
        window.movialEvento('video_play', { video: titulo.replace(/^Ver video:\s*/, '').slice(0, 100), plataforma: yt ? 'youtube' : 'instagram', pagina: location.pathname });
      });
    })(tarjetas[i]);
  }
})();
