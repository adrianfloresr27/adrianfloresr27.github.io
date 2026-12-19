/* Agenda "Sesión de diagnóstico" · CIA - Inteligencia comercial para agentes
 * Pop-up de 8 pasos + calendario, dentro de la misma página.
 * Uso: <script src="agenda.js" defer></script>
 *  - Abre con cualquier enlace o botón con clase js-diag o js-diag-link, o con #diagnostico en la URL.
 *  - API: URL del Apps Script publicado. Vacío = modo demostración (horarios de ejemplo, no agenda nada).
 */
(function () {
  var API = 'https://script.google.com/macros/s/AKfycbzXrlnhcPwH1SwQDxh-MOGkSpzQyfq04GLY1vLQbge7dGHwpXqQL_HdnxmGmubN72pbxw/exec'; // Apps Script "Agenda diagnóstico CIA"
  var DURACION = 45;

  var PAISES = [['PE', '+51', 'Perú'], ['MX', '+52', 'México'], ['CO', '+57', 'Colombia'], ['CL', '+56', 'Chile'],
    ['AR', '+54', 'Argentina'], ['EC', '+593', 'Ecuador'], ['BO', '+591', 'Bolivia'], ['UY', '+598', 'Uruguay'],
    ['PY', '+595', 'Paraguay'], ['VE', '+58', 'Venezuela'], ['PA', '+507', 'Panamá'], ['CR', '+506', 'Costa Rica'],
    ['GT', '+502', 'Guatemala'], ['DO', '+1', 'Rep. Dominicana'], ['ES', '+34', 'España'], ['US', '+1', 'EE. UU.']];

  // ----- Preguntas (pasos 2 a 8) -----
  var PASOS = [
    null, // paso 1 = datos
    { id: 'sector', tipo: 'filtro', alerta: true,
      q: 'Esta sesión es exclusiva para profesionales del sector inmobiliario: agentes, brokers, líderes de equipo y desarrolladores. Si no es tu caso, tu cita será cancelada.',
      op: [['Sí', 'Sí, trabajo en el sector inmobiliario.'], ['No', 'No, no es mi rubro. Saldré de esta página.']],
      no: 'Gracias por tu interés. Esta sesión es solo para profesionales inmobiliarios, así que por ahora no podemos agendarte.' },
    { id: 'dedica', tipo: 'chips', q: '¿A qué te dedicas?',
      op: ['Agente independiente', 'Agente en una franquicia', 'Líder de equipo', 'Broker o dueño de inmobiliaria', 'Desarrollador o constructora', 'Estoy empezando en el rubro'] },
    { id: 'desafio', tipo: 'chips', q: '¿Cuál es tu mayor desafío comercial hoy?',
      op: ['Captar propietarios y exclusivas', 'No tengo tiempo para crear contenido', 'Publico, pero no me llegan clientes', 'No sé cómo usar la IA a mi favor', 'Cerrar y dar seguimiento', 'Armar y dirigir un equipo'] },
    { id: 'comisiones', tipo: 'chips', q: 'En promedio, ¿cuánto generas en comisiones al mes? (en dólares)',
      op: ['Todavía no genero comisiones', 'Menos de US$ 500', 'US$ 500 a 1.000', 'US$ 1.000 a 2.000', 'US$ 2.000 a 5.000', 'US$ 5.000 a 10.000', 'Más de US$ 10.000'] },
    { id: 'instagram', tipo: 'texto', q: '¿Cuál es tu Instagram? Lo revisaremos antes de la sesión.', ph: '@tuusuario',
      alt: 'Aún no uso Instagram para mi negocio' },
    { id: 'avanzar', tipo: 'chips', q: 'Si en el diagnóstico encontramos una solución para ti, ¿cómo prefieres avanzar?',
      op: ['Que el equipo de CIA lo haga por mí', 'Aprender el método y hacerlo yo', 'Todavía no lo sé'] },
    { id: 'compromiso', tipo: 'filtro', alerta: true, final: true,
      q: 'Te escribiremos por WhatsApp para CONFIRMAR tu sesión. Si no respondes, liberaremos el horario para otro agente: tenemos pocos cupos por semana y preferimos dárselos a quien de verdad va a asistir.',
      op: [['Sí', 'Sí, lo entiendo y responderé.'], ['No', 'No voy a responder, solo estoy mirando.']],
      no: 'Entendido. Cuando tengas el tiempo para tu sesión, vuelve a esta página y agéndala.' }
  ];
  var TOTAL = PASOS.length;

  var st = { paso: 1, d: { fuente: fuente() }, slots: null, mes: null, dia: null, slot: null, enviando: false };

  function fuente() {
    var q = new URLSearchParams(location.search);
    return q.get('src') || q.get('utm_source') || 'pagina-ventas';
  }

  // ----- Estilos -----
  var CSS = '' +
    '.ag-ov{position:fixed;inset:0;z-index:9999;background:rgba(9,27,43,.72);backdrop-filter:blur(4px);display:none;align-items:center;justify-content:center;padding:16px;font-family:Montserrat,system-ui,sans-serif;color:#0E2A56}' +
    '.ag-ov.on{display:flex}' +
    '.ag{position:relative;background:#fff;border-radius:20px;width:100%;max-width:1080px;max-height:calc(100vh - 32px);overflow:auto;display:grid;grid-template-columns:230px 1fr 1fr;gap:0;box-shadow:0 30px 80px rgba(0,0,0,.35);animation:agIn .45s cubic-bezier(.16,1,.3,1)}' +
    '@keyframes agIn{from{opacity:0;transform:translateY(28px)}to{opacity:1;transform:none}}' +
    '.ag *{box-sizing:border-box}' +
    '.ag-x{position:absolute;top:12px;right:14px;width:36px;height:36px;border:0;border-radius:50%;background:#F1F5F9;color:#0E2A56;font:600 20px/36px sans-serif;cursor:pointer;z-index:3}' +
    '.ag-info{padding:30px 24px;border-right:1px solid #E4EAF1;background:#F8FAFC;border-radius:20px 0 0 20px}' +
    '.ag-marca{font:800 13px/1.2 Raleway,sans-serif;letter-spacing:2px;text-transform:uppercase;color:#0E2A56}' +
    '.ag-marca small{display:block;font:500 11px Montserrat,sans-serif;letter-spacing:.5px;text-transform:none;color:#5E7184;margin-top:3px}' +
    '.ag-info h3{font:700 24px/1.25 Raleway,sans-serif;margin:26px 0 16px;color:#091B2B}' +
    '.ag-meta{list-style:none;padding:0;margin:0;font-size:14px;color:#5E7184}' +
    '.ag-meta li{display:flex;gap:9px;align-items:center;margin:9px 0}' +
    '.ag-meta svg{flex:none}' +
    '.ag-info p{font:400 14px/1.55 Lato,sans-serif;color:#5E7184;margin:20px 0 0}' +
    '.ag-form{padding:30px 28px;min-height:460px}' +
    '.ag-paso{font:700 12.5px Montserrat,sans-serif;color:#5E7184;margin-bottom:10px;letter-spacing:.3px}' +
    '.ag-bar{height:4px;background:#E4EAF1;border-radius:4px;margin-bottom:22px;overflow:hidden}' +
    '.ag-bar i{display:block;height:100%;background:#5DB6E0;border-radius:4px;transition:width .4s cubic-bezier(.16,1,.3,1)}' +
    '.ag-q{font:500 15.5px/1.55 Montserrat,sans-serif;color:#191C1F;margin:0 0 16px}' +
    '.ag-q.alerta{background:#FFF7EE;border-left:3px solid #E9A46A;padding:12px 14px;border-radius:8px}' +
    '.ag label{display:block;font:600 13px Montserrat,sans-serif;color:#0E2A56;margin:14px 0 6px}' +
    '.ag label b{color:#E9A46A}' +
    '.ag input[type=text],.ag input[type=email],.ag input[type=tel],.ag select{width:100%;height:48px;border:1.5px solid #D6E0EA;border-radius:10px;background:#F8FAFC;padding:0 14px;font:500 15px Montserrat,sans-serif;color:#091B2B;outline:0}' +
    '.ag input:focus,.ag select:focus{border-color:#5DB6E0;background:#fff}' +
    '.ag-tel{display:flex;gap:8px}.ag-tel select{width:118px;flex:none;padding:0 8px}' +
    '.ag-chips{display:flex;flex-wrap:wrap;gap:9px}' +
    '.ag-chip{border:1.5px solid #D6E0EA;background:#F8FAFC;border-radius:24px;padding:11px 16px;font:500 14px/1.35 Montserrat,sans-serif;color:#0E2A56;cursor:pointer;text-align:left;transition:all .15s}' +
    '.ag-chip:hover{border-color:#5DB6E0}' +
    '.ag-chip.on{background:#0E2A56;border-color:#0E2A56;color:#fff}' +
    '.ag-chips.col{flex-direction:column;align-items:stretch}.ag-chips.col .ag-chip{border-radius:12px}' +
    '.ag-nav{display:flex;align-items:center;gap:14px;margin-top:24px}' +
    '.ag-back{background:none;border:0;font:600 14px Montserrat,sans-serif;color:#5E7184;cursor:pointer;padding:12px 8px}' +
    '.ag-btn{flex:1;height:52px;border:0;border-radius:12px;background:#0E2A56;color:#fff;font:700 15px Montserrat,sans-serif;cursor:pointer;transition:opacity .2s}' +
    '.ag-btn:disabled{opacity:.35;cursor:not-allowed}' +
    '.ag-err{color:#B4532A;font-size:13px;margin-top:10px;min-height:18px}' +
    '.ag-stop{text-align:center;padding:40px 10px}.ag-stop p{font:500 15.5px/1.6 Montserrat,sans-serif;color:#191C1F}' +
    '.ag-cal{position:relative;padding:58px 26px 30px;border-left:1px solid #E4EAF1}' +
    '.ag-cal.bloq .ag-calin{filter:blur(5px);opacity:.55;pointer-events:none;user-select:none}' +
    '.ag-lock{position:absolute;left:50%;top:44%;transform:translate(-50%,-50%);background:#fff;border:1px solid #E4EAF1;border-radius:12px;padding:14px 18px;font:500 14px/1.45 Montserrat,sans-serif;text-align:center;box-shadow:0 10px 30px rgba(14,42,86,.12);width:80%;max-width:300px}' +
    '.ag-cal:not(.bloq) .ag-lock{display:none}' +
    '.ag-mes{display:flex;align-items:center;justify-content:space-between;margin-bottom:12px}' +
    '.ag-mes b{font:700 16px Raleway,sans-serif}' +
    '.ag-mes button{background:none;border:0;font:600 20px sans-serif;color:#0E2A56;cursor:pointer;width:34px;height:34px;border-radius:50%}' +
    '.ag-mes button:disabled{opacity:.2;cursor:default}' +
    '.ag-grid{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;text-align:center}' +
    '.ag-grid span{font:600 11px Montserrat,sans-serif;color:#94A3B8;padding:6px 0}' +
    '.ag-d{aspect-ratio:1;border:0;border-radius:50%;background:none;font:500 14px Montserrat,sans-serif;color:#B8C4D0;cursor:default}' +
    '.ag-d.ok{color:#0E2A56;font-weight:700;background:#E4F0F8;cursor:pointer}' +
    '.ag-d.ok:hover{background:#A4D7EA}' +
    '.ag-d.sel{background:#0E2A56!important;color:#fff}' +
    '.ag-tz{font-size:12.5px;color:#5E7184;margin:14px 0 0}' +
    '.ag-horas{margin-top:16px}' +
    '.ag-horas h4{font:700 14.5px Raleway,sans-serif;margin:0 0 10px}' +
    '.ag-hs{display:grid;grid-template-columns:1fr 1fr;gap:8px;max-height:220px;overflow:auto}' +
    '.ag-h{height:44px;border:1.5px solid #D6E0EA;border-radius:10px;background:#fff;font:600 14px Montserrat,sans-serif;color:#0E2A56;cursor:pointer}' +
    '.ag-h:hover{border-color:#5DB6E0}.ag-h.sel{background:#0E2A56;color:#fff;border-color:#0E2A56}' +
    '.ag-conf{background:#F8FAFC;border:1.5px solid #A4D7EA;border-radius:12px;padding:14px 16px;font-size:14px;margin:14px 0 10px}' +
    '.ag-conf b{display:block;font:700 15px Montserrat,sans-serif}' +
    '.ag-check{display:flex!important;gap:10px;align-items:flex-start;font:500 13.5px/1.5 Montserrat,sans-serif!important;color:#191C1F!important;cursor:pointer;margin:12px 0!important}' +
    '.ag-check input{width:20px;height:20px;flex:none;margin-top:1px;accent-color:#0E2A56}' +
    '.ag-cargando{font-size:14px;color:#5E7184;padding:24px 0;text-align:center}' +
    '.ag-ok{grid-column:1/-1;text-align:center;padding:56px 24px}' +
    '.ag-ok .ic{width:70px;height:70px;border-radius:50%;border:2.5px solid #5DB6E0;margin:0 auto 18px;display:flex;align-items:center;justify-content:center}' +
    '.ag-ok h3{font:700 26px Raleway,sans-serif;margin:0 0 8px;color:#091B2B}' +
    '.ag-ok p{font:400 15px/1.6 Lato,sans-serif;color:#5E7184;margin:0 auto;max-width:440px}' +
    '.ag-ok .ag-conf{max-width:380px;margin:22px auto;text-align:left}' +
    '.ag-ok .ag-btn{max-width:300px;width:100%;display:inline-block;line-height:52px;text-decoration:none}' +
    '.ag-demo{position:absolute;left:24px;bottom:10px;font-size:11px;color:#B4532A;pointer-events:none}' +
    '.ag-hp{position:absolute;left:-9999px}' +
    '@media(max-width:900px){.ag{grid-template-columns:1fr;max-height:calc(100vh - 20px)}.ag-info{border-right:0;border-bottom:1px solid #E4EAF1;border-radius:20px 20px 0 0;padding:20px 22px}.ag-info h3{margin:12px 0 6px;font-size:20px}.ag-info p{display:none}.ag-meta{display:flex;gap:16px;flex-wrap:wrap}.ag-meta li{margin:4px 0}.ag-form{min-height:0;padding:22px}.ag-cal{border-left:0;padding:0 22px 26px}.ag-cal.bloq{display:none}.ag-form.oculto{display:none}.ag-ov{padding:10px}.ag-demo{position:static;padding:0 22px 14px}}';

  var IC = {
    reloj: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#5DB6E0" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    video: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#5DB6E0" stroke-width="2"><rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3"/></svg>',
    gente: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#5DB6E0" stroke-width="2"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5"/><circle cx="17" cy="9" r="2.5"/><path d="M17 14.5c2.3 0 4 1.5 4.5 4"/></svg>',
    check: '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#0E2A56" stroke-width="2.4"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>'
  };

  var ov, $form, $cal, demo = !API;

  function el(h) { var t = document.createElement('div'); t.innerHTML = h; return t.firstChild; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var TZ = (Intl.DateTimeFormat().resolvedOptions().timeZone) || 'America/Lima';
  function fmt(d, o) { return new Intl.DateTimeFormat('es-PE', Object.assign({ timeZone: TZ }, o)).format(d); }
  function cap(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  function claveDia(d) { return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d); }

  function montar() {
    var s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s);
    ov = el('<div class="ag-ov" role="dialog" aria-modal="true" aria-label="Agenda tu sesión de diagnóstico"><div class="ag">' +
      '<button class="ag-x" aria-label="Cerrar">×</button>' +
      '<aside class="ag-info"><div class="ag-marca">CIA<small>Inteligencia comercial para agentes</small></div>' +
      '<h3>Sesión de diagnóstico</h3><ul class="ag-meta"><li>' + IC.reloj + DURACION + ' minutos</li><li>' + IC.video + 'Google Meet</li><li>' + IC.gente + 'Con Adrián Flores y su equipo</li></ul>' +
      '<p>Revisamos tu situación comercial, te damos un plan de acción claro y evaluamos si podemos hacerlo todo por ti.</p></aside>' +
      '<section class="ag-form"></section><section class="ag-cal bloq"><div class="ag-calin"></div><div class="ag-lock">Completa el formulario para elegir tu horario.</div></section>' +
      (demo ? '<div class="ag-demo">Modo demostración: no se agenda nada.</div>' : '') + '</div></div>');
    document.body.appendChild(ov);
    $form = ov.querySelector('.ag-form'); $cal = ov.querySelector('.ag-cal');
    ov.querySelector('.ag-x').onclick = cerrar;
    ov.addEventListener('click', function (e) { if (e.target === ov) cerrar(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && ov.classList.contains('on')) cerrar(); });
    pintarCalVacio();
  }

  function abrir(e) {
    if (e) e.preventDefault();
    if (!ov) montar();
    ov.classList.add('on'); document.documentElement.style.overflow = 'hidden';
    if (!st.listo) pintarPaso();
    if (!st.slots) cargarSlots();
  }
  function cerrar() {
    ov.classList.remove('on'); document.documentElement.style.overflow = '';
    if (history.replaceState && location.hash === '#diagnostico') history.replaceState(null, '', location.pathname + location.search);
    if (st.listo) return;
    if (st.paso > 1 && st.d.nombre && !st.parcialEnviado) { st.parcialEnviado = true; enviar({ action: 'parcial', estado: 'Abandonó en paso ' + st.paso }); }
  }

  // ----- Formulario -----
  function cabecera(titulo) {
    return '<div class="ag-paso">Paso ' + st.paso + ' de ' + TOTAL + ' · ' + titulo + '</div><div class="ag-bar"><i style="width:' + (st.paso / TOTAL * 100) + '%"></i></div>';
  }
  function nav(txt, ok) {
    return '<div class="ag-nav">' + (st.paso > 1 ? '<button class="ag-back" type="button">Atrás</button>' : '') +
      '<button class="ag-btn" type="submit"' + (ok ? '' : ' disabled') + '>' + txt + '</button></div><div class="ag-err"></div>';
  }

  function pintarPaso() {
    $form.classList.remove('oculto');
    $cal.classList.add('bloq');
    var d = st.d, h;
    if (st.paso === 1) {
      var opts = PAISES.map(function (p) { return '<option value="' + p[1] + '"' + ((d.pais || '+51') === p[1] && (d.paisIso || 'PE') === p[0] ? ' selected' : '') + ' data-iso="' + p[0] + '">' + p[0] + ' ' + p[1] + '</option>'; }).join('');
      h = '<form>' + cabecera('Tus datos') +
        '<label>Nombre y apellido <b>*</b></label><input type="text" name="nombre" autocomplete="name" value="' + esc(d.nombre) + '" required>' +
        '<label>WhatsApp <b>*</b></label><div class="ag-tel"><select name="pais" aria-label="Código de país">' + opts + '</select><input type="tel" name="tel" autocomplete="tel-national" inputmode="tel" placeholder="912 345 678" value="' + esc(d.tel) + '" required></div>' +
        '<label>Correo <b>*</b></label><input type="email" name="email" autocomplete="email" placeholder="tucorreo@gmail.com" value="' + esc(d.email) + '" required>' +
        '<input class="ag-hp" type="text" name="web" tabindex="-1" autocomplete="off">' +
        nav('Continuar', true) + '</form>';
      $form.innerHTML = h;
      var f = $form.querySelector('form');
      f.onsubmit = function (e) {
        e.preventDefault();
        var nombre = f.nombre.value.trim(), tel = f.tel.value.replace(/[^\d]/g, ''), email = f.email.value.trim();
        var err = !nombre || nombre.length < 3 ? 'Escribe tu nombre y apellido.' : tel.length < 7 ? 'Revisa tu número de WhatsApp.' : !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? 'Revisa tu correo.' : '';
        if (err) { $form.querySelector('.ag-err').textContent = err; return; }
        var sel = f.pais.options[f.pais.selectedIndex];
        Object.assign(d, { nombre: nombre, tel: tel, email: email, pais: f.pais.value, paisIso: sel.getAttribute('data-iso'), whatsapp: f.pais.value + ' ' + tel, web: f.web.value });
        ir(2);
      };
      return;
    }
    var P = PASOS[st.paso - 1];
    h = '<form>' + cabecera('Una pregunta') + '<p class="ag-q' + (P.alerta ? ' alerta' : '') + '">' + esc(P.q) + '</p>';
    if (P.tipo === 'texto') {
      h += '<input type="text" name="v" placeholder="' + esc(P.ph) + '" value="' + esc(d[P.id] && d[P.id] !== P.alt ? d[P.id] : '') + '">' +
        '<div class="ag-chips" style="margin-top:12px"><button type="button" class="ag-chip' + (d[P.id] === P.alt ? ' on' : '') + '" data-v="' + esc(P.alt) + '">' + esc(P.alt) + '</button></div>';
    } else {
      var col = P.tipo === 'filtro' ? ' col' : '';
      h += '<div class="ag-chips' + col + '">' + P.op.map(function (o) {
        var v = Array.isArray(o) ? o[0] : o, t = Array.isArray(o) ? o[1] : o;
        return '<button type="button" class="ag-chip' + (d[P.id] === v ? ' on' : '') + '" data-v="' + esc(v) + '">' + esc(t) + '</button>';
      }).join('') + '</div>';
    }
    h += nav(P.final ? 'Elegir horario' : 'Continuar', !!d[P.id]) + '</form>';
    $form.innerHTML = h;
    var form = $form.querySelector('form'), btn = form.querySelector('.ag-btn');
    form.querySelectorAll('.ag-chip').forEach(function (c) {
      c.onclick = function () {
        form.querySelectorAll('.ag-chip').forEach(function (x) { x.classList.remove('on'); });
        c.classList.add('on'); d[P.id] = c.getAttribute('data-v'); btn.disabled = false;
        if (form.v) form.v.value = '';
        if (P.tipo === 'chips') setTimeout(function () { form.requestSubmit ? form.requestSubmit() : form.onsubmit(new Event('submit')); }, 180);
      };
    });
    if (form.v) form.v.oninput = function () {
      var v = form.v.value.trim(); form.querySelectorAll('.ag-chip').forEach(function (x) { x.classList.remove('on'); });
      d[P.id] = v ? (v[0] === '@' ? v : '@' + v) : ''; btn.disabled = !v;
    };
    form.querySelector('.ag-back').onclick = function () { ir(st.paso - 1); };
    form.onsubmit = function (e) {
      if (e && e.preventDefault) e.preventDefault();
      if (!d[P.id]) return;
      if (P.tipo === 'filtro' && d[P.id] === 'No') return descalificar(P);
      if (P.final) return mostrarCalendario();
      ir(st.paso + 1);
    };
  }

  function ir(n) { st.paso = n; pintarPaso(); var i = $form.querySelector('input[type=text],input[type=email]'); if (i && window.innerWidth > 900) i.focus(); }

  function descalificar(P) {
    if (!st.parcialEnviado) { st.parcialEnviado = true; enviar({ action: 'parcial', estado: 'Descalificado: ' + P.id }); }
    $form.innerHTML = '<div class="ag-stop"><p>' + esc(P.no) + '</p><div class="ag-nav"><button class="ag-back" type="button">Atrás</button><button class="ag-btn" type="button">Cerrar</button></div></div>';
    $form.querySelector('.ag-back').onclick = function () { st.parcialEnviado = false; pintarPaso(); };
    $form.querySelector('.ag-btn').onclick = cerrar;
  }

  // ----- Horarios -----
  function cargarSlots() {
    if (demo) { st.slots = slotsDemo(); return; }
    fetch(API + '?action=slots&_=' + Date.now()).then(function (r) { return r.json(); }).then(function (j) {
      st.slots = j.ok ? j.slots : []; if (!j.ok) st.errSlots = j.error;
      if (!$cal.classList.contains('bloq')) pintarCal();
    }).catch(function () { st.slots = []; st.errSlots = 'red'; if (!$cal.classList.contains('bloq')) pintarCal(); });
  }
  function slotsDemo() {
    var out = [], base = new Date(); base.setHours(0, 0, 0, 0);
    for (var i = 1; i <= 21; i++) {
      var d = new Date(base.getTime() + i * 864e5), w = d.getDay();
      if (w === 0 || w === 6) continue;
      ['10:00', '11:00', '12:00', '16:00', '17:00', '18:00'].forEach(function (h, k) {
        if ((i + k) % 3 === 0) return;
        var x = new Date(d); x.setHours(+h.slice(0, 2), 0, 0, 0); out.push(x.toISOString());
      });
    }
    return out;
  }
  function porDia() {
    var m = {};
    (st.slots || []).forEach(function (s) { var k = claveDia(new Date(s)); (m[k] = m[k] || []).push(s); });
    return m;
  }

  function pintarCalVacio() {
    var hoy = new Date(), h = '<div class="ag-mes"><button disabled>‹</button><b>' + cap(fmt(hoy, { month: 'long' })) + '</b><button disabled>›</button></div><div class="ag-grid">';
    ['DO', 'LU', 'MA', 'MI', 'JU', 'VI', 'SÁ'].forEach(function (x) { h += '<span>' + x + '</span>'; });
    for (var i = 1; i <= 35; i++) h += '<button class="ag-d' + (i % 3 ? ' ok' : '') + '">' + ((i % 31) || 31) + '</button>';
    $cal.querySelector('.ag-calin').innerHTML = h + '</div>';
  }

  function mostrarCalendario() {
    $cal.classList.remove('bloq');
    $form.innerHTML = '<div class="ag-paso">Listo, ya tenemos tus datos</div><div class="ag-bar"><i style="width:100%"></i></div><p class="ag-q">Solo falta elegir el día y la hora de tu sesión.</p><div class="ag-nav"><button class="ag-back" type="button">Atrás</button></div>';
    $form.querySelector('.ag-back').onclick = function () { st.slot = null; pintarPaso(); };
    pintarCal();
  }

  function pintarCal() {
    var c = $cal.querySelector('.ag-calin');
    if (!st.slots) { c.innerHTML = '<div class="ag-cargando">Cargando horarios disponibles…</div>'; return; }
    var m = porDia(), dias = Object.keys(m).sort();
    if (!dias.length) {
      c.innerHTML = '<div class="ag-cargando">' + (st.errSlots ? 'No pudimos cargar la agenda. Intenta de nuevo en un momento.' : 'Por ahora no hay horarios libres. Vuelve a intentarlo en unos días.') + '</div>';
      return;
    }
    if (!st.mes) { var p = dias[0].split('-'); st.mes = [+p[0], +p[1]]; }
    if (!st.dia) st.dia = dias[0];
    var y = st.mes[0], mo = st.mes[1], primero = new Date(Date.UTC(y, mo - 1, 1, 12));
    var ini = new Date(Date.UTC(y, mo - 1, 1)).getUTCDay(), nd = new Date(Date.UTC(y, mo, 0)).getUTCDate();
    var minMes = dias[0].slice(0, 7), maxMes = dias[dias.length - 1].slice(0, 7), cur = y + '-' + String(mo).padStart(2, '0');
    var h = '<div class="ag-mes"><button class="ag-pm"' + (cur <= minMes ? ' disabled' : '') + ' aria-label="Mes anterior">‹</button><b>' +
      cap(new Intl.DateTimeFormat('es-PE', { month: 'long', timeZone: 'UTC' }).format(primero)) + ' ' + y +
      '</b><button class="ag-nm"' + (cur >= maxMes ? ' disabled' : '') + ' aria-label="Mes siguiente">›</button></div><div class="ag-grid">';
    ['DO', 'LU', 'MA', 'MI', 'JU', 'VI', 'SÁ'].forEach(function (x) { h += '<span>' + x + '</span>'; });
    for (var i = 0; i < ini; i++) h += '<i></i>';
    for (var dd = 1; dd <= nd; dd++) {
      var k = cur + '-' + String(dd).padStart(2, '0'), ok = !!m[k];
      h += '<button class="ag-d' + (ok ? ' ok' : '') + (k === st.dia ? ' sel' : '') + '"' + (ok ? ' data-k="' + k + '"' : ' disabled') + '>' + dd + '</button>';
    }
    h += '</div><p class="ag-tz">Horarios en tu hora local (' + esc(TZ.replace(/_/g, ' ')) + ').</p><div class="ag-horas"></div>';
    c.innerHTML = h;
    c.querySelectorAll('.ag-d.ok').forEach(function (b) { b.onclick = function () { st.dia = b.getAttribute('data-k'); st.slot = null; pintarCal(); }; });
    var pm = c.querySelector('.ag-pm'), nm = c.querySelector('.ag-nm');
    pm.onclick = function () { st.mes = mo === 1 ? [y - 1, 12] : [y, mo - 1]; pintarCal(); };
    nm.onclick = function () { st.mes = mo === 12 ? [y + 1, 1] : [y, mo + 1]; pintarCal(); };
    pintarHoras(c.querySelector('.ag-horas'), m[st.dia] || []);
  }

  function pintarHoras(box, lista) {
    if (!lista.length) { box.innerHTML = ''; return; }
    if (st.slot) return pintarConfirmar(box);
    box.innerHTML = '<h4>' + cap(fmt(new Date(lista[0]), { weekday: 'long', day: 'numeric', month: 'long' })) + '</h4><div class="ag-hs">' +
      lista.map(function (s) { return '<button class="ag-h" data-s="' + s + '">' + fmt(new Date(s), { hour: 'numeric', minute: '2-digit', hour12: true }) + '</button>'; }).join('') + '</div>';
    box.querySelectorAll('.ag-h').forEach(function (b) { b.onclick = function () { st.slot = b.getAttribute('data-s'); pintarConfirmar(box); }; });
  }

  function pintarConfirmar(box) {
    var s = new Date(st.slot), d = st.d;
    box.innerHTML = '<div class="ag-conf"><b>' + cap(fmt(s, { weekday: 'long', day: 'numeric', month: 'long' })) + '</b>' +
      fmt(s, { hour: 'numeric', minute: '2-digit', hour12: true }) + ' · ' + DURACION + ' min · Google Meet <a href="#" class="ag-cambiar" style="float:right;color:#0E2A56;font-weight:700">Cambiar</a></div>' +
      '<div style="font-size:13.5px;color:#5E7184;line-height:1.6">' + esc(d.nombre) + '<br>' + esc(d.whatsapp) + '<br>' + esc(d.email) + '</div>' +
      '<label class="ag-check"><input type="checkbox" class="ag-cf"> Confirmo que asistiré a la sesión y que, si no puedo, avisaré con anticipación.</label>' +
      '<button class="ag-btn" type="button" disabled style="width:100%">Confirmar mi sesión</button><div class="ag-err"></div>';
    var btn = box.querySelector('.ag-btn');
    box.querySelector('.ag-cf').onchange = function (e) { btn.disabled = !e.target.checked; };
    box.querySelector('.ag-cambiar').onclick = function (e) { e.preventDefault(); st.slot = null; pintarCal(); };
    btn.onclick = function () { reservar(btn, box.querySelector('.ag-err')); };
  }

  function enviar(extra) {
    if (demo) return Promise.resolve({ ok: true, meet: '' });
    var d = st.d, body = Object.assign({ nombre: d.nombre, whatsapp: d.whatsapp, email: d.email, sector: d.sector, dedica: d.dedica, desafio: d.desafio,
      comisiones: d.comisiones, instagram: d.instagram, avanzar: d.avanzar, compromiso: d.compromiso, fuente: d.fuente, web: d.web }, extra);
    return fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) }).then(function (r) { return r.json(); });
  }

  function reservar(btn, err) {
    if (st.enviando) return;
    st.enviando = true; btn.disabled = true; btn.textContent = 'Agendando…'; err.textContent = '';
    enviar({ action: 'reservar', slot: st.slot }).then(function (j) {
      st.enviando = false;
      if (j.ok) return exito(j);
      err.textContent = j.error || 'No se pudo agendar. Intenta otra vez.';
      btn.textContent = 'Confirmar mi sesión'; btn.disabled = false;
      if (j.ocupado) { st.slot = null; st.slots = null; st.dia = null; cargarSlots(); setTimeout(pintarCal, 1500); }
    }).catch(function () {
      st.enviando = false; err.textContent = 'Hubo un problema de conexión. Intenta otra vez.';
      btn.textContent = 'Confirmar mi sesión'; btn.disabled = false;
    });
  }

  function exito(j) {
    st.listo = true;
    if (window.fbq) fbq('track', 'Schedule', { content_name: 'Sesion de diagnostico' });
    var s = new Date(st.slot), fin = new Date(s.getTime() + DURACION * 6e4), n = st.d.nombre.split(' ')[0];
    ov.querySelector('.ag').innerHTML = '<button class="ag-x" aria-label="Cerrar">×</button><div class="ag-ok"><div class="ic">' + IC.check + '</div>' +
      '<h3>Listo, ' + esc(n) + ', quedó agendada</h3><p>Te enviamos la invitación con el enlace de Google Meet a <b>' + esc(st.d.email) + '</b>. Acéptala para tenerla en tu calendario. Te escribiremos por WhatsApp para confirmar.</p>' +
      '<div class="ag-conf"><b>Sesión de diagnóstico</b>' + cap(fmt(s, { weekday: 'long', day: 'numeric', month: 'long' })) + '<br>' +
      fmt(s, { hour: 'numeric', minute: '2-digit', hour12: true }) + ' a ' + fmt(fin, { hour: 'numeric', minute: '2-digit', hour12: true }) + ' (' + esc(TZ.replace(/_/g, ' ')) + ')</div>' +
      '<button class="ag-btn" type="button">Volver a la página</button></div>';
    ov.querySelector('.ag-x').onclick = cerrar;
    ov.querySelector('.ag-ok .ag-btn').onclick = cerrar;
  }

  // ----- Conexión con la página -----
  function init() {
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('.js-diag, .js-diag-link, a[href="#diagnostico"]');
      if (a) abrir(e);
    });
    if (location.hash === '#diagnostico') abrir();
    window.addEventListener('hashchange', function () { if (location.hash === '#diagnostico') abrir(); });
    window.abrirDiagnostico = abrir;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
