/* Webminds Admin — BRICOPAC */
(() => {
'use strict';
const API = '../bp-api/admin.php';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const da = n => (Math.round(+n || 0) + '').replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' DA';
const img = k => !k ? '' : /[\/.]/.test(k) ? '../' + k : '../img/' + k + '.webp';
const dt = t => new Date(t * 1000).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const ST = { new: 'Nouvelle', confirmed: 'Confirmée', preparing: 'En préparation', shipped: 'Expédiée', delivered: 'Livrée', cancelled: 'Annulée' };
const MODES = { home: 'À domicile', desk: 'Point relais / bureau', shop: 'Retrait en magasin' };
const PAYS = { cod: 'Paiement à la livraison', cib: 'Carte CIB', edh: 'Carte Edahabia', bm: 'Virement BaridiMob' };
const UNITS = { pc: 'Pièce', m: 'Mètre', box: 'Boîte de 100', kit: 'Kit de 3', lot: 'Lot de 3' };
const I = {
  dash: '<path d="M3 13h8V3H3zM13 21h8V11h-8zM3 21h8v-6H3zM13 3v6h8V3z"/>', orders: '<path d="M6 2h12l2 4v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6z"/><path d="M4 6h16M9 11h6M9 15h6"/>',
  prod: '<path d="m21 8-9-5-9 5 9 5 9-5zM3 8v8l9 5 9-5V8M12 13v8"/>', cat: '<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>',
  truck: '<path d="M2 6h11v10H2zM13 9h4.5L21 12.5V16h-8"/><circle cx="6" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
  set: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1A1.7 1.7 0 0 0 9 19.4a1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', plus: '<path d="M12 5v14M5 12h14"/>', ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>', inbox: '<path d="M3 13h5l2 3h4l2-3h5M5 5h14l2 8v6H3v-6z"/>',
  doc: '<path d="M6 2h9l5 5v15H6zM14 2v6h6M9 13h8M9 17h8"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  dl: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>', warn: '<path d="M12 3 2 21h20zM12 10v5M12 18h.01"/>', phone: '<path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2"/>'
};
const ic = n => `<svg class="i" viewBox="0 0 24 24">${I[n]}</svg>`;

async function api(a, data, q = '') {
  const opt = { method: data ? 'POST' : 'GET', headers: { 'X-BP': '1' }, credentials: 'same-origin' };
  if (data instanceof FormData) opt.body = data;
  else if (data) { opt.body = JSON.stringify(data); opt.headers['Content-Type'] = 'application/json'; }
  let r;
  try { r = await fetch(`${API}?a=${a}${q}`, opt); } catch (e) { throw new Error('Connexion impossible au serveur'); }
  let j;
  try { j = await r.json(); } catch (e) { throw new Error('Réponse invalide du serveur'); }
  if (r.status === 401 && a !== 'login') { S.user = null; render(); throw new Error('Session expirée, reconnectez-vous'); }
  if (!j.ok) throw new Error(j.error || 'Erreur');
  return j;
}
let tt;
function toast(m, err) { const t = $('#toast'); t.textContent = m; t.className = 'on' + (err ? ' err' : ''); clearTimeout(tt); tt = setTimeout(() => t.className = '', 2800); }
const run = async (fn, okMsg) => { try { const r = await fn(); if (okMsg) toast(okMsg); return r; } catch (e) { toast(e.message, 1); e.shown = 1; throw e; } };

const S = { user: null, view: 'dash', cat: null, newCount: 0 };

// ------------------------------------------------------------------ Shell
function render() {
  if (!S.user) return renderLogin();
  const nav = [['dash', 'Tableau de bord', 'dash'], ['orders', 'Commandes', 'orders'], ['products', 'Produits & stock', 'prod'], ['rent', 'Location', 'cal'], ['reqs', 'Demandes', 'inbox'], ['clients', 'Clients', 'user'], ['cats', 'Catégories & marques', 'cat'], ['pages', 'Pages & textes', 'doc'], ['ship', 'Livraison', 'truck'], ['settings', 'Paiement & réglages', 'set']];
  $('#app').innerHTML = `<div class="shell"><aside class="side" id="side"><div class="logo">BRICOPAC<small>Administration</small></div>
  <nav>${nav.map(([k, l, i]) => `<a href="#${k}" class="${S.view === k ? 'on' : ''}">${ic(i)}${l}${k === 'orders' && S.newCount ? `<span class="n">${S.newCount}</span>` : ''}${k === 'reqs' && S.newReq ? `<span class="n">${S.newReq}</span>` : ''}</a>`).join('')}</nav>
  <div class="bot"><a href="../index.html" target="_blank">${'Voir le site ↗'}</a><a href="#" id="logout">Déconnexion (${esc(S.user)})</a></div></aside>
  <main class="main" id="main"><div class="empty">Chargement…</div></main>
  <nav class="tabbar">${[['dash', 'Accueil', 'dash'], ['orders', 'Commandes', 'orders'], ['products', 'Produits', 'prod'], ['ship', 'Livraison', 'truck'], ['settings', 'Réglages', 'set']].map(([k, l, i]) => `<a href="#${k}" class="${S.view === k ? 'on' : ''}">${ic(i)}<span>${l}</span>${k === 'orders' && S.newCount ? `<em>${S.newCount}</em>` : ''}</a>`).join('')}</nav></div>`;
  $('#logout').onclick = async e => { e.preventDefault(); await api('logout', {}); S.user = null; render(); };
  const v = VIEWS[S.view] || VIEWS.dash;
  v().catch(e => { $('#main').innerHTML = `<div class="err-box">${esc(e.message)}</div>`; });
}
function head(title, actions = '') {
  return `<div class="top"><button class="btn ghost sm burger" aria-label="Menu" onclick="document.getElementById('side').classList.toggle('on')">${ic('menu')}</button><h1>${title}</h1>${actions ? `<div class="acts">${actions}</div>` : ''}</div>`;
}
window.addEventListener('hashchange', () => { S.view = location.hash.slice(1) || 'dash'; render(); });
document.addEventListener('click', e => { const s = $('#side'); if (s && s.classList.contains('on') && !s.contains(e.target) && !e.target.closest('.burger')) s.classList.remove('on'); });

function renderLogin() {
  $('#app').innerHTML = `<div class="login"><form id="lf"><div class="logo">BRICOPAC</div><p>Espace d'administration de la boutique</p><div id="lerr"></div>
  <label class="f"><span>Identifiant</span><input class="inp" name="user" autocomplete="username" required></label>
  <label class="f" style="margin-top:12px"><span>Mot de passe</span><input class="inp" name="pass" type="password" autocomplete="current-password" required></label>
  <button class="btn" style="width:100%;justify-content:center;margin-top:18px">Se connecter</button></form></div>`;
  $('#lf').onsubmit = async e => {
    e.preventDefault();
    const f = e.target;
    try { const r = await api('login', { user: f.user.value, pass: f.pass.value }); S.user = r.user; render(); }
    catch (err) { $('#lerr').innerHTML = `<div class="err-box">${esc(err.message)}</div>`; }
  };
}

function drawer(title, body, actions = '') {
  const d = document.createElement('div');
  d.className = 'drawer';
  d.innerHTML = `<div class="bg"></div><div class="pn"><div class="ph"><h2>${title}</h2>${actions ? `<div class="dacts">${actions}</div>` : ''}<button class="x" data-close aria-label="Fermer">${ic('x')}</button></div><div class="pb${actions ? ' hasacts' : ''}">${body}</div></div>`;
  document.body.appendChild(d);
  document.body.style.overflow = 'hidden';
  const close = () => { d.remove(); if (!document.querySelector('.drawer')) document.body.style.overflow = ''; };
  d.querySelector('.bg').onclick = close;
  d.querySelector('[data-close]').onclick = close;
  d.close = close;
  return d;
}

// ------------------------------------------------------------------ Tableau de bord
async function vDash() {
  const s = await api('stats');
  S.newCount = s.status.new || 0;
  const nb = $('.side nav a[href="#orders"]');
  if (nb && S.newCount && !nb.querySelector('.n')) nb.insertAdjacentHTML('beforeend', `<span class="n">${S.newCount}</span>`);
  const tb = $('.tabbar a[href="#orders"]');
  if (tb && S.newCount && !tb.querySelector('em')) tb.insertAdjacentHTML('beforeend', `<em>${S.newCount}</em>`);
  const days = Object.entries(s.days), mx = Math.max(1, ...days.map(([, v]) => v.ca));
  const topMx = Math.max(1, ...s.top.map(t => +t.ca)), wMx = Math.max(1, ...s.wilayas.map(w => +w.n));
  $('#main').innerHTML = head('Tableau de bord', `<a class="btn ghost" href="#orders">${ic('orders')}Voir les commandes</a>`) + `
  <div class="grid g4">
   <div class="card kpi o"><small>Chiffre d'affaires du jour</small><b>${da(s.today.ca)}</b><span>${s.today.n} commande(s)</span></div>
   <div class="card kpi"><small>Chiffre d'affaires du mois</small><b>${da(s.month.ca)}</b><span>${s.month.n} commande(s)</span></div>
   <div class="card kpi"><small>À traiter</small><b style="color:var(--orange-2)">${s.status.new || 0}</b><span>nouvelle(s) commande(s)</span></div>
   <div class="card kpi"><small>Panier moyen</small><b>${da(s.avg)}</b><span>${s.all.n} commandes au total</span></div>
  </div>
  <div class="grid g2 g21" style="margin-top:16px">
   <div class="card"><h2>Ventes des 30 derniers jours</h2><div class="chart">${days.map(([d, v], i) => `<div class="${i === days.length - 1 ? 'h' : ''}" style="height:${Math.max(2, v.ca / mx * 100)}%" data-t="${d.slice(8)}/${d.slice(5, 7)} · ${v.n} cmd · ${da(v.ca)}"></div>`).join('')}</div>
    <div class="muted small" style="display:flex;justify-content:space-between;margin-top:6px"><span>${days[0][0].split('-').reverse().slice(0, 2).join('/')}</span><span>Aujourd'hui</span></div></div>
   <div class="card"><h2>Commandes par statut</h2>${Object.keys(ST).map(k => `<div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--line)"><span class="pill ${k}">${ST[k]}</span><b>${s.status[k] || 0}</b></div>`).join('')}
    <h2 style="margin-top:16px">Paiement</h2>${Object.keys(PAYS).filter(k => s.pay[k]).map(k => `<div class="small" style="display:flex;justify-content:space-between;padding:3px 0"><span>${PAYS[k]}</span><b>${s.pay[k]}</b></div>`).join('') || '<p class="muted small">Aucune commande</p>'}</div>
  </div>
  <div class="grid g3" style="margin-top:16px">
   <div class="card"><h2>Meilleures ventes</h2>${s.top.length ? s.top.map(t => `<div class="hbar"><span title="${esc(t.name)}" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(t.name)}</span><span class="tr"><i style="width:${t.ca / topMx * 100}%"></i></span><span class="r small">${t.q} vendus</span></div>`).join('') : '<p class="muted small">Pas encore de ventes</p>'}</div>
   <div class="card"><h2>Wilayas les plus actives</h2>${s.wilayas.length ? s.wilayas.map(w => `<div class="hbar"><span>${String(w.wilaya).padStart(2, '0')} ${esc(w.name_fr || '')}</span><span class="tr"><i style="width:${w.n / wMx * 100}%;background:var(--navy)"></i></span><span class="r small">${w.n} cmd</span></div>`).join('') : '<p class="muted small">Pas encore de commandes</p>'}</div>
   <div class="card"><h2>${ic('warn')} Stock bas (≤ ${s.lowLimit})</h2>${s.low.length ? `<table class="t"><tbody>${s.low.map(l => `<tr><td><b>${esc(l.name_fr)}</b><div class="muted small">${esc(l.ref)}</div></td><td class="num"><input class="inp stockin" type="number" min="0" value="${l.stock}" data-ref="${esc(l.ref)}"></td></tr>`).join('')}</tbody></table><p class="hint" style="margin-top:8px">Modifiez la quantité puis appuyez sur Entrée.</p>` : '<p class="muted small">Tout est en stock 👍</p>'}</div>
  </div>`;
  $$('.stockin').forEach(i => i.onchange = () => run(() => api('stock_set', { ref: i.dataset.ref, stock: +i.value }), 'Stock mis à jour'));
}

// ------------------------------------------------------------------ Commandes
const OS = { status: '', q: '', page: 1 };
async function vOrders() {
  const r = await api('orders', null, `&status=${OS.status}&q=${encodeURIComponent(OS.q)}&page=${OS.page}`);
  const pages = Math.ceil(r.total / 30) || 1;
  $('#main').innerHTML = head('Commandes', `<a class="btn ghost" href="${API}?a=orders_csv" id="csv">${ic('dl')}Exporter (Excel)</a>`) + `
  <div class="tabs scrollx">${[['', 'Toutes'], ...Object.entries(ST)].map(([k, l]) => `<button data-st="${k}" class="${OS.status === k ? 'on' : ''}">${l}</button>`).join('')}</div>
  <div class="bar"><input class="inp" id="oq" placeholder="Rechercher : n°, nom, téléphone…" value="${esc(OS.q)}"><span class="muted small">${r.total} commande(s)</span></div>
  ${r.orders.length ? `<div class="tw"><table class="t m-orders"><thead><tr><th>N°</th><th>Date</th><th>Client</th><th>Wilaya</th><th>Livraison</th><th>Paiement</th><th class="num">Total</th><th>Statut</th></tr></thead><tbody>
  ${r.orders.map(o => `<tr class="cl" data-id="${o.id}"><td class="c-num"><b>${esc(o.num)}</b></td><td class="small c-x">${dt(o.created)}</td><td class="c-cli">${esc(o.name)}<div class="muted small">${esc(o.tel)}</div><div class="muted small mo">${String(o.wilaya).padStart(2, '0')} ${esc(o.wilaya_name || '')} · ${dt(o.created)}</div></td><td class="small c-x">${String(o.wilaya).padStart(2, '0')} ${esc(o.wilaya_name || '')}</td><td class="small c-x">${MODES[o.mode] || o.mode}</td><td class="small c-x">${PAYS[o.pay] || o.pay}${+o.paid ? ' <span class="pill ok">payé</span>' : ''}</td><td class="num c-tot"><b>${da(o.total)}</b></td><td class="c-st"><span class="pill ${o.status}">${ST[o.status]}</span></td></tr>`).join('')}
  </tbody></table></div>
  ${pages > 1 ? `<div class="bar" style="margin-top:12px">${Array.from({ length: pages }, (_, i) => `<button class="btn sm ${OS.page === i + 1 ? 'navy' : 'ghost'}" data-pg="${i + 1}">${i + 1}</button>`).join('')}</div>` : ''}`
    : '<div class="card empty">Aucune commande pour le moment.</div>'}`;
  $('#csv').onclick = async e => {
    e.preventDefault();
    const res = await fetch(`${API}?a=orders_csv`, { headers: { 'X-BP': '1' }, credentials: 'same-origin' });
    const b = await res.blob(), a = document.createElement('a');
    a.href = URL.createObjectURL(b); a.download = 'commandes.csv'; a.click();
  };
  $$('[data-st]').forEach(b => b.onclick = () => { OS.status = b.dataset.st; OS.page = 1; vOrders(); });
  $$('[data-pg]').forEach(b => b.onclick = () => { OS.page = +b.dataset.pg; vOrders(); });
  let deb; $('#oq').oninput = e => { clearTimeout(deb); deb = setTimeout(() => { OS.q = e.target.value; OS.page = 1; vOrders().then(() => { const q = $('#oq'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }); }, 350); };
  $$('tr.cl').forEach(tr => tr.onclick = () => openOrder(tr.dataset.id));
}
async function openOrder(id) {
  const { order: o } = await run(() => api('order', null, `&id=${id}`));
  const tel = o.tel, wa = '213' + tel.replace(/^0/, '');
  const d = drawer(`Commande ${esc(o.num)}`, `
   <div class="grid g2">
    <div class="card"><h2>Client</h2><b>${esc(o.name)}</b><div style="margin:6px 0"><a href="tel:${esc(tel)}">${esc(tel)}</a>${o.email ? ` · ${esc(o.email)}` : ''}</div>
     <div class="bar" style="margin:8px 0 0"><a class="btn sm navy" href="tel:${esc(tel)}">${ic('phone')}Appeler</a><a class="btn sm ghost" target="_blank" rel="noopener" href="https://wa.me/${wa}?text=${encodeURIComponent(`Bonjour ${o.name}, BRICOPAC vous contacte au sujet de votre commande ${o.num}.`)}">WhatsApp</a></div></div>
    <div class="card"><h2>Livraison</h2><div>${MODES[o.mode] || o.mode}</div><div class="muted">${String(o.wilaya).padStart(2, '0')} – ${esc(o.wilaya_name || '')}${o.commune ? ', ' + esc(o.commune) : ''}</div><div class="muted">${esc(o.addr || '')}</div>
     <div style="margin-top:6px">Paiement : <b>${PAYS[o.pay] || o.pay}</b></div><div class="muted small">Passée le ${dt(o.created)}</div></div>
   </div>
   <div class="tw"><table class="t m-items"><thead><tr><th>Article</th><th>Réf.</th><th class="num">Qté</th><th class="num">Prix</th><th class="num">Total</th></tr></thead><tbody>
    ${o.items.map(i => `<tr class="it"><td class="i-n">${esc(i.name)}${i.options ? `<div class="muted small">${esc(i.options)}</div>` : ''}</td><td class="small i-r" data-l="Réf. ">${esc(i.ref)}</td><td class="num i-q" data-l="Qté ">${i.qty}</td><td class="num i-p" data-l="× ">${da(i.price)}</td><td class="num i-t">${da(i.total)}</td></tr>`).join('')}
    <tr class="sum"><td colspan="4" class="num muted">Sous-total</td><td class="num">${da(o.subtotal)}</td></tr><tr class="sum"><td colspan="4" class="num muted">Livraison</td><td class="num">${+o.shipping ? da(o.shipping) : 'Gratuite'}</td></tr>
    <tr class="sum"><td colspan="4" class="num"><b>Total</b></td><td class="num"><b>${da(o.total)}</b></td></tr></tbody></table></div>
   ${o.note ? `<div class="card"><h2>Note du client</h2>${esc(o.note)}</div>` : ''}
   <div class="card"><h2>Traitement</h2><div class="fg">
    <label class="f"><span>Statut</span><select id="ost">${Object.entries(ST).map(([k, l]) => `<option value="${k}" ${o.status === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <label class="f" style="align-self:end;padding-bottom:9px"><span class="chk"><input type="checkbox" id="opaid" ${+o.paid ? 'checked' : ''}> Paiement reçu</span></label>
    <label class="f full"><span>Note interne (non visible par le client)</span><textarea id="onote">${esc(o.admin_note || '')}</textarea></label></div>
    <p class="hint" style="margin-top:8px">Passer une commande en « Annulée » remet automatiquement les articles en stock.</p></div>
   <div class="card"><h2>Historique</h2><div class="tl">${o.history.map(h => `<div><span class="pill ${h.s}">${ST[h.s]}</span><span class="muted small">${dt(h.t)}${h.u ? ' · ' + esc(h.u) : ''}</span></div>`).join('')}</div></div>`,
   `${o.status === 'cancelled' ? '<button class="btn red sm" id="odel">Supprimer</button>' : ''}<button class="btn" id="osave">Enregistrer</button>`);
  $('#osave', d).onclick = async () => { await run(() => api('order_update', { id: o.id, status: $('#ost', d).value, paid: $('#opaid', d).checked, admin_note: $('#onote', d).value }), 'Commande mise à jour'); d.close(); render(); };
  const del = $('#odel', d);
  if (del) del.onclick = async () => { if (!confirm('Supprimer définitivement cette commande ?')) return; await run(() => api('order_delete', { id: o.id }), 'Commande supprimée'); d.close(); render(); };
}

// ------------------------------------------------------------------ Produits
let CAT = null;
async function loadCat() { CAT = await api('catalog'); return CAT; }
const PF = { q: '', cat: '' };
async function vProducts() {
  await loadCat();
  const catName = id => (CAT.cats.find(c => c.id === id) || {}).name_fr || id;
  const list = CAT.products.filter(p => (!PF.cat || (PF.cat === '__deal' ? !!p.deal : p.cat === PF.cat)) && (!PF.q || (p.name_fr + ' ' + p.name_ar + ' ' + p.brand + ' ' + p.variants.map(v => v.ref).join(' ')).toLowerCase().includes(PF.q.toLowerCase())));
  const low = +(await api('settings')).settings.low_stock;
  $('#main').innerHTML = head('Produits & stock', `<button class="btn ghost" id="dadd">${ic('plus')}<span class="tl">Nouvelle bonne affaire</span></button><button class="btn" id="padd" aria-label="Ajouter un produit">${ic('plus')}<span class="tl">Ajouter un produit</span></button>`) + `
  <div class="bar"><input class="inp" id="pq" placeholder="Rechercher un produit, une référence…" value="${esc(PF.q)}">
   <select id="pc" class="selm"><option value="">Toutes les catégories</option><option value="__deal" ${PF.cat === '__deal' ? 'selected' : ''}>★ Bonnes affaires</option>${CAT.cats.map(c => `<option value="${c.id}" ${PF.cat === c.id ? 'selected' : ''}>${esc(c.name_fr)}</option>`).join('')}</select>
   <span class="muted small">${list.length} produit(s)</span></div>
  ${list.length ? `<div class="tw"><table class="t m-prod"><thead><tr><th></th><th>Produit</th><th>Catégorie</th><th class="num">Prix</th><th>Stock</th><th>Statut</th></tr></thead><tbody>
  ${list.map(p => {
    const st = p.variants.reduce((a, v) => a + +v.stock, 0), pr = p.variants.map(v => +v.price), lo = p.variants.some(v => +v.stock <= low);
    return `<tr class="cl" data-id="${esc(p.id)}"><td class="c-img"><img class="thumb" src="${img(p.imgs[0])}" alt="" loading="lazy"></td><td class="c-name"><b>${esc(p.name_fr)}</b><div class="muted small">${esc(p.brand)} · ${p.variants.length} variante(s) · ${esc(p.variants[0] ? p.variants[0].ref : '')}</div></td>
    <td class="small c-x">${esc(catName(p.cat))}</td><td class="num c-pr">${pr.length ? (Math.min(...pr) === Math.max(...pr) ? da(pr[0]) : 'dès ' + da(Math.min(...pr))) : '—'}</td>
    <td class="c-stk"><span class="pill ${st === 0 ? 'low' : lo ? 'new' : 'ok'}">${st} ${p.unit === 'm' ? 'm' : 'u.'}</span></td>
    <td class="c-sts">${+p.active ? '<span class="pill ok">En ligne</span>' : '<span class="pill">Masqué</span>'}${p.deal ? ' <span class="pill new">Bonne affaire</span>' : ''}</td></tr>`;
  }).join('')}</tbody></table></div>` : '<div class="card empty">Aucun produit.</div>'}`;
  let deb; $('#pq').oninput = e => { clearTimeout(deb); deb = setTimeout(() => { PF.q = e.target.value; vProducts().then(() => { const q = $('#pq'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }); }, 300); };
  $('#pc').onchange = e => { PF.cat = e.target.value; vProducts(); };
  $('#padd').onclick = () => editProduct(null);
  $('#dadd').onclick = () => editProduct(null, true);
  $$('tr.cl').forEach(tr => tr.onclick = () => editProduct(CAT.products.find(p => p.id === tr.dataset.id)));
}

async function upload(file) {
  const fd = new FormData(); fd.append('f', file);
  return (await api('upload', fd)).path;
}

function editProduct(p0, asDeal) {
  const isNew = !p0;
  const p = JSON.parse(JSON.stringify(p0 || { id: '', name_fr: '', name_ar: '', cat: (CAT.cats[0] || {}).id, sub: '', brand: CAT.brands[0] ? CAT.brands[0].name : '', imgs: [], unit: 'pc', opts: [], specs: [], trades: [], filters: {}, top: 0, nw: 0, deal: null, active: 1, sort: 0, variants: [{ ref: '', options: {}, price: 0, stock: 0 }] }));
  if (asDeal && !p.deal) p.deal = { base: '', old: '', st: ['', ''], why: [], det: ['', ''], gar: ['Garantie 12 mois · retour 7 jours', 'ضمان 12 شهرا · إرجاع خلال 7 أيام'] };
  let O = CAT.opts || {};
  const d = drawer(isNew ? (asDeal ? 'Nouvelle bonne affaire' : 'Nouveau produit') : esc(p.name_fr), '<div id="pf"></div>', `${isNew ? '' : '<button class="btn red sm" id="pdel">Supprimer</button>'}<button class="btn" id="psave">Enregistrer</button>`);
  const box = $('#pf', d);
  const sync = () => {
    const g = s => $(s, box);
    p.name_fr = g('[name=name_fr]').value; p.name_ar = g('[name=name_ar]').value; p.cat = g('[name=cat]').value; p.sub = g('[name=sub]').value;
    p.brand = g('[name=brand]').value; p.unit = g('[name=unit]').value; p.active = g('[name=active]').checked ? 1 : 0; p.top = g('[name=top]').checked ? 1 : 0; p.nw = g('[name=nw]').checked ? 1 : 0;
    p.opts = $$('[name=opt]:checked', box).map(i => i.value); p.trades = $$('[name=trade]:checked', box).map(i => i.value);
    p.variants = $$('.vrow', box).map(r => ({ ref: $('[data-k=ref]', r).value.trim(), price: +$('[data-k=price]', r).value || 0, stock: +$('[data-k=stock]', r).value || 0, options: Object.fromEntries($$('[data-o]', r).map(s => [s.dataset.o, s.value === '__new' ? '' : s.value])) }));
    p.specs = $$('.srow', box).map(r => ({ lfr: $('[data-k=lfr]', r).value, lar: $('[data-k=lar]', r).value, vfr: $('[data-k=vfr]', r).value, var: $('[data-k=var]', r).value })).filter(s => s.lfr.trim());
    const pr = +g('[name=f_prises]').value, fl = g('[name=f_len]').value;
    p.filters = {}; if (pr) p.filters.prises = pr; if (fl) p.filters.len = fl;
    if (g('[name=isdeal]').checked) {
      p.deal = { base: g('[name=d_base]').value, old: +g('[name=d_old]').value || null, st: [g('[name=d_st_fr]').value, g('[name=d_st_ar]').value],
        why: $$('.wrow', box).map(r => [$('[data-k=fr]', r).value, $('[data-k=ar]', r).value]).filter(w => w[0].trim()),
        det: [g('[name=d_det_fr]').value, g('[name=d_det_ar]').value], gar: [g('[name=d_gar_fr]').value, g('[name=d_gar_ar]').value] };
    } else p.deal = null;
  };
  const draw = () => {
    O = CAT.opts || {}; // options rechargées après « Gérer les options »
    p.opts = (p.opts || []).filter(k => O[k]);
    const cat = CAT.cats.find(c => c.id === p.cat) || { subs: [] };
    const dl = p.deal || { base: '', old: '', st: ['', ''], why: [], det: ['', ''], gar: ['Garantie 12 mois · retour 7 jours', 'ضمان 12 شهرا · إرجاع خلال 7 أيام'] };
    box.innerHTML = `
    <div class="card"><h2>Informations</h2><div class="fg">
     <label class="f"><span>Nom (français) *</span><input class="inp" name="name_fr" value="${esc(p.name_fr)}"></label>
     <label class="f"><span>Nom (arabe)</span><input class="inp ar" dir="rtl" name="name_ar" value="${esc(p.name_ar)}"></label>
     <label class="f"><span>Catégorie</span><select name="cat">${CAT.cats.map(c => `<option value="${c.id}" ${p.cat === c.id ? 'selected' : ''}>${esc(c.name_fr)}</option>`).join('')}</select></label>
     <label class="f"><span>Sous-catégorie</span><select name="sub"><option value="">—</option>${cat.subs.map(s => `<option value="${s.id}" ${p.sub === s.id ? 'selected' : ''}>${esc(s.fr)}</option>`).join('')}</select></label>
     <label class="f"><span>Marque</span><select name="brand">${CAT.brands.map(b => `<option ${p.brand === b.name ? 'selected' : ''}>${esc(b.name)}</option>`).join('')}${p.brand && !CAT.brands.some(b => b.name === p.brand) ? `<option selected>${esc(p.brand)}</option>` : ''}</select></label>
     <label class="f"><span>Unité de vente</span><select name="unit">${Object.entries(UNITS).map(([k, l]) => `<option value="${k}" ${p.unit === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
     <div class="full bar" style="margin:4px 0 0;gap:22px"><label class="chk"><input type="checkbox" name="active" ${+p.active ? 'checked' : ''}> En ligne</label><label class="chk"><input type="checkbox" name="top" ${+p.top ? 'checked' : ''}> Meilleure vente</label><label class="chk"><input type="checkbox" name="nw" ${+p.nw ? 'checked' : ''}> Nouveauté</label></div>
    </div></div>
    <div class="card"><h2>Photos</h2><div class="imgs">${p.imgs.map((k, i) => `<div class="im"><img src="${img(k)}" alt="">${i ? `<button class="mv" data-first="${i}" title="Mettre en premier">★</button>` : ''}<button data-rmimg="${i}" title="Retirer">×</button></div>`).join('')}
     <label class="add">+ Ajouter<br>une photo<input type="file" accept="image/*" multiple hidden id="pup"></label></div><p class="hint" style="margin-top:8px">La première photo est la photo principale. JPG, PNG ou WEBP, redimensionnées automatiquement.</p></div>
    <div class="card"><h2>Variantes, prix et stock</h2>
     <div class="bar" style="gap:16px"><span class="muted small">Options :</span>${Object.entries(O).map(([k, o]) => `<label class="chk small"><input type="checkbox" name="opt" value="${k}" ${p.opts.includes(k) ? 'checked' : ''}> ${esc(o.fr)}</label>`).join('')}<button class="btn ghost sm" id="optman" type="button">${ic('set')}Gérer les options</button></div>
     <div class="rows">${p.variants.map((v, i) => `<div class="row vrow" style="--cols:1.3fr ${p.opts.map(() => '1fr').join(' ')} 1fr .8fr 30px">
      <label class="ml v-ref"><small>Référence</small><input class="inp" data-k="ref" placeholder="Référence *" value="${esc(v.ref)}"></label>
      ${p.opts.map(k => `<label class="ml"><small>${esc(O[k].fr)}</small><select data-o="${k}" title="${esc(O[k].fr)}"><option value="">${esc(O[k].fr)}…</option>${Object.entries(O[k].v).map(([vk, vv]) => `<option value="${esc(vk)}" ${String((v.options || {})[k]) === vk ? 'selected' : ''}>${esc(vv[0])}</option>`).join('')}${(v.options || {})[k] && !(String(v.options[k]) in O[k].v) ? `<option value="${esc(v.options[k])}" selected>${esc(v.options[k])}</option>` : ''}<option value="__new">+ Nouvelle valeur…</option></select></label>`).join('')}
      <label class="ml"><small>Prix (DA)</small><input class="inp" data-k="price" type="number" inputmode="numeric" min="0" placeholder="Prix DA" value="${v.price}" title="Prix (DA)"></label>
      <label class="ml"><small>Stock</small><input class="inp" data-k="stock" type="number" inputmode="numeric" placeholder="Stock" value="${v.stock}" title="Stock"></label>
      <button class="del" data-rmv="${i}" title="Supprimer">×</button></div>`).join('')}</div>
     <div class="bar" style="margin:10px 0 0"><button class="btn ghost sm" id="vadd">${ic('plus')}Ajouter une variante</button><span class="hint">Colonnes : référence, ${p.opts.map(k => O[k].fr.toLowerCase()).join(', ')}${p.opts.length ? ', ' : ''}prix (DA), stock</span></div></div>
    <div class="card"><h2>Caractéristiques techniques</h2><div class="rows">${p.specs.map((s, i) => `<div class="row srow" style="--cols:1fr 1fr 1fr 1fr 30px"><input class="inp" data-k="lfr" placeholder="Libellé FR" value="${esc(s.lfr)}"><input class="inp ar" dir="rtl" data-k="lar" placeholder="Libellé AR" value="${esc(s.lar)}"><input class="inp" data-k="vfr" placeholder="Valeur FR" value="${esc(s.vfr)}"><input class="inp ar" dir="rtl" data-k="var" placeholder="Valeur AR" value="${esc(s.var)}"><button class="del" data-rms="${i}">×</button></div>`).join('')}</div>
     <button class="btn ghost sm" id="sadd" style="margin-top:10px">${ic('plus')}Ajouter une caractéristique</button></div>
    <div class="card"><h2>Classement</h2><div class="bar" style="gap:16px"><span class="muted small">Acheter par métier :</span>${CAT.trades.map(t => `<label class="chk small"><input type="checkbox" name="trade" value="${t[0]}" ${p.trades.includes(t[0]) ? 'checked' : ''}> ${esc(t[1])}</label>`).join('')}</div>
     <div class="fg"><label class="f"><span>Filtre « nombre de prises »</span><input class="inp" type="number" name="f_prises" min="0" value="${esc((p.filters || {}).prises || '')}"></label>
     <label class="f"><span>Filtre « longueur »</span><select name="f_len"><option value="">—</option>${Object.entries((O.len || { v: {} }).v).map(([k, v]) => `<option value="${k}" ${String((p.filters || {}).len) === k ? 'selected' : ''}>${v[0]}</option>`).join('')}</select></label></div></div>
    <div class="card"><h2><label class="chk"><input type="checkbox" name="isdeal" ${p.deal ? 'checked' : ''}> Bonne affaire (fin de série, déstockage…)</label></h2>
     <div class="fg" style="${p.deal ? '' : 'display:none'}" id="dealbox">
      <label class="f"><span>Produit neuf correspondant</span><select name="d_base"><option value="">—</option>${CAT.products.filter(x => x.id !== p.id && !x.deal).map(x => `<option value="${x.id}" ${dl.base === x.id ? 'selected' : ''}>${esc(x.name_fr)}</option>`).join('')}</select></label>
      <label class="f"><span>Ancien prix (DA, barré)</span><input class="inp" type="number" name="d_old" value="${esc(dl.old || '')}"></label>
      <label class="f"><span>État (FR)</span><input class="inp" name="d_st_fr" value="${esc(dl.st[0])}" placeholder="Neuf, emballage abîmé…"></label><label class="f"><span>État (AR)</span><input class="inp ar" dir="rtl" name="d_st_ar" value="${esc(dl.st[1])}"></label>
      <div class="full"><span class="muted small" style="font-weight:700">Raisons</span><div class="rows" style="margin-top:4px">${dl.why.map((w, i) => `<div class="row wrow" style="grid-template-columns:1fr 1fr 30px"><input class="inp" data-k="fr" value="${esc(w[0])}"><input class="inp ar" dir="rtl" data-k="ar" value="${esc(w[1])}"><button class="del" data-rmw="${i}">×</button></div>`).join('')}</div><button class="btn ghost sm" id="wadd" style="margin-top:8px">${ic('plus')}Ajouter une raison</button></div>
      <label class="f"><span>Détails (FR)</span><textarea name="d_det_fr">${esc(dl.det[0])}</textarea></label><label class="f"><span>Détails (AR)</span><textarea class="ar" dir="rtl" name="d_det_ar">${esc(dl.det[1])}</textarea></label>
      <label class="f"><span>Garantie (FR)</span><input class="inp" name="d_gar_fr" value="${esc(dl.gar[0])}"></label><label class="f"><span>Garantie (AR)</span><input class="inp ar" dir="rtl" name="d_gar_ar" value="${esc(dl.gar[1])}"></label>
     </div></div>`;
    $('[name=cat]', box).onchange = () => { sync(); p.sub = ''; draw(); };
    $$('[name=opt]', box).forEach(c => c.onchange = () => { sync(); draw(); });
    const reOpts = (k, sel) => editOpts(k, () => { sync(); if (sel) { const r = sel.closest('.vrow'); const i = $$('.vrow', box).indexOf(r); const vals = Object.keys(CAT.opts[k] ? CAT.opts[k].v : {}); if (i >= 0 && vals.length) p.variants[i].options[k] = vals[vals.length - 1]; } draw(); });
    $('#optman', box).onclick = () => { sync(); reOpts(null); };
    $$('select[data-o]', box).forEach(sel => sel.onchange = () => { if (sel.value !== '__new') return; sel.value = ''; sync(); reOpts(sel.dataset.o, sel); });
    $('[name=isdeal]', box).onchange = e => { sync(); if (e.target.checked && !p.deal) p.deal = dl; draw(); };
    $('#vadd', box).onclick = () => { sync(); p.variants.push({ ref: '', options: {}, price: p.variants[0] ? p.variants[0].price : 0, stock: 0 }); draw(); };
    $('#sadd', box).onclick = () => { sync(); p.specs.push({ lfr: '', lar: '', vfr: '', var: '' }); draw(); };
    const wa = $('#wadd', box); if (wa) wa.onclick = () => { sync(); p.deal.why.push(['', '']); draw(); };
    $$('[data-rmv]', box).forEach(b => b.onclick = () => { sync(); if (p.variants.length > 1) p.variants.splice(+b.dataset.rmv, 1); else toast('Il faut au moins une variante', 1); draw(); });
    $$('[data-rms]', box).forEach(b => b.onclick = () => { sync(); p.specs.splice(+b.dataset.rms, 1); draw(); });
    $$('[data-rmw]', box).forEach(b => b.onclick = () => { sync(); p.deal.why.splice(+b.dataset.rmw, 1); draw(); });
    $$('[data-rmimg]', box).forEach(b => b.onclick = () => { sync(); p.imgs.splice(+b.dataset.rmimg, 1); draw(); });
    $$('[data-first]', box).forEach(b => b.onclick = () => { sync(); const [x] = p.imgs.splice(+b.dataset.first, 1); p.imgs.unshift(x); draw(); });
    $('#pup', box).onchange = async e => {
      sync();
      for (const f of e.target.files) { try { p.imgs.push(await upload(f)); } catch (err) { toast(err.message, 1); } }
      draw(); toast('Photo(s) ajoutée(s)');
    };
  };
  draw();
  $('#psave', d).onclick = async () => {
    sync();
    for (const [i, v] of p.variants.entries()) {
      const miss = p.opts.filter(k => !(v.options || {})[k]);
      if (miss.length) return toast(`Variante ${i + 1}${v.ref ? ' (' + v.ref + ')' : ''} : choisissez ${miss.map(k => '« ' + (O[k] ? O[k].fr : k) + ' »').join(' et ')}`, 1);
    }
    const body = { ...p, _new: isNew };
    if (!body.imgs.length) body.imgs = [];
    const r = await run(() => api('product_save', body), 'Produit enregistré');
    d.close(); vProducts();
    return r;
  };
  const del = $('#pdel', d);
  if (del) del.onclick = async () => { if (!confirm(`Supprimer « ${p.name_fr} » ? Cette action est définitive.`)) return; await run(() => api('product_delete', { id: p.id }), 'Produit supprimé'); d.close(); vProducts(); };
}

// ------------------------------------------------------------------ Catégories & marques
async function vCats() {
  await loadCat();
  const cnt = id => CAT.products.filter(p => p.cat === id).length;
  $('#main').innerHTML = head('Catégories & marques', `<button class="btn ghost" id="optm">${ic('set')}<span class="tl">Options des produits</span></button><button class="btn" id="cadd" aria-label="Ajouter une catégorie">${ic('plus')}<span class="tl">Ajouter une catégorie</span></button>`) + `
  <div class="grid g2 g21" style="align-items:start">
   <div class="tw"><table class="t m-cats"><thead><tr><th></th><th>Catégorie</th><th>Sous-catégories</th><th class="num">Produits</th><th>Statut</th></tr></thead><tbody>
   ${CAT.cats.map(c => `<tr class="cl" data-id="${esc(c.id)}"><td class="c-img"><img class="thumb" src="${img(c.img)}" alt=""></td><td class="c-name"><b>${esc(c.name_fr)}</b><div class="muted small ar" dir="rtl">${esc(c.name_ar)}</div></td><td class="small c-sub">${c.subs.map(s => esc(s.fr)).join(', ') || '—'}</td><td class="num c-cnt" data-l="Produits : ">${cnt(c.id)}</td><td class="c-sts">${+c.active ? '<span class="pill ok">Visible</span>' : '<span class="pill">Masquée</span>'}</td></tr>`).join('')}
   </tbody></table></div>
   <div class="card"><h2>Marques</h2><div class="rows" id="brs">${CAT.brands.map(b => `<div class="row" style="grid-template-columns:1fr 30px"><input class="inp" value="${esc(b.name)}"><button class="del">×</button></div>`).join('')}</div>
    <div class="bar" style="margin:10px 0 0"><button class="btn ghost sm" id="badd">${ic('plus')}Ajouter</button><button class="btn sm" id="bsave">Enregistrer les marques</button></div>
    <p class="hint" style="margin-top:8px">L'ordre ici est l'ordre d'affichage sur le site.</p></div>
  </div>`;
  const bind = () => $$('#brs .del').forEach(b => b.onclick = () => b.parentNode.remove());
  bind();
  $('#badd').onclick = () => { $('#brs').insertAdjacentHTML('beforeend', '<div class="row" style="grid-template-columns:1fr 30px"><input class="inp" placeholder="Nom de la marque"><button class="del">×</button></div>'); bind(); };
  $('#bsave').onclick = () => run(() => api('brands_save', { brands: $$('#brs input').map(i => i.value) }), 'Marques enregistrées');
  $('#cadd').onclick = () => editCat(null);
  $('#optm').onclick = () => editOpts(null);
  $$('tr.cl').forEach(tr => tr.onclick = () => editCat(CAT.cats.find(c => c.id === tr.dataset.id)));
}
function editCat(c0) {
  const isNew = !c0;
  const c = JSON.parse(JSON.stringify(c0 || { id: '', name_fr: '', name_ar: '', nav_fr: '', nav_ar: '', img: 'elec', subs: [], sort: CAT.cats.length, active: 1 }));
  const d = drawer(isNew ? 'Nouvelle catégorie' : esc(c.name_fr), '<div id="cf"></div>', `${isNew ? '' : '<button class="btn red sm" id="cdel">Supprimer</button>'}<button class="btn" id="csave">Enregistrer</button>`);
  const box = $('#cf', d);
  const sync = () => {
    ['name_fr', 'name_ar', 'nav_fr', 'nav_ar'].forEach(k => c[k] = $(`[name=${k}]`, box).value);
    c.sort = +$('[name=sort]', box).value || 0; c.active = $('[name=active]', box).checked ? 1 : 0;
    c.subs = $$('.crow', box).map(r => ({ id: r.dataset.id || '', fr: $('[data-k=fr]', r).value, ar: $('[data-k=ar]', r).value }));
  };
  const draw = () => {
    box.innerHTML = `<div class="card"><div class="fg">
     <label class="f"><span>Nom (français) *</span><input class="inp" name="name_fr" value="${esc(c.name_fr)}"></label><label class="f"><span>Nom (arabe)</span><input class="inp ar" dir="rtl" name="name_ar" value="${esc(c.name_ar)}"></label>
     <label class="f"><span>Nom court dans le menu (FR)</span><input class="inp" name="nav_fr" value="${esc(c.nav_fr)}" placeholder="Laisser vide = pas dans le menu"></label><label class="f"><span>Nom court dans le menu (AR)</span><input class="inp ar" dir="rtl" name="nav_ar" value="${esc(c.nav_ar)}"></label>
     <label class="f"><span>Ordre d'affichage</span><input class="inp" type="number" name="sort" value="${esc(c.sort)}"></label><label class="f" style="align-self:end;padding-bottom:9px"><span class="chk"><input type="checkbox" name="active" ${+c.active ? 'checked' : ''}> Visible sur le site</span></label>
    </div></div>
    <div class="card"><h2>Image</h2><div class="imgs"><div class="im"><img src="${img(c.img)}" alt=""></div><label class="add">Changer<input type="file" accept="image/*" hidden id="cup"></label></div></div>
    <div class="card"><h2>Sous-catégories</h2><div class="rows">${c.subs.map((s, i) => `<div class="row crow" data-id="${esc(s.id)}" style="grid-template-columns:1fr 1fr 30px"><input class="inp" data-k="fr" placeholder="Nom FR" value="${esc(s.fr)}"><input class="inp ar" dir="rtl" data-k="ar" placeholder="Nom AR" value="${esc(s.ar)}"><button class="del" data-rm="${i}">×</button></div>`).join('')}</div>
     <button class="btn ghost sm" id="sadd" style="margin-top:10px">${ic('plus')}Ajouter une sous-catégorie</button></div>`;
    $('#sadd', box).onclick = () => { sync(); c.subs.push({ id: '', fr: '', ar: '' }); draw(); };
    $$('[data-rm]', box).forEach(b => b.onclick = () => { sync(); c.subs.splice(+b.dataset.rm, 1); draw(); });
    $('#cup', box).onchange = async e => { sync(); try { c.img = await upload(e.target.files[0]); draw(); } catch (err) { toast(err.message, 1); } };
  };
  draw();
  $('#csave', d).onclick = async () => { sync(); await run(() => api('cat_save', { ...c, _new: isNew }), 'Catégorie enregistrée'); d.close(); vCats(); };
  const del = $('#cdel', d);
  if (del) del.onclick = async () => { if (!confirm('Supprimer cette catégorie ?')) return; await run(() => api('cat_delete', { id: c.id }), 'Catégorie supprimée'); d.close(); vCats(); };
}

// ------------------------------------------------------------------ Livraison
async function vShip() {
  const { wilayas: W } = await api('wilayas');
  $('#main').innerHTML = head('Livraison par wilaya', `<button class="btn" id="wsave">Enregistrer</button>`) + `
  <div class="card" style="margin-bottom:14px"><div class="bar" style="margin:0"><b class="small">Modifier toutes les wilayas cochées :</b>
   <input class="inp sm140" id="bh" type="number" inputmode="numeric" placeholder="Prix domicile"><input class="inp sm140" id="bd" type="number" inputmode="numeric" placeholder="Prix bureau">
   <button class="btn ghost sm" id="bapply">Appliquer</button><button class="btn ghost sm" id="ball">Tout activer</button><button class="btn ghost sm" id="bnone">Tout désactiver</button></div>
   <p class="hint" style="margin-top:8px">Laissez un prix vide pour rendre ce mode de livraison indisponible dans la wilaya. Le retrait en magasin se règle dans « Paiement & réglages ».</p></div>
  <div class="tw"><table class="t m-ship" id="wt"><thead><tr><th>Wilaya</th><th>Domicile (DA)</th><th>Bureau / relais (DA)</th><th>Délai (FR)</th><th>Délai (AR)</th><th>Communes</th></tr></thead><tbody>
  ${W.map(w => `<tr data-code="${w.code}"><td class="s-name"><label class="chk"><input type="checkbox" class="chkw" ${+w.active ? 'checked' : ''}> <span><b>${String(w.code).padStart(2, '0')}</b> ${esc(w.name_fr)}</span></label></td>
   <td class="s-h" data-l="Domicile (DA)"><input class="inp" data-k="home_price" type="number" inputmode="numeric" min="0" value="${w.home_price ?? ''}"></td><td class="s-d" data-l="Bureau / relais (DA)"><input class="inp" data-k="desk_price" type="number" inputmode="numeric" min="0" value="${w.desk_price ?? ''}"></td>
   <td class="s-fr" data-l="Délai (FR)"><input class="inp" data-k="delay_fr" value="${esc(w.delay_fr)}"></td><td class="s-ar" data-l="Délai (AR)"><input class="inp ar" dir="rtl" data-k="delay_ar" value="${esc(w.delay_ar)}"></td>
   <td class="s-c"><button class="btn ghost sm" data-com="${w.code}" title="Communes">${w.communes.length ? w.communes.length + ' communes' : ((window.BP_COM || {})[w.code] || []).length + ' communes'}</button></td></tr>`).join('')}
  </tbody></table></div>`;
  const read = () => W.map(w => {
    const r = $(`tr[data-code="${w.code}"]`);
    const v = k => $(`[data-k=${k}]`, r).value;
    return { ...w, active: $('.chkw', r).checked, home_price: v('home_price'), desk_price: v('desk_price'), delay_fr: v('delay_fr'), delay_ar: v('delay_ar') };
  });
  $('#bapply').onclick = () => $$('#wt tbody tr').forEach(r => { if (!$('.chkw', r).checked) return; if ($('#bh').value !== '') $('[data-k=home_price]', r).value = $('#bh').value; if ($('#bd').value !== '') $('[data-k=desk_price]', r).value = $('#bd').value; });
  $('#ball').onclick = () => $$('.chkw').forEach(c => c.checked = true);
  $('#bnone').onclick = () => $$('.chkw').forEach(c => c.checked = false);
  $('#wsave').onclick = () => run(() => api('wilayas_save', { wilayas: read() }), 'Livraison enregistrée');
  $$('[data-com]').forEach(b => b.onclick = () => {
    const w = W.find(x => x.code == b.dataset.com);
    const d = drawer(`Communes – ${esc(w.name_fr)}`, `<div class="card"><p class="hint" style="margin-bottom:10px">Liste proposée au client sur la fiche produit et à la commande. Par défaut, toutes les communes officielles de la wilaya sont proposées ; vous pouvez en retirer ou en ajouter.</p><div class="rows" id="crs">${(w.communes.length ? w.communes : ((window.BP_COM || {})[w.code] || []).map(c => ({ fr: c[0], ar: c[1] || '' }))).map(c => `<div class="row" style="grid-template-columns:1fr 1fr 30px"><input class="inp" data-k="fr" value="${esc(c.fr)}"><input class="inp ar" dir="rtl" data-k="ar" value="${esc(c.ar)}"><button class="del">×</button></div>`).join('')}</div><button class="btn ghost sm" id="cadd" style="margin-top:10px">${ic('plus')}Ajouter une commune</button></div>`, '<button class="btn" id="cok">Valider</button>');
    const bind = () => $$('#crs .del', d).forEach(x => x.onclick = () => x.parentNode.remove());
    bind();
    $('#cadd', d).onclick = () => { $('#crs', d).insertAdjacentHTML('beforeend', '<div class="row" style="grid-template-columns:1fr 1fr 30px"><input class="inp" data-k="fr" placeholder="Nom FR"><input class="inp ar" dir="rtl" data-k="ar" placeholder="Nom AR"><button class="del">×</button></div>'); bind(); };
    $('#cok', d).onclick = () => { w.communes = $$('#crs .row', d).map(r => ({ fr: $('[data-k=fr]', r).value, ar: $('[data-k=ar]', r).value })).filter(c => c.fr.trim()); b.textContent = (w.communes.length || ((window.BP_COM || {})[w.code] || []).length) + ' communes'; d.close(); toast('Pensez à cliquer sur « Enregistrer »'); };
  });
}

// ------------------------------------------------------------------ Réglages
async function vSettings() {
  const { settings: s } = await api('settings');
  const f = (k, l, ar, ta) => `<label class="f"><span>${l}</span>${ta ? `<textarea name="${k}" ${ar ? 'class="ar" dir="rtl"' : ''}>${esc(s[k])}</textarea>` : `<input class="inp ${ar ? 'ar' : ''}" ${ar ? 'dir="rtl"' : ''} name="${k}" value="${esc(s[k])}">`}</label>`;
  $('#main').innerHTML = head('Paiement & réglages', `<button class="btn" id="ssave">Enregistrer</button>`) + `
  <div class="grid g2" style="align-items:start">
   <div class="card"><h2>Modes de paiement proposés</h2>
    ${Object.entries(PAYS).map(([k, l]) => `<div style="padding:8px 0;border-bottom:1px solid var(--line)"><label class="chk"><input type="checkbox" name="pay" value="${k}" ${(s.pay_methods || []).includes(k) ? 'checked' : ''}> ${l}</label>${k === 'cib' || k === 'edh' ? '<div class="hint" style="margin-inline-start:25px">Paiement en ligne : nécessite un contrat avec la SATIM / Algérie Poste. Sans contrat, la commande est enregistrée et le paiement se règle ensuite.</div>' : ''}${k === 'bm' ? '<div class="hint" style="margin-inline-start:25px">Le client reçoit les instructions de virement ci-dessous.</div>' : ''}</div>`).join('')}
    <div class="fg" style="margin-top:12px">${f('rip_fr', 'Instructions BaridiMob / RIP (FR)')}${f('rip_ar', 'Instructions BaridiMob / RIP (AR)', 1)}</div>
    <h2 style="margin-top:18px">Livraison & stock</h2>
    <label class="chk"><input type="checkbox" name="shop_pickup" ${s.shop_pickup ? 'checked' : ''}> Proposer le retrait gratuit en magasin</label>
    <div class="fg" style="margin-top:12px"><label class="f"><span>Alerte « stock bas » à partir de</span><input class="inp" type="number" min="0" name="low_stock" value="${esc(s.low_stock)}"></label>
    <label class="f"><span>Préfixe des n° de commande</span><input class="inp" name="order_prefix" value="${esc(s.order_prefix)}" maxlength="6"></label></div>
    <h2 style="margin-top:18px">Notifications par e-mail</h2>
    <label class="f"><span>Adresses qui reçoivent les commandes, demandes de location et de devis</span><input class="inp" name="notify_email" value="${esc(s.notify_email || '')}" placeholder="${esc(s.email || 'contact@bricopac.com')}" dir="ltr"></label>
    <p class="hint">Plusieurs adresses possibles, séparées par une virgule. Laissez vide pour utiliser l'e-mail de contact de la boutique.</p>
    <button type="button" class="btn ghost sm" id="ntest">Envoyer un e-mail de test</button>
   </div>
   <div class="card"><h2>Informations de la boutique</h2><div class="fg">
    ${f('tel', 'Téléphone')}${f('email', 'E-mail')}${f('address_fr', 'Adresse (FR)')}${f('address_ar', 'Adresse (AR)', 1)}${f('hours_fr', 'Horaires (FR)')}${f('hours_ar', 'Horaires (AR)', 1)}
    ${f('facebook', 'Lien Facebook')}${f('instagram', 'Lien Instagram')}${f('tiktok', 'Lien TikTok')}</div>
    <h2 style="margin-top:18px">Textes du site</h2><div class="fg">${f('hero_t_fr', "Titre d'accueil (FR)")}${f('hero_t_ar', "Titre d'accueil (AR)", 1)}${f('hero_p_fr', "Sous-titre d'accueil (FR)")}${f('hero_p_ar', "Sous-titre d'accueil (AR)", 1)}
    ${f('about_fr', 'Présentation – pied de page (FR)', 0, 1)}${f('about_ar', 'Présentation – pied de page (AR)', 1, 1)}</div></div>
  </div>
  <div class="grid g2" style="margin-top:16px;align-items:start">
   <div class="card"><h2>Mode maquette</h2><label class="chk"><input type="checkbox" name="maquette" ${s.maquette ? 'checked' : ''}> Afficher le filigrane « Maquette » et la protection anti-copie</label><p class="hint" style="margin-top:6px">À décocher lors de la mise en ligne définitive.</p></div>
   <div class="card"><h2>Mon mot de passe</h2><div class="fg"><label class="f"><span>Mot de passe actuel</span><input class="inp" type="password" id="pw0" autocomplete="current-password"></label><label class="f"><span>Nouveau (8 caractères min.)</span><input class="inp" type="password" id="pw1" autocomplete="new-password"></label></div><button class="btn navy sm" id="pwb" style="margin-top:10px">Changer le mot de passe</button></div>
  </div>`;
  $('#ssave').onclick = () => {
    const d = {};
    $$('#main [name]').forEach(i => { if (i.name === 'pay') return; d[i.name] = i.type === 'checkbox' ? i.checked : i.value; });
    d.pay_methods = $$('[name=pay]:checked').map(i => i.value);
    if (!d.pay_methods.length) return toast('Gardez au moins un mode de paiement', 1);
    run(() => api('settings_save', d), 'Réglages enregistrés');
  };
  $('#pwb').onclick = () => run(() => api('password', { old: $('#pw0').value, new: $('#pw1').value }), 'Mot de passe changé').then(() => { $('#pw0').value = $('#pw1').value = ''; });
}

// ------------------------------------------------------------------ Options des variantes (longueur, couleur, puissance…)
function editOpts(focus, onSaved) {
  const O = JSON.parse(JSON.stringify(CAT.opts || {}));
  const L = Object.entries(O).map(([k, o]) => ({ k, fr: o.fr, ar: o.ar, v: Object.entries(o.v || {}).map(([vk, vv]) => ({ k: vk, fr: vv[0], ar: vv[1] || '', c: vv[2] || '' })) }));
  if (focus) { const o = L.find(x => x.k === focus); if (o) o.v.push({ k: '', fr: '', ar: '', c: '' }); }
  const d = drawer('Options des produits', '<div id="of"></div>', '<button class="btn" id="osave">Enregistrer</button>');
  const box = $('#of', d);
  const slug = t => (t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9.]+/g, '-').replace(/^-+|-+$/g, '');
  const sync = () => {
    $$('.ocard', box).forEach((c, i) => {
      const o = L[i]; o.fr = $('[data-k=fr]', c).value; o.ar = $('[data-k=ar]', c).value;
      o.v = $$('.orow', c).map((r, j) => ({ k: o.v[j] ? o.v[j].k : '', fr: $('[data-k=vfr]', r).value, ar: $('[data-k=var]', r).value, c: $('[data-k=col]', r).checked ? $('[data-k=hex]', r).value : '' }));
    });
  };
  const draw = () => {
    box.innerHTML = `<p class="hint" style="margin:0 0 12px">Créez ici vos propres options (longueur, couleur, puissance, taille…) et leurs valeurs. Elles apparaissent ensuite dans les variantes de chaque produit et sur la fiche produit du site.</p>
    ${L.map((o, i) => `<div class="card ocard"><div class="fg">
      <label class="f"><span>Nom de l'option (français)</span><input class="inp" data-k="fr" value="${esc(o.fr)}" placeholder="Ex. Puissance"></label>
      <label class="f"><span>Nom (arabe)</span><input class="inp ar" dir="rtl" data-k="ar" value="${esc(o.ar)}"></label></div>
      <div class="rows" style="margin-top:10px">${o.v.map((v, j) => `<div class="row orow" style="--cols:1fr 1fr 150px 30px">
        <input class="inp" data-k="vfr" value="${esc(v.fr)}" placeholder="Valeur FR (ex. 2000 W)">
        <input class="inp ar" dir="rtl" data-k="var" value="${esc(v.ar)}" placeholder="Valeur AR">
        <label class="chk small" title="Pastille de couleur sur le site"><input type="checkbox" data-k="col" ${v.c ? 'checked' : ''}> Couleur <input type="color" data-k="hex" value="${esc(v.c || '#cccccc')}" style="width:34px;height:26px;border:0;padding:0;background:none"></label>
        <button class="del" data-rmv="${i}|${j}" title="Supprimer cette valeur">×</button></div>`).join('')}</div>
      <div class="bar" style="margin:10px 0 0"><button class="btn ghost sm" data-addv="${i}">${ic('plus')}Ajouter une valeur</button><button class="btn ghost sm" data-rmo="${i}" style="margin-left:auto;color:var(--red)">Supprimer l'option</button></div></div>`).join('')}
    <button class="btn ghost" id="oadd">${ic('plus')}Nouvelle option</button>`;
    $$('[data-addv]', box).forEach(b => b.onclick = () => { sync(); L[+b.dataset.addv].v.push({ k: '', fr: '', ar: '', c: '' }); draw(); $$('.ocard', box)[+b.dataset.addv].querySelectorAll('[data-k=vfr]').forEach((x, n, a) => n === a.length - 1 && x.focus()); });
    $$('[data-rmv]', box).forEach(b => b.onclick = () => { sync(); const [i, j] = b.dataset.rmv.split('|').map(Number); L[i].v.splice(j, 1); draw(); });
    $$('[data-rmo]', box).forEach(b => b.onclick = () => {
      sync(); const o = L[+b.dataset.rmo]; const n = CAT.products.filter(p => (p.opts || []).includes(o.k)).length;
      if (n && !confirm(`L'option « ${o.fr} » est utilisée par ${n} produit(s). La supprimer quand même ?`)) return;
      L.splice(+b.dataset.rmo, 1); draw();
    });
    $('#oadd', box).onclick = () => { sync(); L.push({ k: '', fr: '', ar: '', v: [{ k: '', fr: '', ar: '', c: '' }] }); draw(); const f = $$('.ocard [data-k=fr]', box); f[f.length - 1].focus(); };
    if (focus) { const i = L.findIndex(x => x.k === focus); const c = $$('.ocard', box)[i]; if (c) { c.scrollIntoView({ block: 'center' }); const f = c.querySelectorAll('[data-k=vfr]'); if (f.length) f[f.length - 1].focus(); } }
  };
  draw();
  $('#osave', d).onclick = async () => {
    sync();
    const out = {}, used = new Set(Object.keys(O));
    for (const o of L) {
      if (!o.fr.trim()) { if (o.v.some(v => v.fr.trim())) return toast("Donnez un nom à chaque option", 1); continue; }
      let k = o.k;
      if (!k) { const b = slug(o.fr) || 'opt'; k = b; let n = 2; while (used.has(k) || out[k]) k = b + '-' + n++; used.add(k); }
      const v = {}, vk = new Set(o.v.map(x => x.k).filter(Boolean));
      for (const x of o.v) {
        if (!x.fr.trim()) continue;
        let key = x.k;
        if (!key) { const b = slug(x.fr) || 'v'; key = b; let n = 2; while (vk.has(key) || v[key]) key = b + '-' + n++; vk.add(key); }
        v[key] = [x.fr.trim(), x.ar.trim() || x.fr.trim(), ...(x.c ? [x.c] : [])];
      }
      out[k] = { fr: o.fr.trim(), ar: o.ar.trim() || o.fr.trim(), v };
    }
    const r = await run(() => api('opts_save', { opts: out }), 'Options enregistrées');
    CAT.opts = r.opts; d.close(); if (onSaved) onSaved();
  };
}

// ------------------------------------------------------------------ Location (matériel)
async function vRent() {
  const { rentals } = await api('rentals');
  const pr = r => `${da(r.d)} / jour`;
  $('#main').innerHTML = head('Location de matériel', `<button class="btn" id="radd">${ic('plus')}<span class="tl">Ajouter du matériel</span></button>`) + `
  <p class="hint" style="margin:-6px 0 14px">Le matériel ajouté ici apparaît dans la rubrique <b>Location</b> du site. Les demandes de réservation arrivent dans <a href="#reqs">Demandes</a> et par e-mail. Une réservation passée en « Confirmée » bloque l'unité sur le calendrier du site.</p>
  ${rentals.length ? `<div class="tw"><table class="t"><thead><tr><th></th><th>Matériel</th><th class="num">Prix</th><th class="num">Caution</th><th>Unités</th><th>Statut</th></tr></thead><tbody>
  ${rentals.map(r => `<tr class="cl" data-id="${esc(r.id)}"><td class="c-img">${r.img ? `<img class="thumb" src="${img(r.img)}" alt="">` : ''}</td><td><b>${esc(r.name_fr)}</b><div class="muted small ar" dir="rtl">${esc(r.name_ar)}</div></td><td class="num">${pr(r)}<div class="muted small">semaine ${da(r.w)}</div></td><td class="num">${da(r.cau)}</td><td class="small">${r.units.map(u => esc(u.id) + (u.mt ? ' (maintenance)' : '')).join(', ')}</td><td>${+r.active ? '<span class="pill ok">En ligne</span>' : '<span class="pill">Masqué</span>'}</td></tr>`).join('')}
  </tbody></table></div>` : '<div class="card empty">Aucun matériel en location.</div>'}`;
  $('#radd').onclick = () => editRental(null);
  $$('tr.cl').forEach(tr => tr.onclick = () => editRental(rentals.find(r => r.id === tr.dataset.id)));
}

function editRental(r0) {
  const isNew = !r0;
  const r = JSON.parse(JSON.stringify(r0 || { id: '', name_fr: '', name_ar: '', img: '', svg: '', d: '', we: '', w: '', cau: '', specs: [], acc: [], units: [{ id: '', mt: 0 }], active: 1, sort: 0 }));
  const d = drawer(isNew ? 'Nouveau matériel en location' : esc(r.name_fr), '<div id="rf"></div>', `${isNew ? '' : '<button class="btn red sm" id="rdel">Supprimer</button>'}<button class="btn" id="rsave">Enregistrer</button>`);
  const box = $('#rf', d);
  const g = n => $(`[name=${n}]`, box);
  const sync = () => {
    ['name_fr', 'name_ar', 'd', 'we', 'w', 'cau'].forEach(k => r[k] = g(k).value);
    r.active = g('active').checked ? 1 : 0;
    r.specs = $$('.srow', box).map(x => $$('input', x).map(i => i.value));
    r.acc = $$('.arow', box).map(x => $$('input', x).map(i => i.value));
    r.units = $$('.urow', box).map(x => ({ id: $('input[type=text]', x).value.trim(), mt: $('input[type=checkbox]', x).checked ? 1 : 0 }));
  };
  const draw = () => {
    box.innerHTML = `<div class="card"><h2>Informations</h2><div class="fg">
     <label class="f"><span>Nom (français) *</span><input class="inp" name="name_fr" value="${esc(r.name_fr)}" placeholder="Ex. Marteau-piqueur 1500 W"></label>
     <label class="f"><span>Nom (arabe)</span><input class="inp ar" dir="rtl" name="name_ar" value="${esc(r.name_ar)}"></label>
     <div class="full bar"><label class="chk"><input type="checkbox" name="active" ${+r.active ? 'checked' : ''}> En ligne sur le site</label></div></div></div>
    <div class="card"><h2>Photo</h2><div class="imgs">${r.img ? `<div class="im"><img src="${img(r.img)}" alt=""><button data-rmimg title="Retirer">×</button></div>` : ''}<label class="add">${r.img ? 'Changer' : '+ Ajouter'}<br>la photo<input type="file" accept="image/*" hidden id="rup"></label></div><p class="hint" style="margin-top:8px">Photo carrée 1200 × 1200 px sur fond blanc, idéalement.</p></div>
    <div class="card"><h2>Tarifs (DA)</h2><div class="fg">
     <label class="f"><span>Prix par jour *</span><input class="inp" type="number" min="0" name="d" value="${esc(r.d)}"></label>
     <label class="f"><span>Forfait week-end (jeudi → samedi, 2 jours max)</span><input class="inp" type="number" min="0" name="we" value="${esc(r.we)}"></label>
     <label class="f"><span>Prix par semaine</span><input class="inp" type="number" min="0" name="w" value="${esc(r.w)}"></label>
     <label class="f"><span>Caution</span><input class="inp" type="number" min="0" name="cau" value="${esc(r.cau)}"></label></div>
     <p class="hint">L'acompte affiché au client est de 30 % du prix de la location.</p></div>
    <div class="card"><h2>Unités disponibles</h2><p class="hint" style="margin:0 0 8px">Une ligne par appareil (ex. MP-01, MP-02). Cochez « En maintenance » pour le rendre indisponible.</p>
     <div class="rows">${r.units.map((u, i) => `<div class="row urow" style="--cols:1fr auto 30px"><input class="inp" type="text" value="${esc(u.id)}" placeholder="Code unité (ex. MP-0${i + 1})"><label class="chk small"><input type="checkbox" ${u.mt ? 'checked' : ''}> En maintenance</label><button class="del" data-rmu="${i}">×</button></div>`).join('')}</div>
     <button class="btn ghost sm" id="uadd" style="margin-top:10px">${ic('plus')}Ajouter une unité</button></div>
    <div class="card"><h2>Caractéristiques</h2><div class="rows">${r.specs.map((x, i) => `<div class="row srow" style="--cols:1fr 1fr 1fr 1fr 30px"><input class="inp" value="${esc(x[0])}" placeholder="Libellé FR"><input class="inp ar" dir="rtl" value="${esc(x[1])}" placeholder="Libellé AR"><input class="inp" value="${esc(x[2])}" placeholder="Valeur FR"><input class="inp ar" dir="rtl" value="${esc(x[3])}" placeholder="Valeur AR"><button class="del" data-rms="${i}">×</button></div>`).join('')}</div>
     <button class="btn ghost sm" id="sadd" style="margin-top:10px">${ic('plus')}Ajouter une caractéristique</button></div>
    <div class="card"><h2>Accessoires fournis</h2><div class="rows">${r.acc.map((x, i) => `<div class="row arow" style="--cols:1fr 1fr 30px"><input class="inp" value="${esc(x[0])}" placeholder="Accessoire (FR)"><input class="inp ar" dir="rtl" value="${esc(x[1])}" placeholder="Accessoire (AR)"><button class="del" data-rma="${i}">×</button></div>`).join('')}</div>
     <button class="btn ghost sm" id="aadd" style="margin-top:10px">${ic('plus')}Ajouter un accessoire</button></div>`;
    $('#uadd', box).onclick = () => { sync(); r.units.push({ id: '', mt: 0 }); draw(); };
    $('#sadd', box).onclick = () => { sync(); r.specs.push(['', '', '', '']); draw(); };
    $('#aadd', box).onclick = () => { sync(); r.acc.push(['', '']); draw(); };
    $$('[data-rmu]', box).forEach(b => b.onclick = () => { sync(); r.units.splice(+b.dataset.rmu, 1); draw(); });
    $$('[data-rms]', box).forEach(b => b.onclick = () => { sync(); r.specs.splice(+b.dataset.rms, 1); draw(); });
    $$('[data-rma]', box).forEach(b => b.onclick = () => { sync(); r.acc.splice(+b.dataset.rma, 1); draw(); });
    const rm = $('[data-rmimg]', box); if (rm) rm.onclick = () => { sync(); r.img = ''; draw(); };
    $('#rup', box).onchange = async e => { sync(); const f = e.target.files[0]; if (!f) return; try { r.img = await upload(f); r.svg = ''; toast('Photo ajoutée'); } catch (err) { toast(err.message, 1); } draw(); };
  };
  draw();
  $('#rsave', d).onclick = async () => { sync(); await run(() => api('rental_save', { ...r, _new: isNew }), 'Matériel enregistré'); d.close(); vRent(); };
  const del = $('#rdel', d);
  if (del) del.onclick = async () => { if (!confirm(`Supprimer « ${r.name_fr} » de la location ?`)) return; await run(() => api('rental_delete', { id: r.id }), 'Matériel supprimé'); d.close(); vRent(); };
}

// ------------------------------------------------------------------ Demandes (location + devis pro)
const RST = { new: 'Nouvelle', confirmed: 'Confirmée', ongoing: 'En cours', done: 'Terminée', cancelled: 'Annulée' };
let RF = '';
async function vReqs() {
  const r = await api('requests', null, RF ? `&type=${RF}` : '');
  S.newReq = Object.values(r.new || {}).reduce((a, n) => a + +n, 0);
  const fd = s => s ? s.split('-').reverse().join('/') : '';
  const pill = s => `<span class="pill ${s === 'new' ? 'new' : s === 'cancelled' ? '' : 'ok'}">${RST[s] || s}</span>`;
  $('#main').innerHTML = head('Demandes') + `
  <div class="bar"><select id="rft" class="selm"><option value="">Toutes les demandes</option><option value="rent" ${RF === 'rent' ? 'selected' : ''}>Location (${(r.new || {}).rent || 0} nouvelle·s)</option><option value="quote" ${RF === 'quote' ? 'selected' : ''}>Devis professionnels (${(r.new || {}).quote || 0} nouvelle·s)</option></select><span class="muted small">${r.requests.length} demande(s) · chaque demande arrive aussi par e-mail (adresse dans Paiement & réglages)</span></div>
  ${r.requests.length ? `<div class="tw"><table class="t"><thead><tr><th>Référence</th><th>Type</th><th>Client</th><th>Détail</th><th>Statut</th></tr></thead><tbody>
  ${r.requests.map(q => `<tr class="cl" data-id="${q.id}"><td><b>${esc(q.ref)}</b><div class="muted small">${dt(q.created)}</div></td><td>${q.type === 'rent' ? 'Location' : 'Devis pro'}</td><td>${esc(q.name)}<div class="muted small">${esc(q.tel)}</div></td>
   <td class="small">${q.type === 'rent' ? `${esc(q.rental_name || q.rental_id)} · ${esc(q.unit)}<br>${fd(q.d_from)} → ${fd(q.d_to)} · ${da(q.data.price)}` : `${esc(q.data.company || '')}<br>${esc(String(q.data.products || '').slice(0, 70))}…`}</td><td>${pill(q.status)}</td></tr>`).join('')}
  </tbody></table></div>` : '<div class="card empty">Aucune demande pour le moment.</div>'}`;
  $('#rft').onchange = e => { RF = e.target.value; vReqs(); };
  $$('tr.cl').forEach(tr => tr.onclick = () => showReq(r.requests.find(q => q.id == tr.dataset.id)));
}
function showReq(q) {
  const D = q.data || {}, fd = s => s ? s.split('-').reverse().join('/') : '';
  const L = q.type === 'rent'
    ? [['Matériel', `${esc(q.rental_name || q.rental_id)} — unité ${esc(q.unit)}`], ['Retrait', `${fd(q.d_from)} ${esc(D.h1 || '')}`], ['Retour', `${fd(q.d_to)} ${esc(D.h2 || '')}`], ['Durée', `${D.days} jour(s)`], ['Prix location', da(D.price)], ['Acompte (30 %)', da(D.advance)], ['Caution', da(D.caution)]]
    : [['Société', esc(D.company)], ['Wilaya', esc(D.wilaya || '—')], ['Produits demandés', `<div style="white-space:pre-wrap">${esc(D.products)}</div>`], ['Message', esc(D.msg || '—')], ['Pièce jointe', D.file ? `<button class="btn ghost sm" id="qfile">${ic('dl')}${esc(D.file_name || 'Télécharger')}</button>` : 'Aucune']];
  const d = drawer(`${q.type === 'rent' ? 'Location' : 'Devis'} ${esc(q.ref)}`, `<div class="card"><h2>Client</h2><p><b>${esc(q.name)}</b><br><a href="tel:${esc(q.tel)}">${ic('phone')} ${esc(q.tel)}</a>${q.email ? `<br><a href="mailto:${esc(q.email)}">${esc(q.email)}</a>` : ''}<br><span class="muted small">Reçue le ${dt(q.created)}</span></p></div>
   <div class="card"><h2>Détail</h2><table class="t">${L.map(([k, v]) => `<tr><td class="muted">${k}</td><td>${v}</td></tr>`).join('')}</table></div>
   <div class="card"><h2>Suivi</h2><div class="fg"><label class="f"><span>Statut</span><select id="qst">${Object.entries(RST).filter(([k]) => q.type === 'rent' || k !== 'ongoing').map(([k, l]) => `<option value="${k}" ${q.status === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
   <label class="f full"><span>Note interne</span><textarea id="qnote">${esc(q.admin_note || '')}</textarea></label></div>
   ${q.type === 'rent' ? '<p class="hint">« Confirmée » ou « En cours » bloque cette unité sur ces dates dans le calendrier du site.</p>' : ''}</div>`,
    '<button class="btn red sm" id="qdel">Supprimer</button><button class="btn" id="qsave">Enregistrer</button>');
  $('#qsave', d).onclick = async () => { await run(() => api('request_update', { id: q.id, status: $('#qst', d).value, admin_note: $('#qnote', d).value }), 'Demande mise à jour'); d.close(); vReqs(); };
  $('#qdel', d).onclick = async () => { if (!confirm(`Supprimer la demande ${q.ref} ?`)) return; await run(() => api('request_delete', { id: q.id }), 'Demande supprimée'); d.close(); vReqs(); };
  const fb = $('#qfile', d);
  if (fb) fb.onclick = async () => {
    try { const r = await fetch(`${API}?a=request_file&id=${q.id}`, { headers: { 'X-BP': '1' }, credentials: 'same-origin' }); if (!r.ok) throw new Error('Fichier introuvable'); const b = await r.blob(); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = D.file_name || D.file; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
    catch (e) { toast(e.message, 1); }
  };
}

// ------------------------------------------------------------------ Pages & textes du site
async function vPages() {
  const { pages } = await api('settings');
  $('#main').innerHTML = head('Pages & textes', `<button class="btn" id="pgsave">Enregistrer</button>`) + `
  <p class="hint" style="margin:-6px 0 14px">Ces pages sont accessibles depuis le bas de toutes les pages du site. Laissez une ligne vide entre deux paragraphes. Les autres textes (accueil, à propos, horaires, adresse) se modifient dans <a href="#settings">Paiement & réglages</a>.</p>
  ${Object.entries(pages).map(([k, p]) => `<div class="card pgc" data-k="${k}"><h2>${esc(p.t[0])} <a class="muted small" href="../info.html?p=${k}" target="_blank" style="font-weight:600">voir ↗</a></h2><div class="fg">
   <label class="f"><span>Titre (français)</span><input class="inp" data-x="t0" value="${esc(p.t[0])}"></label>
   <label class="f"><span>Titre (arabe)</span><input class="inp ar" dir="rtl" data-x="t1" value="${esc(p.t[1])}"></label>
   <label class="f"><span>Texte (français)</span><textarea data-x="c0" rows="9">${esc(p.c[0])}</textarea></label>
   <label class="f"><span>Texte (arabe)</span><textarea class="ar" dir="rtl" data-x="c1" rows="9">${esc(p.c[1])}</textarea></label></div></div>`).join('')}`;
  $('#pgsave').onclick = () => {
    const out = {};
    $$('.pgc').forEach(c => { const v = x => $(`[data-x=${x}]`, c).value; out[c.dataset.k] = { t: [v('t0'), v('t1')], c: [v('c0'), v('c1')] }; });
    run(() => api('pages_save', { pages: out }), 'Pages enregistrées');
  };
}

// ------------------------------------------------------------------ Clients (comptes créés sur le site)
async function vClients() {
  const { customers } = await api('customers');
  $('#main').innerHTML = head('Clients') + `<p class="hint" style="margin:-6px 0 14px">Clients qui ont créé un compte sur le site. Leurs commandes sont rattachées à leur compte (et à leur numéro de téléphone).</p>
  ${customers.length ? `<div class="tw"><table class="t"><thead><tr><th>Client</th><th>Contact</th><th class="num">Commandes</th><th class="num">Total acheté</th><th>Inscrit le</th><th></th></tr></thead><tbody>
  ${customers.map(c => `<tr><td><b>${esc(c.name)}</b>${c.addr ? `<div class="muted small">${esc(c.addr)}</div>` : ''}</td><td><a href="tel:${esc(c.tel)}">${esc(c.tel)}</a>${c.email ? `<div class="small"><a href="mailto:${esc(c.email)}">${esc(c.email)}</a></div>` : ''}</td><td class="num">${c.n}</td><td class="num">${da(c.ca)}</td><td class="small">${dt(c.created)}</td><td><button class="btn ghost sm" data-cdel="${c.id}" data-n="${esc(c.name)}">Supprimer</button></td></tr>`).join('')}
  </tbody></table></div>` : '<div class="card empty">Aucun compte client pour le moment.</div>'}`;
  $$('[data-cdel]').forEach(b => b.onclick = async () => { if (!confirm(`Supprimer le compte de ${b.dataset.n} ? Ses commandes sont conservées.`)) return; await run(() => api('customer_delete', { id: +b.dataset.cdel }), 'Compte supprimé'); vClients(); });
}

document.addEventListener('click', e => { if (e.target.closest('#ntest')) run(() => api('notify_test', {}), 'E-mail de test envoyé — vérifiez la boîte (et les spams)'); });
const VIEWS = { dash: vDash, orders: vOrders, products: vProducts, rent: vRent, reqs: vReqs, pages: vPages, clients: vClients, cats: vCats, ship: vShip, settings: vSettings };

// ------------------------------------------------------------------ Démarrage
S.view = location.hash.slice(1) || 'dash';
api('me').then(r => { S.user = r.user; render(); }).catch(() => { S.user = null; render(); });
})();
