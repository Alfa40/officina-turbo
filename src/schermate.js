// Le schermate del gioco (macchinario, magazzino, ufficio, fabbrica) dentro la finestra a schede (finestra.js).
// Ogni scheda mostra una cosa sola. I numeri vengono da dati.json, i testi da lingue/it.json (capannone.*).
export function creaSchermate(X) {
  const { C, K, G, TX, FIN, OB } = X
  const fmt = (n, d = 1) => (Math.round(n * 10 ** d) / 10 ** d).toLocaleString('it', { maximumFractionDigits: d })
  const S = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`
  const ICO = {
    tempo: S('<circle cx="12" cy="13" r="8"/><path d="M12 8.500V13l3 2M9.500 3h5"/>'),
    ritmo: S('<path d="M4 18a8 8 0 1 1 16 0"/><path d="M12 18l4-6"/>'),
    pezzi: S('<path d="M12 3l8 4.500v9L12 21l-8-4.500v-9z"/><path d="M12 12l8-4.500M12 12L4 7.500M12 12v9"/>'),
    stella: S('<path d="M12 3.500l2.600 5.400 5.900.8-4.300 4.100 1 5.800L12 16.800 6.800 19.600l1-5.800L3.500 9.700l5.900-.8z"/>'),
    freccia: S('<path d="M5 12h14M13 6l6 6-6 6"/>'),
    moneta: X.moneta,
    gemma: '<svg viewBox="0 0 24 24"><path d="M7 3.500h10l4 5.500-9 11.500L3 9z" fill="#5fa8e6"/><path d="M3 9h18M9 3.500L7.500 9 12 20.500M15 3.500L16.500 9 12 20.500" fill="none" stroke="#e8f4ff" stroke-width="1.100" stroke-linejoin="round"/></svg>',
    ok: S('<path d="M5 12.500l4.500 4.500 9.500-10"/>'),
    lavori: S('<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.100 2.100M16.300 16.300l2.100 2.100M5.600 18.400l2.100-2.100M16.300 7.700l2.100-2.100"/>'),
    camion: S('<path d="M2 6.500h12V16H2zM14 10h4l3.500 3.500V16H14z"/><circle cx="7" cy="18.500" r="2"/><circle cx="17" cy="18.500" r="2"/>'),
    video: '<svg viewBox="0 0 24 24"><rect x="2" y="4.500" width="20" height="15" rx="4.500" fill="currentColor"/><path d="M10 8.800v6.400l5.400-3.200z" fill="#e58a1f"/></svg>'
  }
  const tile = (ico, num, nome) => `<div>${ico}<b>${num}</b><small>${nome}</small></div>`
  const barra = (nome, q, testo, verde) => `<div><span>${nome}</span><small>${testo}</small><div class="bar${verde ? ' verde' : ''}"><i style="width:${Math.round(Math.max(0, Math.min(1, q)) * 100)}%"></i></div></div>`
  const stadio = (s) => TX.stadi[s] || s
  const riga = (img, nome, sotto, destra) => `<div class="scheda-riga">${img}<div class="nome"><b>${nome}</b>${sotto ? `<span>${sotto}</span>` : ''}</div>${destra || ''}</div>`
  const imm = (f) => `<img src="${f}" alt="" width="56" height="56">`
  const lucchetto = (l) => `<span class="prezzo chiuso">${TX.livello} ${l}</span>`
  const lavorano = () => G.macchine.filter((m) => !m.edificio)

  // ---------- reparti: catene di macchinari collegate dai pezzi (cosa esce da uno ed entra nell'altro), come nell'officina ----------
  const reparti = (() => {
    const M = C.macchine
    const nomi = Object.keys(M)
    const padre = Object.fromEntries(nomi.map((n) => [n, n]))
    const radice = (n) => (padre[n] === n ? n : (padre[n] = radice(padre[n])))
    const unisci = (a, b) => { if (M[a] && M[b]) padre[radice(a)] = radice(b) }
    const ingressi = (m) => [...(m.entra || []), ...[].concat(m.usa || []), ...[].concat(m.oppure || [])]
    for (const a of nomi) {
      for (const b of nomi) if (a !== b && ingressi(M[b]).includes(M[a].esce)) unisci(a, b)
      for (const x of ingressi(M[a])) unisci(a, C.materiali[x]?.daMacchina)
    }
    const gruppi = {}
    for (const n of nomi) (gruppi[radice(n)] ??= []).push(n)
    return Object.values(gruppi).map((lista) => {
      lista.sort((a, b) => M[a].livello - M[b].livello || M[a].prezzo - M[b].prezzo) // in ordine di sblocco
      // il nome del reparto lo dà il macchinario il cui prodotto non serve più a nessuno (nemmeno come materiale, vedi la gomma della rifilatrice)
      const finale = lista.find((a) => !lista.some((b) => ingressi(M[b]).includes(M[a].esce))) || lista.at(-1)
      return { finale, lista, livello: M[lista[0]].livello }
    }).sort((a, b) => a.livello - b.livello)
  })()
  // reparti aperti nella lista dell'ufficio: la scelta del giocatore vince; se non ha scelto, si aprono quelli con un
  // macchinario nuovo da comprare (sbloccato e non ancora nel capannone: il primo), altrimenti l'ultimo reparto sbloccato
  const repartoScelto = new Map()
  const nuovo = (k) => X.sbloccato(C.macchine[k].livello) && !lavorano().some((m) => m.nome === k)
  // l'ufficio mostra solo i reparti del luogo dove si e' (ruote o freni): l'altro e' un altro posto
  const luogoDi = (k) => Object.values(C.reparti).find((r) => Object.values(r.capannoni).some((c) => c.macchine.includes(k)))?.luogo || 1
  const qui = () => reparti.filter((r) => luogoDi(r.lista[0]) === G.luogo)
  const repartoAperto = (r) => {
    if (repartoScelto.has(r.finale)) return repartoScelto.get(r.finale)
    const conNovita = qui().find((x) => x.lista.some(nuovo)) // solo il primo, così la lista resta corta
    if (conNovita) return r === conNovita
    return r === qui().findLast((x) => X.sbloccato(x.livello))
  }
  const FRECCIA_GIU = S('<path d="M6 9l6 6 6-6"/>')

  // ---------- numeri di un macchinario ----------
  const durata = (m, liv = m.livello) => C.macchine[m.nome].tempo / (1 + 0.15 * (liv - 1))
  const reali = (m) => { // pezzi al minuto visti davvero (ultimi 3 minuti)
    const ora = Date.now()
    const fin = Math.min(180000, Math.max(60000, ora - (m.nato || ora)))
    return (m.log || []).filter((t) => ora - t < fin).length / (fin / 60000)
  }
  const pezzo = (m) => K.valore({ ...K.lavora(m.nome), stelle: 4, modello: m.modello })
  const chance4 = (liv) => Math.min(0.85, 0.35 + 0.08 * liv)
  function statoDi(m) {
    if (m.su) return ['attesa', TX.ui.spostato]
    if (!m.operaio) return ['attesa', TX.ui.nessunOperaio] // il lavoro a mano c'è solo negli ordini speciali
    if (m.motivo) return ['ferma', TX[m.motivo]]
    return m.operaio.stato === 'lavora' ? ['', TX.ui.lavora] : ['', TX.ui.attende]
  }

  // vendere cancella il macchinario: prima si chiede conferma, con il ricavo scritto
  function confermaVendita(m) {
    const v = X.valoreVendita(m)
    const html = () => `<div class="grande">${X.moneta}<b>${X.corto(v)}</b></div><div class="barre"><button class="barra forte" data-az="si">${TX.vendita.tasto}</button><button class="barra" data-az="no">${TX.vendita.no}</button></div>`
    FIN.apri({
      chiave: `vendi${m.id}`, titolo: TX.macchine[m.nome],schede: [{ id: 'v', nome: TX.vendita.titolo, html }],
      az: { si() { FIN.chiudi(); X.vendiMacchina(m) }, no() { macchina(m, 'opzioni') } }
    })
  }

  // ---------- macchinario: Info, Migliora, Opzioni ----------
  function macchina(m, scheda) {
    const k = C.macchine[m.nome]
    // chi porta pezzi a questo macchinario e dove lascia i finiti (ricavato da dati.json); quelli non ancora posati hanno il bordo tratteggiato
    const posato = (j) => lavorano().some((x) => x.nome === j)
    const chipC = ([j]) => `<span class="chip${posato(j) ? '' : ' manca'}">${imm(`img/macchina-${j}.webp`)}<small>${TX.macchine[j]}</small></span>`
    const collegati = () => {
      const ingressi = [...k.entra, ...[].concat(k.oppure || [])]
      const prima = Object.entries(C.macchine).filter(([j, x]) => j !== m.nome && ingressi.includes(x.esce))
      const mat = [...new Set([k.usa, ...[].concat(k.oppure || [])].filter((x) => x && C.materiali[x]))].map((x) => `<span class="chip">${imm(`img/materiale-${x}.webp`)}<small>${TX.materiali[x]}</small></span>`)
      const dopo = Object.entries(C.macchine).filter(([j, x]) => j !== m.nome && x.entra.includes(k.esce))
      return `<div class="titoletto">${TX.tecnica.prima}</div><div class="catena">${mat.join('')}${prima.map(chipC).join('')}</div>
        <div class="titoletto">${TX.tecnica.dopo}</div><div class="catena">${dopo.map(chipC).join('')}<span class="chip">${ICO.camion}<small>${TX.tecnica.camion}</small></span></div>`
    }
    const info = () => {
      const [cl, testo] = statoDi(m)
      const r = reali(m)
      const teorico = 60 / durata(m)
      const da = k.gruppi ? k.gruppi.map((g) => stadio(g.at(-1))).join(' + ') : k.entra.length ? k.entra.map(stadio).join(' / ') : [k.usa, ...[].concat(k.oppure || [])].filter(Boolean).map((x) => TX.materiali[x]).join(' / ')
      const mat = X.materialiPer(m).map((x) => barra(TX.materiali[x], (m.mat[x] || 0) / C.porta, `${m.mat[x] || 0} · ${G.mat[x] || 0}`, true)).join('')
      return `<div class="stato ${cl}"><i></i>${testo}</div>
        <div class="numeri">${tile(ICO.tempo, `${fmt(durata(m))} ${TX.ui.secondi}`, TX.ui.tempoPezzo)}${tile(ICO.ritmo, fmt(r), TX.ui.alMinuto)}
          ${tile(ICO.moneta, X.corto(pezzo(m) * r * 60), TX.ui.soldiOra)}${tile(ICO.pezzi, X.corto(m.fatti), TX.ui.pezziFatti)}</div>
        <div class="passaggio"><span>${da}</span>${ICO.freccia}<span>${stadio(k.esce)}</span></div>
        ${collegati()}
        <div class="barre">${barra(TX.ui.resa, teorico ? r / teorico : 0, `${fmt(r)} / ${fmt(teorico)}`)}${m.operaio ? barra(TX.ui.qualita, chance4(m.operaio.livello), `${Math.round(chance4(m.operaio.livello) * 100)}%`, true) : ''}${mat}</div>`
    }
    const migliora = () => {
      const pm = X.costoMigl(m.livello, m.nome)
      const alMassimo = m.livello >= C.livelloMassimoMacchina
      const card = alMassimo
        ? `<div class="stato"><i></i>${TX.ui.macchina} ${TX.ui.livelloN} ${m.livello} · ${TX.ui.massimo}</div>`
        : riga('', `${TX.ui.macchina} ${TX.ui.livelloN} ${m.livello}`, `${TX.ui.tempoPezzo}: ${fmt(durata(m))} → ${fmt(durata(m, m.livello + 1))} ${TX.ui.secondi}`, X.tasto('migliora', TX.migliora, 'macchina', pm))
      const o = m.operaio
      const op = o
        ? riga('', `${TX.ui.operaio} ${TX.ui.livelloN} ${o.livello}`, `${TX.ui.qualita}: ${Math.round(chance4(o.livello) * 100)}% → ${Math.round(chance4(o.livello + 1) * 100)}%`, X.tasto('migliora', TX.migliora, 'operaio', X.costoMigl(o.livello, m.nome)))
        : riga('', TX.ui.nessunOperaio, `${TX.ui.qualita}`, X.tasto('assumi', TX.assumi, '', X.costoOperaio(m.nome)))
      return `${card}${op}`
    }
    const opzioni = () => {
      const r = []
      if (X.sbloccato(C.nastro.livello)) r.push(riga(imm('img/macchina-rulli.webp'), TX.nastro, `${X.corto(C.nastro.pezzo)} ${TX.aPezzo}`, X.tasto('disegna', TX.disegna)))
      r.push(riga('', TX.ui.sposta, '', X.tasto('sposta', TX.ui.sposta)))
      if (m.nome === 'smontagomme') {
        const mod = Object.entries(C.ruote).filter(([, v]) => X.sbloccato(v.livello))
        const scelto = m.modello || 'citta'
        if (mod.length > 1) r.push(`<div class="titoletto">${TX.ui.modello}</div>` + mod.map(([q, v]) => `<button class="riga${q === scelto ? ' scelta' : ''}" data-az="modello" data-v="${q}">${X.iconaRuota(q)}
          <div class="nome"><b>${TX.ruote[q]}</b><span>${v.cerchio ? TX.soloLega : `x${String(v.valore).replace('.', ',')}`}</span></div></button>`).join(''))
      }
      const no = X.nonSiVende(m)
      r.push(riga('', TX.vendita.titolo, no || TX.vendita.info, no ? '' : X.tasto('vendi', TX.vendita.tasto)))
      return r.join('')
    }
    FIN.apri({
      chiave: `m${m.id}`, titolo: TX.macchine[m.nome], scheda,
      schede: [{ id: 'info', nome: TX.scheda.info, html: info, vivo: true }, { id: 'migliora', nome: TX.scheda.migliora, html: migliora }, { id: 'opzioni', nome: TX.scheda.opzioni, html: opzioni, vivo: true }],
      az: {
        migliora(v) {
          if (v === 'operaio') { if (!m.operaio || !X.paga(X.costoMigl(m.operaio.livello, m.nome))) return; m.operaio.livello++ } else { if (!X.paga(X.costoMigl(m.livello, m.nome))) return; m.livello++ }
          X.salva(); macchina(m, 'migliora'); X.segna?.('migliora')
        },
        assumi() { if (!X.paga(X.costoOperaio(m.nome))) return; X.assumi(m); X.salva(); macchina(m, 'migliora') },
        disegna() { FIN.chiudi(); X.modoNastro(true) },
        sposta() { FIN.chiudi(); X.solleva(m); X.aggiornaSegni() },
        vendi() { confermaVendita(m) },
        modello(v) { m.modello = v; X.salva(); X.segna?.(`modello:${v}`); macchina(m, 'opzioni') }
      }
    })
  }

  // ---------- magazzino: Scorte, Migliora ----------
  function magazzino(scheda, nome = 'magazzino') {
    X.segna?.('magazzino')
    const m = X.ED[nome] || X.ED.magazzino
    const L = C.edifici[m.nome].livelli
    const inArrivo = (k) => G.ordini.filter((o) => o.k === k).reduce((a, o) => a + o.n, 0)
    const max = () => X.livelloMag(m).scorta
    const rullo = () => (X.sbloccato(C.nastro.livello) ? riga(imm('img/macchina-rulli.webp'), TX.rulloMat, `${X.corto(C.nastro.pezzo)} ${TX.aPezzo}`, X.tasto('disegna', TX.disegna)) : '')
    const quanti = () => (X.tutAttivo() ? C.ordina : G.quant)
    const scorte = () => (X.tutAttivo() ? '' : riga('', TX.quant.titolo, '', `<button class="tasto forte" data-az="quant">x${G.quant}</button>`)) + X.tipiMag(m).filter((k) => X.sbloccato(C.materiali[k].livello)).map((k) => {
      const n = G.mat[k] || 0
      const q = quanti()
      const prezzo = C.materiali[k].prezzo * q
      const bloccato = n + inArrivo(k) + q > max() || G.soldi < prezzo
      return `<div class="scheda-riga">${imm(`img/materiale-${k}.webp`)}<div class="nome"><b>${TX.materiali[k]}</b><span>${X.corto(n)} / ${max()}${inArrivo(k) ? ` +${inArrivo(k)}` : ''}</span>
        <div class="bar"><i style="width:${Math.round(Math.min(1, n / max()) * 100)}%"></i></div></div>${bloccato ? `<span class="prezzo chiuso">${q > 1 ? `x${q} ` : ''}${X.moneta}${X.corto(prezzo)}</span>` : X.tasto('ordina', `${q > 1 ? `x${q}` : q}`, k, prezzo)}</div>`
    }).join('')
    const migliora = () => {
      const t = `<div class="numeri">${tile(ICO.pezzi, m.livello, TX.livello)}${tile(ICO.pezzi, max(), TX.scorta)}</div>${rullo()}`
      if (m.livello >= L.length) return `${t}<div class="stato"><i></i>${TX.ui.massimo}</div>`
      const p = L[m.livello]
      const nuovo = p.tipi[0]
      const cresce = p.misura !== X.livelloMag(m).misura
      const card = riga(imm(nuovo ? `img/materiale-${nuovo}.webp` : 'img/edificio-capanno.webp'), `${TX.livello} ${m.livello + 1}`,
        `${TX.scorta}: ${max()} → ${p.scorta}${nuovo ? ` · ${TX.sbloccaTipo}: ${TX.materiali[nuovo]}` : ''}${cresce ? ` · ${TX.ingrandisce}` : ''}`, X.tasto('potenzia', TX.potenzia, '', p.prezzo))
      const dopo = []
      L.forEach((l, i) => { if (i >= m.livello) for (const k of l.tipi) dopo.push(`<div class="passaggio"><span>${TX.materiali[k]}</span><span>${TX.ui.blocco} ${i + 1}</span></div>`) })
      return `${t}${card}${dopo.join('')}`
    }
    // riordino automatico: dal livello 5 si assume il magazziniere, poi per ogni materiale si sceglie quando e quanto ordinare
    const R = C.riordino
    const auto = () => {
      if (!G.magazziniere) return G.soldi >= R.prezzo ? riga('', TX.magazziniere, '', X.tasto('assumiMag', TX.assumi, '', R.prezzo)) : `<div class="stato attesa"><i></i>${X.moneta}${X.corto(R.prezzo)}</div>`
      const passo = (k, campo, v) => `<span class="coppia" style="display:inline-flex;align-items:center;gap:6px"><button class="tasto" data-az="autoMeno" data-v="${k}:${campo}" aria-label="-">-</button><b>${v}</b><button class="tasto" data-az="autoPiu" data-v="${k}:${campo}" aria-label="+">+</button></span>`
      return X.tipiMag(m).filter((k) => X.sbloccato(C.materiali[k].livello)).map((k) => {
        const a = X.autoRegola(k)
        return `<div class="scheda-riga" style="flex-wrap:wrap">${imm(`img/materiale-${k}.webp`)}<div class="nome"><b>${TX.materiali[k]}</b></div><button class="tasto${a.on ? ' forte' : ''}" data-az="autoOnOff" data-v="${k}">${a.on ? TX.impost.si : TX.impost.no}</button>
          <div class="nome" style="flex-basis:100%;flex-direction:row;align-items:center;gap:8px"><span>${TX.riordino.sotto}</span>${passo(k, 'sotto', a.sotto)}<span>${TX.riordino.ordina}</span>${passo(k, 'quanto', a.quanto)}</div></div>`
      }).join('')
    }
    FIN.apri({
      chiave: 'magazzino', titolo: TX.edificio[m.nome], scheda,
      schede: [{ id: 'scorte', nome: TX.scheda.scorte, html: scorte, vivo: true }, { id: 'migliora', nome: TX.scheda.migliora, html: migliora }, ...(X.sbloccato(R.livello) ? [{ id: 'auto', nome: TX.scheda.auto, html: auto }] : [])],
      az: {
        assumiMag() { if (!X.assumiMagazziniere()) return; magazzino('auto', nome) },
        autoOnOff(k) { X.autoCambia(k, 'on'); magazzino('auto', nome) },
        autoMeno(v) { const [k, c] = v.split(':'); X.autoCambia(k, c, -1); magazzino('auto', nome) },
        autoPiu(v) { const [k, c] = v.split(':'); X.autoCambia(k, c, 1); magazzino('auto', nome) },
        quant() { G.quant = G.quant === 1 ? 10 : G.quant === 10 ? 100 : 1; X.salva(); magazzino('scorte', nome) },
        disegna() { FIN.chiudi(); X.modoNastro(true) },
        potenzia() {
          const p = L[m.livello]
          if (!p || !X.paga(p.prezzo)) return
          m.livello++; X.cambiaModello(m); X.suona.bene(); X.salva(); magazzino('migliora', nome)
        },
        ordina(k) {
          const q = quanti()
          if ((G.mat[k] || 0) + inArrivo(k) + q > max() || !X.paga(C.materiali[k].prezzo * q)) return
          G.ordini.push({ k, n: q }); X.avviso(`${TX.inArrivo}: ${TX.materiali[k]} ${q}`); X.salva(); magazzino('scorte', nome); X.segna?.('ordine') // il tutorial segna dopo il ridisegno: così chiude la finestra e non resta acceso "Migliora" del magazzino
        }
      }
    })
  }

  // ---------- impostazioni: suoni, vibrazione, rifai tutorial, cancella progresso, crediti ----------
  function impostazioni(chiedi = false) {
    const I = TX.impost
    const onoff = (az, acceso) => `<button class="tasto${acceso ? ' forte' : ''}" data-az="${az}">${acceso ? I.si : I.no}</button>`
    const html = () => riga('', I.suoni, '', onoff('suoni', X.suoniAccesi())) + riga('', I.vibra, '', onoff('vibra', X.vibraAccesa())) +
      riga('', I.tutorial, '', X.tasto('tutorial', '?')) +
      (chiedi ? riga('', I.sicuro, '', `<button class="tasto forte" data-az="azzera">${I.si}</button><button class="tasto" data-az="annulla">${I.no}</button>`) : riga('', I.azzera, '', `<button class="tasto" data-az="azzera">${I.vai}</button>`)) +
      `<div class="scheda-riga"><div class="nome"><b>${I.crediti}</b><span>${C.impost.crediti.join(' · ')}</span><span>${I.versione} ${C.impost.versione}</span></div></div>`
    FIN.apri({
      chiave: 'impost', titolo: TX.scheda.impost, scheda: 'impost',
      schede: [{ id: 'impost', nome: TX.scheda.impost, html, vivo: true }],
      az: {
        suoni() { X.cambiaSuoni(); impostazioni() },
        vibra() { X.cambiaVibra(); impostazioni() },
        tutorial() { FIN.chiudi(); X.tutRiavvia() },
        azzera() { if (!chiedi) return impostazioni(true); X.azzera(); location.reload() },
        annulla() { impostazioni() }
      }
    })
  }

  // ---------- consegne (pedana e camion): Info, Migliora ----------
  function consegne(scheda) {
    const CS = C.consegne
    const voci = ['spazio', 'velocita', 'camion', 'grandi']
    const val = (v, l = G.consegne[v]) => (v === 'camion' ? Math.min(CS.maxCamion, CS[v].valori[l - 1]) : CS[v].valori[l - 1])
    const mostra = (v, x) => (v === 'velocita' ? `x${String(x).replace('.', ',')}` : v === 'camion' ? `${x}` : `${x} ${TX.ui.pezzi}`)
    const info = () => `<div class="numeri">${tile(ICO.pezzi, `${G.pila.length} / ${val('spazio')}`, TX.ui.sulBancale)}${tile(ICO.pezzi, `${val('camion')}`, TX.ui.camionOra)}
        ${tile(ICO.ritmo, mostra('velocita', val('velocita')), TX.ui.velocitaCamion)}${tile(ICO.pezzi, val('grandi'), TX.ui.portaCamion)}${tile(ICO.moneta, X.corto(G.tot.venduti), TX.ui.venduti)}</div>
      <div class="barre">${barra(TX.ui.sulBancale, G.pila.length / val('spazio'), `${G.pila.length} / ${val('spazio')}`)}</div>`
    const migliora = () => voci.map((v) => {
      const l = G.consegne[v]
      if (l >= CS[v].valori.length) return riga('', `${TX.consegne[v]} ${TX.ui.livelloN} ${l}`, TX.ui.massimo)
      return riga('', `${TX.consegne[v]} ${TX.ui.livelloN} ${l}`, `${mostra(v, val(v))} → ${mostra(v, val(v, l + 1))}`, X.tasto('migliora', TX.migliora, v, CS[v].prezzi[l - 1]))
    }).join('') + (G.terreni.f3 && !G.trasporti.tunnelFreni ? riga('', TX.consegne.tunnelFreni, TX.consegne.tunnelFreniInfo, X.tasto('tunnelFreni', TX.migliora, '', C.tunnelFreni.prezzo)) : '')
    FIN.apri({
      chiave: 'consegne', titolo: TX.consegne.titolo, scheda,
      schede: [{ id: 'info', nome: TX.scheda.info, html: info, vivo: true }, { id: 'migliora', nome: TX.scheda.migliora, html: migliora }],
      az: {
        tunnelFreni() { if (X.compraTunnelFreni()) consegne('migliora') },
        migliora(v) {
          const l = G.consegne[v]
          if (!CS[v] || l >= CS[v].valori.length || !X.paga(CS[v].prezzi[l - 1])) return
          G.consegne[v]++
          X.suona.bene(); X.salva(); consegne('migliora')
        }
      }
    })
  }

  // ---------- ufficio: Compra, Aspetto ----------
  function ufficio(scheda) {
    const R = C.edifici.ufficio.rifiniture
    const u = X.ED.ufficio
    const compra = () => {
      const guida = G.guida < 3 // inizio guidato: si può comprare solo lo smontagomme
      const nastro = !guida && lavorano().length && X.sbloccato(C.nastro.livello) ? riga(imm('img/macchina-rulli.webp'), TX.nastro, `${X.corto(C.nastro.pezzo)} ${TX.aPezzo}`, X.tasto('disegna', TX.disegna)) : ''
      const rigaMacchina = (k) => {
        const m = C.macchine[k]
        return riga(imm(`img/macchina-${k}.webp`), TX.macchine[k], TX.misure[m.misura],
          !X.sbloccato(m.livello) ? lucchetto(m.livello) : G.soldi >= m.prezzo && !guida ? X.tasto('compra', '', k, m.prezzo) : `<span class="prezzo">${X.moneta}${X.corto(m.prezzo)}</span>`).replace('<div class="scheda-riga">', `<div class="scheda-riga tocca" data-az="tecnica" data-v="${k}">`)
      }
      if (guida) return rigaMacchina('smontagomme')
      // un riquadro per reparto che si apre e si chiude toccandolo (così la lista non diventa infinita)
      return nastro + qui().map((r) => {
        const su = repartoAperto(r)
        const sbloccati = r.lista.filter((k) => X.sbloccato(C.macchine[k].livello)).length
        return `<div class="reparto${su ? ' su' : ''}"><button class="reparto-testa" data-az="reparto" data-v="${r.finale}">${imm(`img/macchina-${r.finale}.webp`)}
          <b>${TX.reparti?.[r.finale] || TX.macchine[r.finale]}</b>${sbloccati ? `<span>${sbloccati}/${r.lista.length}</span>` : lucchetto(r.livello)}${FRECCIA_GIU}</button>
          ${su ? `<div class="reparto-lista">${r.lista.map(rigaMacchina).join('')}</div>` : ''}</div>`
      }).join('')
    }
    const aspetto = () => `<div class="numeri">${tile(ICO.stella, `${u.livello} / ${R.length}`, TX.ui.livelloN)}${tile(ICO.pezzi, `${u.w}×${u.d}`, TX.scorta)}</div>` +
      (u.livello >= R.length ? `<div class="stato"><i></i>${TX.ui.massimo}</div>` : riga(imm('img/edificio-ufficio.webp'), `${TX.ufficio} ${u.livello + 1}`, TX.aspetto, X.tasto('abbellisci', TX.abbellisci, '', R[u.livello].prezzo)))
    FIN.apri({
      chiave: 'ufficio', titolo: TX.edificio.ufficio, scheda,
      schede: G.guida < 3 ? [{ id: 'compra', nome: TX.scheda.compra, html: compra }] : [{ id: 'compra', nome: TX.scheda.compra, html: compra }, { id: 'aspetto', nome: TX.scheda.aspetto, html: aspetto }],
      az: {
        disegna() { FIN.chiudi(); X.modoNastro(true) },
        tecnica(k) { tecnica(k) },
        reparto(k) { const r = reparti.find((x) => x.finale === k); if (r) { repartoScelto.set(k, !repartoAperto(r)); ufficio('compra') } },
        compra(k) { if (!X.paga(C.macchine[k].prezzo)) return; FIN.chiudi(); X.modoNastro(false); X.nuovaMacchina(k) },
        abbellisci() {
          if (u.livello >= R.length || !X.paga(R[u.livello].prezzo)) return
          u.livello++; X.cambiaModello(u); X.suona.bene(); X.salva(); ufficio('aspetto')
        }
      }
    })
  }

  // ---------- scheda tecnica di un macchinario: numeri e cosa va prima e dopo nella catena (ricavato da dati.json) ----------
  function tecnica(k) {
    const m = C.macchine[k]
    const tt2 = TX.tecnica
    X.segna?.(`tecnica:${k}`)
    const ingressi = [...m.entra, ...[].concat(m.oppure || [])]
    const prima = Object.entries(C.macchine).filter(([j, x]) => j !== k && ingressi.includes(x.esce))
    const materiali = [...new Set([m.usa, ...[].concat(m.oppure || [])].filter((x) => x && C.materiali[x]))]
    const dopo = Object.entries(C.macchine).filter(([j, x]) => j !== k && x.entra.includes(m.esce))
    const chipM = ([j]) => `<button class="chip" data-az="tecnica" data-v="${j}">${imm(`img/macchina-${j}.webp`)}<small>${TX.macchine[j]}</small></button>`
    const chipX = (x) => `<span class="chip">${imm(`img/materiale-${x}.webp`)}<small>${TX.materiali[x]}</small></span>`
    const azione = !X.sbloccato(m.livello) ? lucchetto(m.livello) : G.soldi >= m.prezzo ? X.tasto('compra', '', k, m.prezzo) : `<span class="prezzo">${X.moneta}${X.corto(m.prezzo)}</span>`
    const html = () => `<div class="testa-tec"><button class="tasto indietro" data-az="indietro" aria-label="${tt2.indietro}">${ICO.freccia}</button>${riga(imm(`img/macchina-${k}.webp`), TX.macchine[k], TX.misure[m.misura], azione)}</div>
      <div class="numeri piccoli">${tile(ICO.tempo, fmt(m.tempo), tt2.secondi)}${tile(ICO.moneta, fmt(C.valori[m.esce], 0), stadio(m.esce))}</div>
      <div class="titoletto">${tt2.prima}</div><div class="catena">${materiali.map(chipX).join('')}${prima.map(chipM).join('')}</div>
      <div class="titoletto">${tt2.dopo}</div><div class="catena">${dopo.map(chipM).join('')}<span class="chip">${ICO.camion}<small>${tt2.camion}</small></span></div>`
    FIN.apri({
      chiave: 'tecnica', titolo: TX.macchine[k],
      schede: [{ id: 't', nome: TX.macchine[k], html, vivo: true }],
      az: {
        indietro() { ufficio() },
        tecnica(j) { tecnica(j) },
        compra(j) { if (!X.paga(C.macchine[j].prezzo)) return; FIN.chiudi(); X.modoNastro(false); X.nuovaMacchina(j) }
      }
    })
  }

  // ---------- fabbrica (dal tondo del livello): Livello, Numeri, Macchine, Ordini ----------
  const alSecondo = () => {
    const ora = Date.now()
    const r = G.storia.filter(([t]) => ora - t < 300000)
    if (!r.length) return G.alSecondo || 0
    return r.reduce((a, [, x]) => a + x, 0) / Math.max(60, (ora - r[0][0]) / 1000)
  }
  function sblocchi(l) {
    const out = []
    for (const [k, m] of Object.entries(C.macchine)) if (m.livello === l) out.push([`img/macchina-${k}.webp`, TX.macchine[k]])
    for (const [k, m] of Object.entries(C.materiali)) if (m.livello === l) out.push([`img/materiale-${k}.webp`, TX.materiali[k]])
    if (C.nastro.livello === l) out.push(['img/macchina-rulli.webp', TX.nastro])
    return out
  }
  function fabbrica(scheda) {
    const livello = () => {
      const L = K.livello(G.punti)
      const prossimi = L.a == null ? [] : sblocchi(L.l + 1)
      return `<div class="numeri">${tile(ICO.stella, L.l, TX.livello)}${tile(ICO.pezzi, L.a == null ? X.corto(G.punti) : `${X.corto(G.punti)} / ${X.corto(L.a)}`, TX.ui.valore)}</div>
        <div class="barre">${barra(`${TX.livello} ${L.l}`, L.q, `${Math.round(L.q * 100)}%`)}</div>` + prossimi.map(([img, nome]) => riga(imm(img), nome, `${TX.sblocca} ${TX.livello.toLowerCase()} ${L.l + 1}`)).join('')
    }
    const numeri = () => {
      const s = alSecondo()
      const ora = Date.now()
      const minuti = Array.from({ length: 30 }, () => 0)
      for (const [t, x] of G.storia) { const i = Math.floor((ora - t) / 60000); if (i >= 0 && i < 30) minuti[29 - i] += x }
      const mx = Math.max(1, ...minuti)
      const T = G.tot
      const tot = Object.values(T.ruote).reduce((a, b) => a + b, 0)
      const fatti = lavorano().reduce((a, m) => a + m.fatti, 0)
      const per = (obj, nomi) => Object.entries(obj).filter(([, n]) => n > 0).map(([k, n]) => barra(nomi(k), tot ? n / tot : 0, X.corto(n), true)).join('')
      return `<div class="numeri">${tile(ICO.moneta, fmt(s, s < 10 ? 1 : 0), TX.ui.alSecondo)}${tile(ICO.moneta, X.corto(s * 3600), TX.ui.soldiOra)}${tile(ICO.pezzi, X.corto(T.venduti), TX.ui.venduti)}${tile(ICO.pezzi, X.corto(fatti), TX.ui.fatti)}</div>
        <div class="titoletto">${TX.ui.ultimiMinuti}</div><div class="storia">${minuti.map((v) => `<i style="height:${Math.max(3, Math.round((v / mx) * 100))}%"></i>`).join('')}</div>
        ${tot ? `<div class="titoletto">${TX.ui.perModello}</div><div class="barre">${per(T.ruote, (k) => TX.ruote[k] || k)}</div><div class="titoletto">${TX.ui.perStelle}</div><div class="barre">${per(T.stelle, (k) => `${k} ${TX.stelle.toLowerCase()}`)}</div>` : ''}`
    }
    const macchine = () => lavorano().map((m) => {
      const [cl, testo] = statoDi(m)
      return `<button class="scheda-riga" data-az="apriM" data-v="${m.id}">${imm(`img/macchina-${m.nome}.webp`)}<div class="nome"><b>${TX.macchine[m.nome]}</b><span>${fmt(reali(m))} ${TX.ui.alMinuto.toLowerCase()} · ${testo}</span></div><div class="stato ${cl}" style="padding:0;background:none"><i></i></div></button>`
    }).join('') || `<div class="stato attesa"><i></i>${TX.ui.niente}</div>`
    FIN.apri({
      chiave: 'fabbrica', titolo: TX.edificio.fabbrica || TX.scheda.livello, scheda,
      schede: [{ id: 'livello', nome: TX.scheda.livello, html: livello }, { id: 'numeri', nome: TX.scheda.numeri, html: numeri, vivo: true },
        { id: 'macchine', nome: TX.scheda.macchine, html: macchine, vivo: true },
        ...(haLuoghi() ? [{ id: 'luoghi', nome: TX.luoghi.titolo, html: luoghiHtml, vivo: true }] : [])],
      az: { apriM(id) { const m = G.macchine.find((x) => x.id === Number(id)); if (m) macchina(m) }, vai(n) { if (X.vaiAlLuogo(Number(n))) FIN.chiudi() } }
    })
  }
  // ---------- luoghi: ruote e freni sono due posti diversi; si cambia da qui (si apre da solo quando finisci le ruote) ----------
  const haLuoghi = () => X.luoghi().length > 1 && Object.keys(G.archivio).length > 0
  const luoghiHtml = () => X.luoghi().map((n) => {
    const stato = G.luogo === n ? `<div class="stato"><i></i>${TX.luoghi.qui}</div>` : X.luogoPronto(n) ? `<button class="tasto forte" data-az="vai" data-v="${n}">${TX.luoghi.vai}</button>` : `<div class="stato attesa"><i></i>${TX.luoghi.chiuso}</div>`
    return `<div class="scheda-riga"><div class="nome"><b>${TX.luoghi[n]}</b></div>${stato}</div>`
  }).join('')
  function luoghi(nuovo) {
    FIN.apri({
      chiave: 'luoghi', titolo: nuovo ? TX.luoghi.nuovo : TX.luoghi.titolo,
      schede: [{ id: 'l', nome: TX.luoghi.titolo, html: luoghiHtml, vivo: true }],
      az: { vai(n) { if (X.vaiAlLuogo(Number(n))) FIN.chiudi() } }
    })
  }
  // ---------- bacheca (tocco sull'oggetto 3D): Obiettivi e Sfide; gemme: cambio in monete ----------
  const tt = TX.bacheca
  const piccola = (f) => `<img src="${f}" alt="" width="22" height="22">`
  const premioHtml = (p) => `<span class="premi"><span>${X.moneta}${X.corto(p.monete || 0)}</span>${p.gemme ? `<span>${ICO.gemma}${p.gemme}</span>` : ''}${Object.entries(p.mat || {}).map(([k, n]) => `<span>${piccola(`img/materiale-${k}.webp`)}${n}</span>`).join('')}</span>`
  const tempoResta = (sec) => { const h = Math.floor(sec / 3600); return h >= 24 ? `${Math.floor(h / 24)}g ${h % 24}h` : `${h}h ${String(Math.floor((sec % 3600) / 60)).padStart(2, '0')}m` }
  const ritira = (az, v) => `<span class="coppia"><button class="tasto forte" data-az="${az}" data-v="${v}" aria-label="${tt.ritira}">${ICO.ok}</button><button class="tasto forte" data-az="${az}Video" data-v="${v}" aria-label="${tt.video}">${ICO.video}x2</button></span>`
  // ordini speciali (5): si vedono qui con il tasto Accetta; accettato, il lavoro a mano parte da solo
  const OROLOGIO = '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5.200l3.500 2"/></svg>'
  const ordiniHtml = () => {
    if (!G.speciali.length && !G.attese.length) return `<div class="stato attesa"><i></i>${TX.ui.niente}</div>`
    const video = (az, v, nome) => `<button class="tasto" data-az="${az}" data-v="${v}" aria-label="${nome}">${ICO.video}</button>`
    const attese = [...G.attese].sort((a, b) => a - b).map((t, i) => riga(`<span style="width:56px;height:56px;flex:none;display:grid;place-items:center">${OROLOGIO}</span>`, TX.ordineTra, `${Math.max(1, Math.ceil((t - Date.now()) / 60000))}m`, i ? '' : video('saltaAttesa', '', TX.saltaAttesa))).join('')
    return G.speciali.map((o) => {
      const minuti = Math.max(1, Math.ceil((o.scade - Date.now()) / 60000))
      const resta = minuti >= 60 ? `${Math.floor(minuti / 60)}h` : `${minuti}m`
      const lavori = X.stradaOrdine(o).length
      const pezzo = (ico, t) => `<span style="display:inline-flex;align-items:center;gap:4px;white-space:nowrap">${ico}${t}</span>`
      const mini = (i) => i.replace('<svg', '<svg width="18" height="18"')
      const sotto = `<span style="display:flex;flex-wrap:wrap;align-items:center;gap:2px 12px">${pezzo(mini(ICO.stella), o.stelle)}${pezzo(mini(ICO.lavori), lavori)}${pezzo(X.moneta, X.corto(X.valorePrevisto(o)))}${pezzo('', o.accettato ? `${o.fatti} / ${o.n}` : resta)}</span>`
      const azione = o.accettato ? (o.id === G.inCorso && o.fatti < o.n ? X.tasto('continua', TX.continua) : '') : `<span class="coppia">${video('cambiaOrdine', o.id, TX.cambiaOrdine)}${G.inCorso ? '' : X.tasto('accetta', TX.accetta, o.id)}</span>`
      const nome = `${TX.ordineTipo[o.tipo || 'ruota']}${o.modello ? ` ${TX.ruote[o.modello]}` : ''} x${o.n}`
      return riga(`<span style="width:56px;height:56px;flex:none;display:block">${X.iconaOrdine(o)}</span>`, nome, sotto, azione).replace('class="scheda-riga"', 'class="scheda-riga ordine"')
    }).join('') + attese
  }
  // ordine finito: il pagamento arriva una volta sola, con il video si raddoppia
  function ordineFinito(o) {
    let fatto = false
    const html = () => `<div class="numeri">${tile(ICO.pezzi, `${o.n}`, TX.ordineTipo[o.tipo || 'ruota'])}${tile(ICO.moneta, X.corto(o.incasso), TX.paga)}</div><div class="barre"><button class="barra" data-az="ritiraFineVideo" aria-label="${tt.video}">${ICO.video}x2</button><button class="barra forte" data-az="ritiraFine" aria-label="${tt.ritira}">${ICO.ok}</button></div>`
    FIN.apri({
      chiave: 'ordineFinito', titolo: TX.specialeFatto, schede: [{ id: 'f', nome: TX.specialeFatto, html }],
      az: {
        ritiraFine() { fatto = true; X.pagaOrdine(o, 1); FIN.chiudi() },
        async ritiraFineVideo() { if (!(await X.mostraPremio('doppio'))) return; fatto = true; X.pagaOrdine(o, 2); FIN.chiudi() }
      },
      allaChiusura() { if (!fatto) X.pagaOrdine(o, 1) }
    })
  }
  function bacheca(scheda) {
    const obiettivi = () => OB.ob().map((o) => {
      const gr = Array.from({ length: o.passi }, (_, k) => `<i class="${k < o.preso ? 'fatto' : k === o.preso ? 'ora' : ''}"></i>`).join('')
      const corpo = o.finito ? `<span>${ICO.ok}</span>` : `<span>${X.corto(Math.min(o.v, o.passo))} / ${X.corto(o.passo)}</span>${premioHtml(o.premio)}`
      return `<div class="scheda-riga" style="flex-wrap:wrap"><div class="nome"><b>${tt.ob[o.id]}</b>${corpo}</div>${o.pronto ? ritira('ritiraOb', o.id) : ''}<div class="gradini" style="flex-basis:100%">${gr}</div></div>`
    }).join('')
    const voce = (k, s) => `<div class="scheda-riga"><div class="nome"><b>${tt.sf[s.fonte].replace('{n}', X.corto(s.meta))}</b><div class="bar"><i style="width:${Math.round((s.v / s.meta) * 100)}%"></i></div><span>${X.corto(s.v)} / ${X.corto(s.meta)}</span>${premioHtml(s.premio)}</div>${s.preso ? `<span class="prezzo">${ICO.ok}</span>` : s.pronto ? ritira('ritiraSf', k + s.i) : ''}</div>`
    const sfide = () => [['g', tt.oggi], ['s', tt.settimana]].map(([k, nome]) => `<div class="titoletto t">${nome}<span>${tempoResta(OB.resta(k))}</span></div>${OB.sfide(k).map((s) => voce(k, s)).join('')}`).join('')
    const dopo = () => { X.conti(true); X.aggiornaBacheca(); X.salva(); X.suona.bene() }
    const preso = (p, x2, sch) => { if (x2) OB.dai(p); X.avviso(x2 ? tt.doppioOk : `+${X.corto(p.monete)}`); dopo(); bacheca(sch) }
    const conVideo = async (ritiro, v, sch) => { if (!(await X.mostraPremio('doppio'))) return; const p = ritiro(v); if (p) preso(p, true, sch) }
    FIN.apri({
      chiave: 'bacheca', titolo: tt.titolo, scheda: scheda || (G.speciali.length ? 'ordini' : 'ob'),
      schede: [{ id: 'ordini', nome: TX.scheda.ordini, html: ordiniHtml, vivo: true }, { id: 'ob', nome: tt.obiettivi, html: obiettivi, vivo: true, segno: () => OB.ob().filter((o) => o.pronto).length }, { id: 'sf', nome: tt.sfide, html: sfide, vivo: true, segno: () => ['g', 's'].reduce((a, k) => a + OB.sfide(k).filter((s) => s.pronto).length, 0) }],
      az: {
        accetta(id) { X.accettaOrdine(Number(id)) },
        continua() { X.continuaOrdine() },
        async cambiaOrdine(id) { if (!(await X.mostraPremio('ordine'))) return; X.cambiaOrdine(Number(id)); bacheca('ordini') },
        async saltaAttesa() { if (!(await X.mostraPremio('ordine'))) return; X.saltaAttesa(); bacheca('ordini') },
        ritiraOb(id) { const p = OB.ritiraOb(id); if (p) preso(p, false, 'ob') },
        ritiraSf(v) { const p = OB.ritiraSf(v[0], Number(v.slice(1))); if (p) preso(p, false, 'sf') },
        ritiraObVideo(id) { return conVideo(OB.ritiraOb, id, 'ob') },
        ritiraSfVideo(v) { return conVideo((x) => OB.ritiraSf(x[0], Number(x.slice(1))), v, 'sf') }
      }
    })
  }
  function cambio() {
    const lista = () => C.gemme.cambio.map((p, i) => `<div class="scheda-riga"><div class="nome"><b class="iconato">${ICO.gemma} ${p.gemme}</b><span class="iconato">${X.moneta} ${X.corto(p.monete)}</span></div>${G.gemme >= p.gemme ? `<button class="tasto forte" data-az="cambia" data-v="${i}">${tt.cambia}</button>` : ''}</div>`).join('')
    FIN.apri({
      chiave: 'cambio', titolo: tt.cambioTitolo,
      schede: [{ id: 'g', nome: tt.cambioTitolo, html: lista, vivo: true }],
      az: { cambia(i) { const p = OB.cambia(Number(i)); if (!p) return X.avviso(tt.poche); X.avviso(`+${X.corto(p.monete)}`); X.conti(true); X.salva(); X.suona.bene(); cambio() } }
    })
  }
  // negozio delle gemme: si comprano con soldi veri (per ora finti, dal modulo acquisti.js)
  function gemme() {
    const lista = () => C.gemme.negozio.map((p) => `<div class="scheda-riga"><div class="nome"><b class="iconato">${ICO.gemma} ${p.gemme}</b></div><button class="tasto forte" data-az="compra" data-v="${p.id}">${p.prezzo}</button></div>`).join('')
    FIN.apri({
      chiave: 'negozio', titolo: tt.negozio,
      schede: [{ id: 'n', nome: tt.negozio, html: lista }],
      az: { async compra(id) { const p = C.gemme.negozio.find((x) => x.id === id); if (!p || !(await X.compra(id))) return; G.gemme += p.gemme; X.avviso(`+${p.gemme}`); X.conti(true); X.salva(); X.suona.bene(); gemme() } }
    })
  }
  // terreno in vendita: prezzo e livello; il tasto Compra c'è solo quando si può comprare
  function terreno(id) {
    const t = C.terreno[id]
    const html = () => {
      const manca = (t.richiede && !G.archivio[t.richiede]) || (t.dopo && !G.terreni[t.dopo]) // prima si compra l'ala di prima
      const compra = !manca && X.sbloccato(t.livello) && G.soldi >= t.prezzo && !G.terreni[id]
      return `<div class="scheda-riga"><div class="nome"><b class="iconato">${X.moneta} ${X.corto(t.prezzo)}</b><span class="iconato">${ICO.stella} ${t.livello}</span></div>${manca ? `<div class="stato"><i></i>${TX.terreni.prima}</div>` : ''}${compra ?`<button class="tasto forte" data-az="compra">${TX.compra}</button>` : ''}</div>`
    }
    FIN.apri({
      chiave: 'terreno-' + id, titolo: TX.terreni[id],
      schede: [{ id: 't', nome: TX.terreni[id], html, vivo: true }],
      az: { compra() { if (X.compraTerreno(id)) FIN.chiudi() } }
    })
  }
  // passaggio tra due capannoni: carrello, poi tunnel a nastri; chi passa va piu' in fretta
  function trasporto(id) {
    const k = C.trasporto
    const html = () => {
      const lv = G.trasporti[id] || 0
      const prossimo = k.ordine[lv]
      const ora = lv ? `<div class="stato"><i></i>${TX.trasporto[k.ordine[lv - 1]]} x${k[k.ordine[lv - 1]].velocita}</div>` : `<div class="stato"><i></i>${TX.trasporto.nessuno}</div>`
      if (!prossimo) return `${ora}<div class="stato"><i></i>${TX.ui.massimo}</div>`
      const p = k[prossimo]
      const compra = G.soldi >= p.prezzo
      return `${ora}<div class="scheda-riga"><div class="nome"><b class="iconato">${X.moneta} ${X.corto(p.prezzo)}</b><span>${TX.trasporto[prossimo]} x${p.velocita}</span></div>${compra ? `<button class="tasto forte" data-az="compra">${TX.compra}</button>` : ''}</div>`
    }
    FIN.apri({
      chiave: 'trasporto-' + id, titolo: TX.trasporto.titolo,
      schede: [{ id: 't', nome: TX.trasporto.titolo, html, vivo: true }],
      az: { compra() { X.compraTrasporto(id) } }
    })
  }
  return { impostazioni, macchina, magazzino, ufficio, tecnica, fabbrica, consegne, ordineFinito, bacheca, cambio, gemme, terreno, trasporto, luoghi }
}
