// Espacios: la plata separada por propósito (Principal para el día a día y, aparte, ahorro, viaje, negocio…).
// Esta capa va entre la app y la base de datos: la app solo ve lo del espacio activo y lo nuevo queda en él.
// Principal es espacio_id vacío (null): así todo lo que ya existía sigue en Principal.
// Funciona en el navegador (window.NovaEspacios) y en Node (require) para las pruebas.
(function (raiz) {
  "use strict";

  // Tablas que se separan por espacio. Lo demás (categorías, metas, deudas, perfil…) es igual en todos.
  var POR_ESPACIO = ["movimientos", "cuentas", "limites", "programados", "frecuentes"];
  var CAMPOS_PRESUPUESTO = ["presupuesto_monto", "presupuesto_ciclo"];
  var ICONOS = {
    principal: { emoji: "👛", color: "#14b8a6", nombre: "Principal" },
    ahorro: { emoji: "🐷", color: "#6d5bd0", nombre: "Ahorro" },
    viaje: { emoji: "✈️", color: "#f59e0b", nombre: "Viaje" },
    negocio: { emoji: "💼", color: "#1d7bf0", nombre: "Negocio" },
    casa: { emoji: "🏠", color: "#e5483d", nombre: "Casa" },
    estudio: { emoji: "🎓", color: "#0e9f6e", nombre: "Estudio" },
    salud: { emoji: "❤️", color: "#db2777", nombre: "Salud" },
    regalo: { emoji: "🎁", color: "#c2410c", nombre: "Regalos" },
    carro: { emoji: "🚗", color: "#475569", nombre: "Vehículo" }
  };

  function idDe(fila) { return fila && fila.espacio_id != null ? fila.espacio_id : null; }

  function esDueno(espacio, uid) { return !espacio || espacio.user_id == null || espacio.user_id === uid; }

  function esCompartido(espacio, miembros, uid) {
    return !!espacio && (!esDueno(espacio, uid) || (miembros || []).some(function (m) { return m.espacio_id === espacio.id; }));
  }

  function puedeAnotar(espacio, miembros, uid) {
    return esDueno(espacio, uid) || (miembros || []).some(function (m) {
      return m.espacio_id === espacio.id && m.user_id === uid && m.estado === "activo";
    });
  }

  function nombresPorUsuario(miembros, espacios, uid, miNombre) {
    var nombres = Object.create(null);
    (espacios || []).forEach(function (e) {
      if (e.user_id == null) return;
      var fila = (miembros || []).find(function (m) { return m.espacio_id === e.id && m.invitador_nombre; });
      nombres[e.user_id] = fila ? fila.invitador_nombre : nombres[e.user_id] || "Quien creó el espacio";
    });
    (miembros || []).forEach(function (m) {
      if (m.estado === "activo" && m.user_id && m.nombre) nombres[m.user_id] = m.nombre;
    });
    if (uid != null) nombres[uid] = "Tú";
    return nombres;
  }

  function quienAnoto(fila, nombres, uid) {
    var id = fila && fila.anotado_por;
    return id == null || id === uid ? null : (nombres || {})[id] || "Otra persona";
  }

  function montoPositivo(valor) {
    var n = typeof valor === "string" || typeof valor === "number" ? Number(valor) : 0;
    return Number.isFinite(n) && n > 0 ? n : 0;
  }

  function totalMeta(meta, aportes) {
    if (!meta) return 0;
    if (meta.espacio_id == null) return montoPositivo(meta.ahorrado);
    return (aportes || []).reduce(function (total, a) {
      return total + (a && a.meta_id === meta.id ? montoPositivo(a.monto) : 0);
    }, 0);
  }

  function aportesPorPersona(meta, aportes, nombres) {
    var porId = new Map();
    (aportes || []).forEach(function (a) {
      if (!meta || !a || a.meta_id !== meta.id || !montoPositivo(a.monto)) return;
      var id = a.anotado_por == null ? null : a.anotado_por;
      var persona = porId.get(id) || { id: id, nombre: (nombres || {})[id] || "Otra persona", total: 0 };
      persona.total += montoPositivo(a.monto);
      porId.set(id, persona);
    });
    return Array.from(porId.values()).sort(function (a, b) { return b.total - a.total; });
  }

  function invitacionesPendientes(miembros, email) {
    if (typeof email !== "string" || !email) return [];
    return (miembros || []).filter(function (m) {
      return m.estado === "pendiente" && String(m.email || "").toLowerCase() === email.toLowerCase();
    });
  }

  function textoInvitacion(nombreEspacio, email, quien) {
    return "¡Hola! Te invité al espacio «" + nombreEspacio + "» en NOVA. Entra a https://nova-finanzas.vercel.app con el correo " +
      email + " (si no tienes cuenta, crea una con ese mismo correo) y acepta la invitación." + (quien ? " — " + quien : "");
  }

  // Copia de los datos con solo lo del espacio activo. En otro espacio, el presupuesto general es el de ese espacio.
  function filtrar(d, activo) {
    var r = Object.assign({}, d);
    POR_ESPACIO.forEach(function (t) { if (Array.isArray(d[t])) r[t] = d[t].filter(function (f) { return idDe(f) === activo; }); });
    var esp = activo == null ? null : (d.espacios || []).find(function (e) { return e.id === activo; });
    if (esCompartido(esp, d.miembros, d.usuarioId)) {
      r.categorias = (d.categorias || []).filter(function (c) { return c.user_id === esp.user_id; });
      var metas = (d.metas || []).filter(function (m) { return m.espacio_id === activo; });
      var ids = new Set(metas.map(function (m) { return m.id; }));
      r.metas_aportes = (d.metas_aportes || []).filter(function (a) { return a && (a.espacio_id == null || a.espacio_id === activo) && ids.has(a.meta_id); });
      r.metas = metas.map(function (m) { return Object.assign({}, m, { ahorrado: totalMeta(m, r.metas_aportes) }); });
    } else {
      if (d.categorias) r.categorias = d.categorias.filter(function (c) { return c.user_id == null || c.user_id === d.usuarioId; });
      if (d.metas) r.metas = d.metas.filter(function (m) { return m.espacio_id == null; });
      r.metas_aportes = [];
    }
    if (esp && d.perfil) {
      r.perfil = Object.assign({}, d.perfil, { presupuesto_monto: esp.presupuesto_monto, presupuesto_ciclo: esp.presupuesto_ciclo || d.perfil.presupuesto_ciclo });
    }
    return r;
  }

  // Saldo de cada espacio: lo mismo que «Saldo en cuentas» dentro de él (saldo inicial de sus cuentas más lo que
  // entró menos lo que salió de ellas).
  function saldos(d) {
    var s = { principal: 0 }, deCuenta = {};
    (d.espacios || []).forEach(function (e) { s[e.id] = 0; });
    (d.cuentas || []).forEach(function (c) {
      var k = idDe(c) == null ? "principal" : idDe(c);
      if (!(k in s)) return;
      deCuenta[c.id] = k; s[k] += Number(c.saldo_inicial) || 0;
    });
    (d.movimientos || []).forEach(function (m) {
      var k = deCuenta[m.cuenta_id];
      if (k !== undefined) s[k] += (m.tipo === "ingreso" ? 1 : -1) * (Number(m.monto) || 0);
    });
    return s;
  }

  // Las dos mitades de pasar plata de un espacio a otro: sale de uno como gasto y entra al otro como ingreso, unidas
  // por el mismo código. Si las monedas son distintas, "llega" es lo que entra en la moneda del destino.
  function transferencia(o) {
    var codigo = o.codigo, fecha = o.fecha || new Date().toISOString();
    var nota = o.nota || null, sale = Number(o.monto), llega = Number(o.llega != null ? o.llega : o.monto);
    if (!(sale > 0) || !(llega > 0)) throw new Error("El valor debe ser mayor que cero.");
    if (idDe({ espacio_id: o.desde }) === idDe({ espacio_id: o.hacia })) throw new Error("Elige dos espacios distintos.");
    var base = { estado: "pagado", fecha: fecha, nota: nota, transferencia: codigo, categoria_id: o.categoriaId != null ? o.categoriaId : null, etiquetas: [] };
    return [
      Object.assign({}, base, { tipo: "gasto", monto: sale, espacio_id: o.desde == null ? null : o.desde, cuenta_id: o.cuentaDesde, descripcion: "Pasé a " + o.nombreHacia, moneda: o.monedaDesde || "COP" }),
      Object.assign({}, base, { tipo: "ingreso", monto: llega, espacio_id: o.hacia == null ? null : o.hacia, cuenta_id: o.cuentaHacia, descripcion: "Llegó de " + o.nombreDesde, moneda: o.monedaHacia || "COP" })
    ];
  }

  // Envuelve una fuente de datos (Supabase o demostración) para que todo pase por el espacio activo.
  // opciones.activo() da el id del espacio activo (null es Principal).
  function envolver(base, opciones) {
    var ultimo = null;
    function activo() { return opciones.activo(); }
    var soloDueno = "Solo quien creó el espacio puede cambiar esto.";
    var soloAutor = "Solo quien lo anotó (o quien creó el espacio) puede cambiarlo.";
    function uid() { return base.id || (ultimo && ultimo.usuarioId); }
    function espacio(id) {
      return id == null ? null : ((ultimo && ultimo.espacios) || []).find(function (e) { return e.id === id; });
    }
    function miembros() { return (ultimo && ultimo.miembros) || []; }
    function filaActual(tabla, id) {
      return (opciones.fila && opciones.fila(tabla, id)) ||
        (((ultimo && ultimo[tabla]) || []).find(function (f) { return f.id === id; }));
    }
    function rechazarCambio(tabla, id) {
      var fila = filaActual(tabla, id);
      var e = espacio(tabla === "espacios" ? id : fila ? fila.espacio_id : activo());
      if (esDueno(e, uid())) return null;
      if (tabla === "movimientos" || tabla === "metas_aportes") {
        return fila && fila.anotado_por === uid() && puedeAnotar(e, miembros(), uid()) ? null : soloAutor;
      }
      return soloDueno;
    }
    function conEspacio(tabla, fila) {
      var nueva = Object.assign({}, fila);
      delete nueva.anotado_por;
      delete nueva.user_id;
      var actual = espacio(activo());
      if (POR_ESPACIO.indexOf(tabla) >= 0 && activo() != null && !Object.prototype.hasOwnProperty.call(fila, "espacio_id")) nueva.espacio_id = activo();
      if (tabla === "metas" && !Object.prototype.hasOwnProperty.call(fila, "espacio_id") && esCompartido(actual, miembros(), uid())) nueva.espacio_id = activo();
      var destino = espacio(nueva.espacio_id);
      if (tabla === "movimientos" && nueva.transferencia && esCompartido(destino, miembros(), uid())) {
        throw new Error("Los espacios compartidos no se usan para pasar plata.");
      }
      if (!esDueno(actual, uid()) && ["limites", "programados", "frecuentes", "cuentas", "metas"].includes(tabla)) throw new Error(soloDueno);
      var invitada = !esDueno(actual, uid()) && (tabla === "movimientos" || tabla === "metas_aportes");
      if (invitada) {
        if (!puedeAnotar(actual, miembros(), uid()) || (destino && destino.id !== actual.id)) throw new Error(soloDueno);
        nueva.user_id = actual.user_id;
        nueva.espacio_id = actual.id;
        if (tabla === "movimientos") {
          var cuenta = ((ultimo && ultimo.cuentas) || []).find(function (c) { return c.espacio_id === actual.id; });
          if (!cuenta) throw new Error("Este espacio necesita una cuenta para poder anotar.");
          if (nueva.transferencia || (nueva.tipo !== "gasto" && nueva.tipo !== "ingreso")) throw new Error("Aquí puedes anotar gastos e ingresos.");
          nueva.cuenta_id = cuenta.id;
        }
      } else if (!esDueno(destino, uid())) {
        throw new Error(soloDueno);
      } else if (tabla === "metas_aportes" && destino && destino.user_id != null) {
        nueva.user_id = destino.user_id;
      }
      return nueva;
    }
    function escribir(fn, compartido) {
      return Promise.resolve().then(fn).catch(function (err) {
        if (compartido || /row.level security|permission denied/i.test(err.message)) throw new Error("No se pudo hacer. Intenta de nuevo.");
        throw err;
      });
    }
    var f = Object.assign({}, base, {
      cargar: function (destino) {
        var explicito = arguments.length > 0;
        return base.cargar().then(function (d) {
          ultimo = d.usuarioId == null && base.id ? Object.assign({}, d, { usuarioId: base.id }) : d;
          var id = explicito ? destino : activo();
          if (id != null && !(ultimo.espacios || []).some(function (e) { return e.id === id; })) {
            if (!explicito && opciones.alPerder) opciones.alPerder();
            id = null;
          }
          return filtrar(ultimo, id);
        });
      },
      crear: function (tabla, fila) {
        try { fila = conEspacio(tabla, fila); } catch (err) { return Promise.reject(err); }
        return escribir(function () { return base.crear(tabla, fila); }, esCompartido(espacio(fila.espacio_id), miembros(), uid()));
      },
      crearVarios: function (tabla, filas) {
        try { filas = filas.map(function (x) { return conEspacio(tabla, x); }); } catch (err) { return Promise.reject(err); }
        var compartido = filas.some(function (x) { return esCompartido(espacio(x.espacio_id), miembros(), uid()); });
        return escribir(function () { return base.crearVarios(tabla, filas); }, compartido);
      },
      actualizar: function (tabla, id, cambios) {
        var restringida = POR_ESPACIO.includes(tabla) || ["metas", "metas_aportes", "espacios"].includes(tabla);
        var motivo = restringida && rechazarCambio(tabla, id);
        if (motivo) return Promise.reject(new Error(motivo));
        var fila = filaActual(tabla, id);
        var e = espacio(tabla === "espacios" ? id : fila ? fila.espacio_id : activo());
        cambios = Object.assign({}, cambios);
        delete cambios.anotado_por;
        delete cambios.user_id;
        if (tabla === "movimientos" && fila && Object.prototype.hasOwnProperty.call(cambios, "espacio_id") &&
            (fila.espacio_id == null ? null : fila.espacio_id) !== cambios.espacio_id) {
          var destino = espacio(cambios.espacio_id);
          if (fila.transferencia || (cambios.espacio_id != null && !destino) || !esDueno(destino, uid()) ||
              esCompartido(e, miembros(), uid()) || esCompartido(destino, miembros(), uid())) {
            return Promise.reject(new Error("No se puede mover este movimiento a otro espacio."));
          }
        }
        if (!esDueno(e, uid())) {
          if (tabla === "metas_aportes") return Promise.reject(new Error(soloDueno));
          delete cambios.espacio_id;
          delete cambios.transferencia;
        }
        if (tabla === "metas" && fila && fila.espacio_id != null) delete cambios.ahorrado;
        return escribir(function () { return base.actualizar(tabla, id, cambios); }, esCompartido(e, miembros(), uid()));
      },
      borrar: function (tabla, id) {
        var restringida = POR_ESPACIO.includes(tabla) || ["metas", "metas_aportes", "espacios"].includes(tabla);
        var motivo = restringida && rechazarCambio(tabla, id);
        if (motivo) return Promise.reject(new Error(motivo));
        var fila = filaActual(tabla, id);
        var e = espacio(tabla === "espacios" ? id : fila ? fila.espacio_id : activo());
        return escribir(function () { return base.borrar(tabla, id); }, esCompartido(e, miembros(), uid()));
      },
      // En otro espacio, el presupuesto general se guarda en ese espacio y no en el perfil de la persona.
      guardarPerfil: function (cambios) {
        var id = activo();
        if (id == null) return base.guardarPerfil(cambios);
        if (!esDueno(espacio(id), uid()) && CAMPOS_PRESUPUESTO.some(function (k) {
          return Object.prototype.hasOwnProperty.call(cambios, k);
        })) return Promise.reject(new Error(soloDueno));
        var delEspacio = {}, delPerfil = {};
        Object.keys(cambios).forEach(function (k) { (CAMPOS_PRESUPUESTO.indexOf(k) >= 0 ? delEspacio : delPerfil)[k] = cambios[k]; });
        var p1 = Object.keys(delPerfil).length ? base.guardarPerfil(delPerfil) : Promise.resolve(ultimo && ultimo.perfil);
        var p2 = Object.keys(delEspacio).length ? base.actualizar("espacios", id, delEspacio) : Promise.resolve(null);
        return Promise.all([p1, p2]).then(function (r) {
          var perfil = r[0] || {};
          if (ultimo) {
            ultimo.perfil = perfil;
            if (r[1]) ultimo.espacios = (ultimo.espacios || []).map(function (e) { return e.id === id ? r[1] : e; });
          }
          var esp = ultimo && (ultimo.espacios || []).find(function (e) { return e.id === id; });
          return Object.assign({}, perfil, esp ? { presupuesto_monto: esp.presupuesto_monto, presupuesto_ciclo: esp.presupuesto_ciclo || perfil.presupuesto_ciclo } : {});
        });
      },
      todo: function () { return ultimo; }
    });
    return f;
  }

  var api = { POR_ESPACIO: POR_ESPACIO, ICONOS: ICONOS, filtrar: filtrar, saldos: saldos, transferencia: transferencia, envolver: envolver,
    esDueno: esDueno, esCompartido: esCompartido, puedeAnotar: puedeAnotar, nombresPorUsuario: nombresPorUsuario,
    quienAnoto: quienAnoto, totalMeta: totalMeta, aportesPorPersona: aportesPorPersona,
    invitacionesPendientes: invitacionesPendientes, textoInvitacion: textoInvitacion };
  if (typeof module === "object" && module.exports) module.exports = api;
  else raiz.NovaEspacios = api;
})(typeof window !== "undefined" ? window : this);
