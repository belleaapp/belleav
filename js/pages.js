// Panier, commande, suivi, favoris, avis, contact et pages de texte.
// Chargé après le premier affichage : l'accueil, la boutique et les fiches s'ouvrent plus vite.
import { $, $$, esc, productImages, norm, cleanPhone, phoneOk, genOrderCode, promoHash, readLS, writeLS, delLS, fmtDate, thumb } from './utils.js';
import { feesFor, wilayaName, communesOf } from './wilayas.js';
import { lang } from './i18n.js';
import { LEGAL_PAGES } from './legal.js';
import { I } from './icons.js';
import { cat, query } from './catalog.js';
import { reveal, petals } from './motion.js';
import { cart, wishlist, customer, place } from './store.js';
import { fmt, toast, go } from './ui.js';
import { grid, rail, cartLines, totals, freeBar, lineHtml, bindLines, waLink, STATUS, getPromo, promoBlock, shipHtml, wilayaOptions, etaHtml, shoeGuide, hasWa } from './components.js';
import { placeOrder, getOrder, sendMessage, warmUp } from './orders.js';
import { view, shopName, title, nl2p, crumbs, fitsOf, notFound } from './views.js';

/** Formulaire d'avis, ouvert depuis le suivi d'une commande livrée ou le lien envoyé par la boutique. */
export function reviewPage(ctx) {
  title('Donner mon avis');
  const code = decodeURIComponent(ctx.m[1]).toUpperCase();
  const known = customer.orders().find((o) => o.id === code)?.phone || '';
  view().innerHTML = `<div class="container narrow">${crumbs([['Donner mon avis']])}<h1>Votre avis</h1><div id="rvBox"><form class="card-box track-form two" id="rvId"><label class="field"><span>Téléphone de la commande <bdi>${esc(code)}</bdi></span><input name="phone" type="tel" inputmode="tel" autocomplete="tel" value="${esc(known)}" required></label><button class="btn btn-dark">Continuer</button></form><div id="rvMsg"></div></div></div>`;
  const f = $('#rvId'), say = (t) => { $('#rvMsg').innerHTML = `<p class="card-box mt" role="status">${t}</p>`; };
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    say('<span class="spinner"></span> Recherche…');
    const o = await getOrder(code);
    if (o === undefined) return say('Pas de réponse du serveur. Vérifiez votre connexion puis réessayez.');
    if (!o || cleanPhone(o.customer?.phone) !== cleanPhone(f.phone.value)) return say('Commande introuvable. Vérifiez le numéro de téléphone.');
    if (o.status !== 'livree') return say('Vous pourrez donner votre avis une fois la commande livrée.');
    const done = new Set(readLS('bv_reviewed', []));
    const items = o.items.filter((i, k, a) => a.findIndex((x) => x.productId === i.productId) === k);
    $('#rvBox').innerHTML = `<p class="muted">Votre prénom et votre avis apparaîtront sur la fiche du produit, après lecture par la boutique.</p>${items.map((i) => { const p = cat.byId.get(i.productId); return `<form class="card-box rv" data-p="${esc(i.productId)}" data-s="${esc(i.size || '')}" novalidate>${done.has(code + i.productId) ? doneHtml : `<div class="mini">${p ? `<span class="mini-img"><img src="${thumb(productImages(p)[0])}" alt=""></span>` : ''}<span><b>${esc(p?.name || i.name)}</b><small>${[i.color, i.size].filter(Boolean).map((x) => `<span>${esc(x)}</span>`).join(' · ')}</small></span></div>
      <fieldset class="rv-stars"><legend>Votre note</legend>${[5, 4, 3, 2, 1].map((n) => `<input type="radio" name="r" value="${n}" id="r${i.productId}${n}"><label for="r${i.productId}${n}" title="${n} sur 5">${I.star}</label>`).join('')}</fieldset>
      <fieldset class="rv-fit"><legend>${p?._kind === 'shoe' ? 'La pointure' : 'La taille'}</legend>${fitsOf(p).map(([k, l]) => `<label class="chip"><input type="radio" name="f" value="${k}">${l}</label>`).join('')}</fieldset>
      <label class="field"><span>Un mot sur le tissu, la coupe… <em>(facultatif)</em></span><textarea name="t" rows="3" maxlength="600"></textarea></label><button class="btn btn-dark">Envoyer mon avis</button>`}</form>`; }).join('')}`;
    $$('.rv').forEach((r) => r.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const d = Object.fromEntries(new FormData(r));
      if (!d.r) return toast('Choisissez une note', { type: 'err' });
      const b = r.querySelector('button'); b.disabled = true;
      try {
        await sendMessage({ name: o.customer.firstName, phone: o.customer.phone, subject: 'Avis', message: JSON.stringify({ o: code, p: r.dataset.p, s: r.dataset.s, r: Number(d.r), f: d.f || '', t: d.t.trim() }) });
        writeLS('bv_reviewed', [code + r.dataset.p, ...done].slice(0, 100)); done.add(code + r.dataset.p);
        r.innerHTML = doneHtml;
      } catch { b.disabled = false; toast('Envoi impossible. Vérifiez votre connexion puis réessayez.', { type: 'err' }); }
    }));
  });
  if (known) f.requestSubmit();
}
const doneHtml = `<p class="ok" role="status">${I.check} Merci, votre avis est bien envoyé.</p>`;


/* =========================== PANIER =========================== */
export function cartPage() {
  title('Panier');
  const draw = () => {
    const lines = cartLines();
    const t = totals({ lines });
    const ids = new Set(lines.map((l) => l.productId));
    const upsell = query({ sort: 'populaires', stock: 1 }).filter((p) => !ids.has(p.id) && p.price < 3000).slice(0, 4);
    const promo = getPromo();
    view().innerHTML = `<div class="container narrow-top">${crumbs([['Panier']])}<h1>Mon panier</h1>
    ${lines.length ? `<div class="cart-layout"><div><div class="lines big" id="lines">${lines.map((l) => lineHtml(l)).join('')}</div><a href="#/boutique" class="link-more">${I.chevronL} Continuer mes achats</a></div>
      <aside class="summary card-box"><h3>Récapitulatif</h3>${freeBar(t)}
        ${promoBox(promo, t)}
        <div class="row"><span>Sous-total (${t.count})</span><b>${fmt(t.subtotal)}</b></div>
        ${t.discount ? `<div class="row accent"><span>Code ${esc(promo.code)}</span><b>-${fmt(t.discount)}</b></div>` : ''}
        ${t.free ? '<div class="row"><span>Livraison</span><b class="ok">Offerte</b></div>' : shipHtml(t.subtotal - t.discount)}
        <div class="row total"><span>${t.free ? 'Total' : 'Total hors livraison'}</span><b>${fmt(t.subtotal - t.discount)}</b></div>
        <a href="#/commande" class="btn btn-dark btn-block btn-lg">Passer la commande</a>
        <p class="muted small center">${I.shield} Paiement à la livraison · aucune carte requise</p>
      </aside></div>
      ${upsell.length ? `<section class="section"><h3>Complétez votre look</h3>${grid(upsell, 'grid-4')}</section>` : ''}`
      : `<div class="empty big">${I.bag}<h3>Votre panier est vide</h3><p>Il n'attend que vous ! Découvrez nos nouveautés.</p><a href="#/boutique" class="btn btn-dark">Découvrir la boutique</a></div>${rail('Meilleures ventes', query({ sort: 'populaires', stock: 1 }).slice(0, 10))}`}</div>`;
    if (lines.length) { bindLines($('#lines')); bindPromo(view(), draw); }
  };
  draw();
  const off = () => { const sel = document.activeElement?.matches?.('[data-wilaya]'), y = scrollY; draw(); reveal(view(), true); if (sel) view().querySelector('[data-wilaya]')?.focus({ preventScroll: true }); scrollTo({ top: y, behavior: 'instant' }); };
  window.addEventListener('bv-cart', off);
  return { destroy: () => window.removeEventListener('bv-cart', off) };
}

function promoBox(promo, t) {
  return `<div class="promo-box">${promo
    ? `<div class="promo-on ${t.promoOk ? '' : 'invalid'}">${I.tag}<div><b>${esc(promo.code)}</b><small>${t.promoOk ? esc(promo.label || 'Code appliqué') : `Minimum d'achat : ${fmt(promo.minTotal)}`}</small></div><button class="link" data-promo-rm>Retirer</button></div>`
    : `<form class="promo-form" data-promo><input name="code" placeholder="Code promo" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Code promo"><button class="btn btn-ghost btn-sm">Appliquer</button></form>`}</div>`;
}
function bindPromo(root, redraw) {
  root.querySelector('[data-promo]')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const code = e.target.code.value.trim().toUpperCase();
    if (!code) return;
    const h = await promoHash(code);
    const pr = (cat.data.promos || []).find((x) => x.hash === h);
    const no = pr ? promoBlock(pr) : 'Code promo invalide ou expiré';
    if (no) return toast(no, { type: 'err' });
    writeLS('bv_promo', { ...pr, code });
    toast('Code promo appliqué');
    redraw();
  });
  root.querySelector('[data-promo-rm]')?.addEventListener('click', () => { delLS('bv_promo'); redraw(); });
}

/* =========================== COMMANDE =========================== */
export function checkout() {
  title('Commande');
  if (!cartLines().filter((l) => !l.out).length) {
    view().innerHTML = `<div class="container"><div class="empty big">${I.bag}<h3>Votre panier est vide</h3><a href="#/boutique" class="btn btn-dark">Découvrir la boutique</a></div></div>`;
    return;
  }
  document.body.classList.add('focus-mode');
  warmUp();
  let draft = {};
  try { draft = JSON.parse(sessionStorage.getItem('bv_draft')) || {}; } catch {}
  const saved = { type: 'home', wilaya: place.get(), ...customer.get(), ...(place.get() ? { wilaya: place.get() } : {}), ...draft };
  view().innerHTML = `<div class="container narrow-top">${crumbs([['Panier', '#/panier'], ['Commande']])}
  <div class="steps"><span class="done">1. Panier</span><span class="on">2. Livraison</span><span>3. Confirmation</span></div>
  <div class="checkout">
    <form id="coForm" novalidate class="card-box">
      <h2>Vos coordonnées</h2>
      <label class="field"><span>Prénom et nom *</span><input name="fullName" required maxlength="110" autocomplete="name" autocapitalize="words" spellcheck="false" enterkeyhint="next" value="${esc(saved.fullName || [saved.firstName, saved.lastName].filter(Boolean).join(' '))}"></label>
      <label class="field"><span>Téléphone *</span><input name="phone" type="tel" inputmode="tel" required placeholder="05 / 06 / 07 XX XX XX XX" autocomplete="tel" value="${esc(saved.phone || '')}"><small>Nous vous appellerons pour confirmer la commande</small></label>
      <button type="button" class="link add-opt" data-opt="phone2" ${saved.phone2 ? 'hidden' : ''}>+ Ajouter un deuxième numéro</button>
      <label class="field" data-optf="phone2" ${saved.phone2 ? '' : 'hidden'}><span>Deuxième numéro <em>(facultatif)</em></span><input name="phone2" type="tel" inputmode="tel" autocomplete="off" value="${esc(saved.phone2 || '')}"></label>
      <h2>Livraison</h2>
      <div class="frow">
        <label class="field"><span>Wilaya *</span><select name="wilaya" required>${wilayaOptions(saved.wilaya)}</select></label>
        <label class="field"><span>Commune *</span><select name="commune" required disabled><option value="">Choisissez d'abord la wilaya</option></select></label>
      </div>
      <div class="dtypes" id="dtypes"></div>
      ${etaHtml() ? `<p class="eta">${I.truck}<span>${etaHtml()}</span></p>` : ''}
      <label class="field" id="addrField"><span>Adresse <em>(facultatif)</em></span><input name="address" maxlength="300" autocomplete="street-address" placeholder="Quartier, rue, repère…" value="${esc(saved.address || '')}"><small>Vous pouvez aussi nous la donner au téléphone.</small></label>
      <button type="button" class="link add-opt" data-opt="notes" ${saved.notes ? 'hidden' : ''}>+ Ajouter une note pour le livreur</button>
      <label class="field" data-optf="notes" ${saved.notes ? '' : 'hidden'}><span>Note pour le livreur <em>(facultatif)</em></span><textarea name="notes" rows="2" placeholder="Ex : appeler avant de passer, disponible l'après-midi…">${esc(saved.notes || '')}</textarea></label>
      <label class="hp" aria-hidden="true">Ne pas remplir<input name="site_web" tabindex="-1" autocomplete="off"></label>
      <label class="check"><input type="checkbox" name="remember" ${saved.fullName || saved.firstName ? 'checked' : ''}><span>Mémoriser mes informations sur cet appareil</span></label>
      <div class="pay-box">${I.cash}<div><b>Paiement à la livraison</b><small>Vous payez en espèces au livreur à la réception de votre colis.</small>${cat.settings.openParcel ? '<small>Vous pouvez l\'ouvrir et vérifier vos articles avant de payer.</small>' : ''}</div></div>
    </form>
    <aside class="summary card-box" id="coSum"></aside>
  </div></div><div class="pay-bar" id="payBar"></div>`;

  const form = $('#coForm');
  const state = { type: saved.type || 'home' };
  // Communes : un fichier du site, chargé seulement ici. S'il manque, on revient à la saisie libre.
  let communes = null, wantCommune = saved.commune || '', names = null; // names : noms arabes, chargés seulement en arabe
  const drawCommunes = () => {
    const w = form.wilaya.value, old = form.commune, l = communes && w ? communesOf(communes, w) : [];
    if (communes === false) {
      if (old.tagName === 'SELECT') old.outerHTML = `<input name="commune" required maxlength="80" value="${esc(wantCommune)}">`;
      return;
    }
    old.disabled = !l.length;
    old.innerHTML = l.length ? `<option value="">Choisir…</option>${(names ? [...l].sort((a, b) => String(names[a] || a).localeCompare(names[b] || b, 'ar')) : l).map((c) => `<option value="${esc(c)}" ${norm(c) === norm(wantCommune) ? 'selected' : ''}>${esc(names?.[c] || c)}</option>`).join('')}` : `<option value="">${w ? 'Chargement…' : "Choisissez d'abord la wilaya"}</option>`;
  };
  const json = (u) => fetch(u).then((r) => (r.ok ? r.json() : Promise.reject()));
  Promise.all([json('data/communes.json'), lang === 'ar' ? json('data/communes-ar.json').catch(() => null) : null]).then(([d, ar]) => { communes = d; names = ar; }).catch(() => { communes = false; }).finally(() => { if (form.isConnected) drawCommunes(); });
  const drawTypes = () => {
    const w = Number(form.wilaya.value);
    const f = w ? feesFor(cat.settings, w) : null;
    const t = totals({ lines: cartLines(), wilaya: w, type: 'home' });
    if (f && !(f.desk > 0) && state.type === 'desk') state.type = 'home';
    $('#dtypes').innerHTML = [['home', 'À domicile', 'Livré à votre adresse', f?.home], ['desk', 'Au bureau (Stop desk)', "Retrait à l'agence de livraison", f?.desk]]
      .map(([v, l, d, price]) => `<label class="dtype ${state.type === v ? 'on' : ''} ${f && v === 'desk' && !(price > 0) ? 'disabled' : ''}"><input type="radio" name="dtype" value="${v}" ${state.type === v ? 'checked' : ''} ${f && v === 'desk' && !(price > 0) ? 'disabled' : ''}><span class="radio"></span><span><b>${l}</b><small>${d}</small></span><em>${!f ? '—' : v === 'desk' && !(price > 0) ? 'Indisponible' : t.free ? '<s>' + fmt(price) + '</s> Offerte' : fmt(price)}</em></label>`).join('');
    $('#addrField').style.display = state.type === 'home' ? '' : 'none';
  };
  const drawSum = () => {
    const lines = cartLines();
    const promo = getPromo();
    const t = totals({ lines, wilaya: Number(form.wilaya.value), type: state.type });
    $('#coSum').innerHTML = `<h3>Votre commande <small>(${t.count})</small></h3>
      <div class="mini-lines">${lines.map((l) => `<div class="mini ${l.out ? 'is-out' : ''}"><span class="mini-img"><img src="${l.img}" alt=""><b>${l.qty}</b></span><span><b>${esc(l.p.name)}</b><small>${[l.color, l.size].filter(Boolean).map(esc).join(' · ')}${l.out ? ' — épuisé' : ''}</small></span><em>${fmt(l.price * l.qty)}</em></div>`).join('')}</div>
      ${promoBox(promo, t)}
      <div class="row"><span>Sous-total</span><b>${fmt(t.subtotal)}</b></div>
      ${t.discount ? `<div class="row accent"><span>Réduction (${esc(promo.code)})</span><b>-${fmt(t.discount)}</b></div>` : ''}
      <div class="row"><span>Livraison ${state.type === 'desk' ? '(bureau)' : '(domicile)'}</span><b>${t.shipping == null ? '<span class="muted">Choisir la wilaya</span>' : t.shipping === 0 ? 'Offerte' : fmt(t.shipping)}</b></div>
      <div class="row total"><span>Total à payer</span><b>${fmt(t.total)}</b></div>
      <button class="btn btn-dark btn-block btn-lg" id="placeBtn" form="coForm">Confirmer la commande</button>
      <p class="muted small center">${I.shield} En confirmant, vous acceptez nos <a href="#/page/conditions">conditions de vente</a>. Nous vous appelons avant l'envoi.</p>`;
    bindPromo($('#coSum'), drawSum);
    $('#placeBtn').addEventListener('click', (e) => { e.preventDefault(); submit(); });
    $('#payBar').innerHTML = `<div><small>${t.shipping == null ? 'Total hors livraison' : 'Total à payer'}</small><b>${fmt(t.total)}</b></div><button class="btn btn-dark btn-lg" id="payBtn">Confirmer</button>`;
    $('#payBtn').addEventListener('click', submit);
  };
  form.addEventListener('change', (e) => {
    if (e.target.name === 'dtype') state.type = e.target.value;
    if (e.target.name === 'commune') wantCommune = e.target.value;
    if (e.target.name === 'wilaya') { place.set(e.target.value); drawCommunes(); }
    if (e.target.name === 'wilaya' || e.target.name === 'dtype') { drawTypes(); drawSum(); }
  });
  form.addEventListener('input', (e) => {
    clearErr(e.target);
    const { remember, dtype, site_web, ...d } = Object.fromEntries(new FormData(form));
    try { sessionStorage.setItem('bv_draft', JSON.stringify({ ...d, commune: d.commune || wantCommune, type: state.type })); } catch {}
  });
  // L'erreur s'écrit sous le champ concerné, avec ce qu'il faut faire
  const MSG = { fullName: 'Indiquez votre prénom et votre nom', phone: 'Numéro invalide : 10 chiffres, commençant par 05, 06 ou 07', phone2: 'Numéro invalide : 10 chiffres, commençant par 05, 06 ou 07', wilaya: 'Choisissez votre wilaya', commune: 'Choisissez votre commune' };
  const setErr = (k) => {
    const el = form[k], box = el?.closest('.field'); if (!box) return;
    clearErr(el); box.classList.add('err'); el.setAttribute('aria-invalid', 'true'); el.setAttribute('aria-describedby', 'e-' + k);
    box.insertAdjacentHTML('beforeend', `<small class="err-t" id="e-${k}">${MSG[k]}</small>`);
  };
  const clearErr = (el) => { const box = el.closest?.('.field'); if (!box) return; box.classList.remove('err'); box.querySelector('.err-t')?.remove(); el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby'); };
  // Le numéro est vérifié dès qu'on quitte le champ, pas à la fin
  form.addEventListener('focusout', (e) => {
    const t = e.target;
    if (!/^phone/.test(t.name) || !t.value.trim()) return;
    const ok = phoneOk(t.value);
    if (ok) clearErr(t); else setErr(t.name);
    t.closest('.field').classList.toggle('good', ok);
    if (ok) t.value = cleanPhone(t.value).replace(/(\d{4})(\d{2})(\d{2})(\d{2})/, '$1 $2 $3 $4');
  });
  form.addEventListener('click', (e) => {
    const b = e.target.closest('[data-opt]'); if (!b) return;
    b.hidden = true;
    const f = form.querySelector(`[data-optf="${b.dataset.opt}"]`);
    f.hidden = false; f.querySelector('input,textarea').focus();
  });
  form.addEventListener('submit', (e) => { e.preventDefault(); submit(); });
  drawTypes(); drawSum();

  /** L'envoi a échoué : la commande peut partir autrement, déjà rédigée. WhatsApp garde le message même sans réseau. */
  const otherWay = (o) => {
    $('#coFail')?.remove();
    if (!hasWa()) return;
    const da = (n) => `${Math.round(n)} DA`, c = o.customer;
    const text = [`Bonjour ${shopName()}, je souhaite passer cette commande (réf. ${o.id}) :`, ...o.items.map((i) => `- ${i.qty} x ${i.name}${i.color || i.size ? ` (${[i.color, i.size].filter(Boolean).join(', ')})` : ''} : ${da(i.price * i.qty)}`),
      ...(o.discount ? [`Code ${o.promoCode} : -${da(o.discount)}`] : []), `Livraison ${o.delivery.type === 'desk' ? 'au bureau' : 'à domicile'} : ${o.delivery.price ? da(o.delivery.price) : 'offerte'}`, `Total : ${da(o.total)}`, '',
      ...[`${c.firstName} ${c.lastName}`, c.phone + (c.phone2 ? ' / ' + c.phone2 : ''), `${c.wilayaName}, ${c.commune}`, c.address, c.notes].filter(Boolean)].join('\n');
    $('#placeBtn').insertAdjacentHTML('afterend', `<div class="co-fail" id="coFail" role="status"><b>Ça ne passe toujours pas ?</b><p>Envoyez-nous la même commande par WhatsApp, elle est déjà rédigée.</p><a class="btn btn-ghost btn-block" target="_blank" rel="noopener" href="${esc(waLink(text))}">${I.whatsapp} Envoyer par WhatsApp</a></div>`);
  };

  /** Même commande déjà passée, ou trop de commandes d'un coup : on demande avant d'envoyer. Un colis en double se paie, à l'aller comme au retour. */
  let sure = false;
  const already = (key) => {
    $('#coDup')?.remove();
    const mine = customer.orders(), same = mine.find((o) => o.key === key && Date.now() - o.at < 864e5), many = mine.filter((o) => Date.now() - o.at < 36e5).length >= 4;
    if (sure || (!same && !many)) return false;
    $('#placeBtn').insertAdjacentHTML('afterend', `<div class="co-fail" id="coDup" role="alert"><b>${same ? 'Vous avez déjà passé cette commande' : 'Vous avez déjà passé plusieurs commandes'}</b><p>${same ? 'Elle est bien arrivée chez nous, inutile de la renvoyer.' : 'Elles sont bien arrivées chez nous. Nous vous appelons pour les confirmer.'}</p><a class="btn btn-dark btn-block" href="#/suivi${same ? '/' + encodeURIComponent(same.id) : ''}">Voir ma commande</a><button type="button" class="link mt" id="coSure">Commander quand même</button></div>`);
    $('#coSure').onclick = () => { sure = true; $('#coDup').remove(); submit(); };
    $('#coDup').scrollIntoView({ block: 'center' });
    return true;
  };

  let busy = false;
  async function submit() {
    if (busy) return;
    const d = Object.fromEntries(new FormData(form));
    if (d.site_web) { form.site_web.value = ''; return toast("La commande n'est pas partie. Réessayez.", { type: 'err' }); } // champ invisible : seul un robot le remplit
    const errs = [];
    const need = ['fullName', 'phone', 'wilaya', 'commune'];
    $$('.field input,.field select', form).forEach(clearErr);
    for (const k of need) if (!String(d[k] || '').trim()) errs.push(k);
    const [first, ...rest] = String(d.fullName || '').trim().split(/\s+/), last = rest.join(' ');
    if (first && !last) errs.unshift('fullName');
    if (d.phone && !phoneOk(d.phone)) errs.push('phone');
    if (d.phone2 && !phoneOk(d.phone2)) errs.push('phone2');
    if (errs.length) {
      errs.forEach(setErr);
      form[errs[0]]?.focus();
      return toast('Vérifiez les champs signalés en rouge', { type: 'err' });
    }
    const lines = cartLines().filter((l) => !l.out);
    const key = lines.map((l) => `${l.p.id}|${l.size}|${l.color}|${l.qty}`).sort().join(',');
    if (already(key)) return;
    const promo = getPromo();
    const t = totals({ lines, wilaya: Number(d.wilaya), type: state.type, promo });
    const order = {
      id: '',
      status: 'nouvelle',
      source: 'site',
      customer: {
        firstName: first.slice(0, 60), lastName: last.slice(0, 60), phone: cleanPhone(d.phone), phone2: d.phone2 ? cleanPhone(d.phone2) : '',
        wilaya: Number(d.wilaya), wilayaName: wilayaName(d.wilaya), commune: d.commune.trim(), address: state.type === 'home' ? d.address.trim() : '', notes: (d.notes || '').trim().slice(0, 500),
      },
      delivery: { type: state.type, price: t.shipping || 0 },
      items: lines.map((l) => ({ productId: l.p.id, name: l.p._fr, sku: l.p.sku || '', price: l.price, qty: Math.min(l.qty, l.max), size: l.size || '', color: l.color || '', image: l.p.images?.[0] || '' })),
      subtotal: t.subtotal, discount: t.discount, promoCode: t.promoOk ? promo.code : '', total: t.total,
    };
    // Le même envoi garde le même numéro : réessayer ne crée jamais une deuxième commande
    // Même commande réessayée (réseau coupé, onglet fermé) : même numéro, donc jamais deux envois. On ne garde qu'une empreinte.
    let sig = 5381; for (const ch of JSON.stringify([order.customer, order.delivery, order.items, order.total])) sig = (sig * 33 + ch.codePointAt(0)) % 9007199254740;
    const pend = readLS('bv_pending', null);
    const px = cat.site.prefix || 'BV'; // les règles Firestore publiées contrôlent ce préfixe
    order.id = pend?.sig === sig && Date.now() - pend.at < 6 * 36e5 && String(pend.id).startsWith(px + '-') ? pend.id : genOrderCode(px);
    writeLS('bv_pending', { id: order.id, sig, at: Date.now() });
    busy = true;
    const btn = $('#placeBtn');
    const bar = $('#payBtn');
    btn.disabled = bar.disabled = true; btn.innerHTML = '<span class="spinner"></span> Envoi en cours…'; bar.innerHTML = '<span class="spinner"></span>';
    try {
      await placeOrder(order);
    } catch (err) {
      console.error(err);
      toast(navigator.onLine === false ? 'Vous êtes hors ligne. Votre commande est gardée : réessayez dès que la connexion revient.' : "La commande n'est pas partie. Réessayez : rien n'est perdu et elle ne sera pas envoyée deux fois.", { type: 'err', ms: 7000 });
      btn.disabled = bar.disabled = false; btn.textContent = bar.textContent = 'Réessayer';
      busy = false;
      return otherWay(order);
    }
    // La commande est enregistrée : un souci de mémoire du téléphone ne doit plus afficher d'erreur
    try {
      if (d.remember) customer.set({ fullName: d.fullName, phone: d.phone, phone2: d.phone2, wilaya: d.wilaya, commune: d.commune, address: d.address, type: state.type });
      else customer.set({});
      customer.addOrder({ id: order.id, total: order.total, at: Date.now(), phone: order.customer.phone, key });
      if (order.promoCode) writeLS('bv_promos_used', [...new Set([...readLS('bv_promos_used', []), promo.hash])]);
      sessionStorage.setItem('bv_last_order', JSON.stringify(order));
      sessionStorage.removeItem('bv_draft'); delLS('bv_pending');
    } catch (err) { console.warn(err); }
    cart.clear();
    delLS('bv_promo');
    go('/merci/' + order.id);
  }
  return { destroy: () => document.body.classList.remove('focus-mode') };
}

/* =========================== MERCI =========================== */
export function thanks(ctx) {
  title('Merci !');
  const code = decodeURIComponent(ctx.m[1]);
  let o = null;
  try { o = JSON.parse(sessionStorage.getItem('bv_last_order')); } catch {}
  if (o && o.id !== code) o = null;
  const msg = o ? `Bonjour ${shopName()}, je viens de passer la commande ${o.id} (${fmt(o.total)}) au nom de ${o.customer.firstName} ${o.customer.lastName}.` : `Bonjour, ma commande ${code}`;
  view().innerHTML = `<div class="container narrow"><div class="thanks card-box">
    <div class="thanks-ic">${I.check}</div>
    <h1>Merci${o ? ' ' + esc(o.customer.firstName) : ''} !</h1>
    <p>Votre commande <b class="code">${esc(code)}</b> a bien été enregistrée.</p>
    <p class="muted">Notre équipe vous appellera${o ? ` au <b>${esc(o.customer.phone)}</b>` : ''} très prochainement pour la confirmer.</p>
    <ol class="next"><li><b>Nous vous appelons</b><span>Vous confirmez la taille et l'adresse</span></li><li><b>Le colis part</b><span>${etaHtml() || esc(cat.settings.deliveryDelay || '24 à 72 h')}</span></li><li><b>Vous payez à la livraison</b><span>En espèces</span></li></ol>
    ${o ? `<div class="mini-lines">${o.items.map((i) => { const p = cat.byId.get(i.productId); return `<div class="mini"><span class="mini-img"><img src="${p ? productImages(p)[0] : ''}" alt=""><b>${i.qty}</b></span><span><b>${esc(p?.name || i.name)}</b><small>${[i.color, i.size].filter(Boolean).map(esc).join(' · ')}</small></span><em>${fmt(i.price * i.qty)}</em></div>`; }).join('')}</div>
      <div class="row"><span>Livraison (${o.delivery.type === 'desk' ? 'bureau' : 'domicile'} — ${esc(o.customer.wilayaName)})</span><b>${o.delivery.price ? fmt(o.delivery.price) : 'Offerte'}</b></div>
      ${o.discount ? `<div class="row accent"><span>Réduction</span><b>-${fmt(o.discount)}</b></div>` : ''}
      <div class="row total"><span>Total à payer à la livraison</span><b>${fmt(o.total)}</b></div>` : ''}
    <div class="thanks-cta">
      <a href="${waLink(msg)}" target="_blank" rel="noopener" class="btn btn-accent">${I.whatsapp} Confirmer sur WhatsApp</a>
      <a href="#/suivi/${encodeURIComponent(code)}" class="btn btn-ghost">Suivre ma commande</a>
      <a href="#/boutique" class="btn btn-ghost">Continuer mes achats</a>
    </div></div></div>`;
  if (o) petals($('.thanks'), o.items.flatMap((i) => (cat.byId.get(i.productId)?.colors || []).map((c) => c.hex)).concat('#c9a27e', '#e6c1bb'));
}

/* =========================== FAVORIS =========================== */
export function wishlistPage(ctx) {
  // Liste reçue par lien (#/favoris?l=…) : pour demander un avis à une sœur, ou à qui offre le cadeau
  const got = (ctx.params.l || '').split(',').map((id) => cat.byId.get(id)).filter(Boolean);
  title(got.length ? 'Une sélection pour vous' : 'Mes favoris');
  if (got.length) {
    view().innerHTML = `<div class="container narrow-top">${crumbs([['Favoris', '#/favoris'], ['Sélection reçue']])}<h1>Une sélection pour vous</h1>${grid(got)}<div class="center mt"><button class="btn btn-dark" id="keepAll">${I.heart} Garder ces articles dans mes favoris</button></div></div>`;
    $('#keepAll').addEventListener('click', () => { got.forEach((p) => { if (!wishlist.has(p.id)) wishlist.toggle(p.id); }); go('/favoris'); });
    return;
  }
  const draw = () => {
    const list = wishlist.ids.map((id) => cat.byId.get(id)).filter(Boolean);
    view().innerHTML = `<div class="container narrow-top">${crumbs([['Favoris']])}<div class="wish-top"><h1>Mes favoris <small class="muted">(${list.length})</small></h1>${list.length ? `<button class="btn btn-ghost btn-sm" id="shareW">${I.share} Partager ma liste</button>` : ''}</div>
    ${list.length ? grid(list) : `<div class="empty big">${I.heart}<h3>Aucun favori pour l'instant</h3><p>Touchez le cœur sur un article pour le retrouver ici.</p><a href="#/boutique" class="btn btn-dark">Explorer la boutique</a></div>`}</div>`;
    reveal(view(), !!ctx.back);
    $('#shareW')?.addEventListener('click', async () => {
      const url = location.href.split('#')[0] + '#/favoris?l=' + list.slice(0, 30).map((p) => p.id).join(',');
      try { if (navigator.share) await navigator.share({ title: shopName(), url }); else { await navigator.clipboard.writeText(url); toast('Lien copié'); } } catch (e) { if (e.name !== 'AbortError') toast('Copie impossible', { type: 'err' }); }
    });
  };
  draw();
  const h = () => draw();
  window.addEventListener('bv-wish', h);
  return { destroy: () => window.removeEventListener('bv-wish', h) };
}

/* =========================== SUIVI =========================== */
/* Ce que le transporteur vient de dire du colis. « En retour » n'est pas montré : la boutique appelle d'abord. */
const PARCEL = { prep: 'Colis enregistré chez le transporteur', way: 'Colis en route', desk: 'Colis arrivé au bureau, vous pouvez le retirer', try: "Le livreur n'a pas pu vous remettre le colis : gardez votre téléphone près de vous" };
export function track(ctx) {
  title('Suivi de commande');
  const code = ctx.m[1] ? decodeURIComponent(ctx.m[1]) : '';
  const mine = customer.orders();
  view().innerHTML = `<div class="container narrow">${crumbs([['Suivi de commande']])}<h1>Suivre ma commande</h1>
    <form class="card-box track-form" id="trackForm">
      <label class="field"><span>Numéro de commande</span><input name="code" placeholder="${esc(cat.site.prefix || 'BV')}-XXXXXXXX" value="${esc(code)}" required autocapitalize="characters" autocomplete="off" spellcheck="false"></label>
      <label class="field"><span>Téléphone utilisé</span><input name="phone" type="tel" inputmode="tel" placeholder="05XX XX XX XX" value="${esc(mine.find((o) => o.id === code)?.phone || '')}" required></label>
      <button class="btn btn-dark">${I.search} Rechercher</button>
    </form>
    <div id="trackRes"></div>
    ${mine.length ? `<h3 class="mt">Mes commandes sur cet appareil</h3><div class="my-orders">${mine.map((o) => `<a href="#/suivi/${o.id}" class="my-order"><b>${o.id}</b><span>${fmtDate(o.at, false)}</span><em>${fmt(o.total)}</em>${I.chevron}</a>`).join('')}</div>` : ''}
  </div>`;
  const f = $('#trackForm');
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const res = $('#trackRes');
    res.innerHTML = '<div class="loading"><span class="spinner"></span> Recherche…</div>';
    const o = await getOrder(f.code.value);
    if (o === undefined) { res.innerHTML = `<div class="card-box empty">${I.box}<h4>Pas de réponse du serveur</h4><p>Vérifiez votre connexion puis réessayez.</p></div>`; return; }
    if (!o || cleanPhone(o.customer?.phone) !== cleanPhone(f.phone.value)) {
      res.innerHTML = `<div class="card-box empty">${I.box}<h4>Commande introuvable</h4><p>Vérifiez le numéro et le téléphone, ou contactez-nous.</p><a class="btn btn-ghost" target="_blank" rel="noopener" href="${waLink('Bonjour, je souhaite suivre ma commande ' + f.code.value)}">${I.whatsapp} Nous contacter</a></div>`;
      return;
    }
    const flow = ['nouvelle', 'confirmee', 'preparation', 'expediee', 'livree'];
    const idx = flow.indexOf(o.status);
    const bad = ['annulee', 'retournee'].includes(o.status);
    const hist = Object.fromEntries((o.history || []).map((h) => [h.status, h.at]));
    res.innerHTML = `<div class="card-box track-res">
      <div class="track-top"><div><small class="muted">Commande</small><h3>${esc(o.id)}</h3><small class="muted">${fmtDate(o.createdAt)}</small></div><span class="status st-${o.status}">${STATUS[o.status]?.label || o.status}</span></div>
      ${bad ? `<p class="warn">${STATUS[o.status].desc}</p>` : `<ol class="timeline">${flow.map((s, i) => `<li class="${i <= idx ? 'done' : ''} ${i === idx ? 'cur' : ''}"><i>${i <= idx ? I.check : ''}</i><div><b>${STATUS[s].label}</b><small>${i === idx ? STATUS[s].desc : hist[s] ? fmtDate(hist[s]) : ''}</small></div></li>`).join('')}</ol>`}
      ${o.trackingNumber ? `<p>N° de suivi transporteur : <b>${esc(o.trackingNumber)}</b>${o.carrier ? ' (' + esc(o.carrier) + ')' : ''}</p>` : ''}
      ${!bad && PARCEL[o.parcel?.state] ? `<p class="track-now">${I.truck}<span><b>${PARCEL[o.parcel.state]}</b>${o.parcel.at ? `<small>${fmtDate(o.parcel.at)}</small>` : ''}</span></p>` : ''}
      <div class="mini-lines">${o.items.map((i) => `<div class="mini"><span><b>${i.qty} × ${esc(cat.byId.get(i.productId)?.name || i.name)}</b><small>${[i.color, i.size].filter(Boolean).map(esc).join(' · ')}</small></span><em>${fmt(i.price * i.qty)}</em></div>`).join('')}</div>
      <div class="row total"><span>Total</span><b>${fmt(o.total)}</b></div>
      ${o.deposit > 0 ? `<div class="row"><span>Acompte reçu</span><b>-${fmt(o.deposit)}</b></div><div class="row"><span>Reste à payer au livreur</span><b>${fmt(Math.max(0, o.total - o.deposit))}</b></div>` : ''}
      ${o.swap?.state === 'wait' && !bad ? `<p class="track-now">${I.truck}<span><b>Échange : préparez l'article à rendre</b><small>Le livreur le reprend en vous remettant le nouveau.</small></span></p>` : ''}
      ${o.status === 'livree' && !o.swap ? `<a class="btn btn-dark btn-block mt" href="#/avis/${encodeURIComponent(o.id)}">${I.star} Donner mon avis</a>` : ''}</div>`;
  });
  if (code && f.phone.value) f.requestSubmit();
}

/* =========================== CONTACT & PAGES =========================== */
export function contact() {
  title('Contact');
  const s = cat.settings;
  view().innerHTML = `<div class="container narrow-top">${crumbs([['Contact']])}<h1>Contactez-nous</h1>
  <div class="contact">
    <div class="contact-info card-box">
      <p>Une question sur une taille, une commande ou un échange ? Notre équipe vous répond avec plaisir.</p>
      ${s.whatsapp ? `<a class="c-item" target="_blank" rel="noopener" href="${waLink(`Bonjour ${shopName()} !`)}">${I.whatsapp}<span><b>WhatsApp</b>${esc(s.whatsapp)}</span></a>` : ''}
      ${s.phone ? `<a class="c-item" href="tel:${esc(s.phone.replace(/\s/g, ''))}">${I.phone}<span><b>Téléphone</b>${esc(s.phone)}</span></a>` : ''}
      ${s.email ? `<a class="c-item" href="mailto:${esc(s.email)}">${I.mail}<span><b>E-mail</b>${esc(s.email)}</span></a>` : ''}
      ${s.address ? `<div class="c-item">${I.pin}<span><b>Adresse</b>${esc(s.address)}</span></div>` : ''}
      <div class="socials">${s.instagram ? `<a class="icon-btn round" href="${esc(s.instagram)}" target="_blank" rel="noopener" aria-label="Instagram">${I.insta}</a>` : ''}${s.facebook ? `<a class="icon-btn round" href="${esc(s.facebook)}" target="_blank" rel="noopener" aria-label="Facebook">${I.fb}</a>` : ''}${s.tiktok ? `<a class="icon-btn round" href="${esc(s.tiktok)}" target="_blank" rel="noopener" aria-label="TikTok">${I.tiktok}</a>` : ''}</div>
    </div>
    <form class="card-box" id="contactForm" novalidate>
      <div class="frow"><label class="field"><span>Nom *</span><input name="name" autocomplete="name" required></label><label class="field"><span>Téléphone *</span><input name="phone" type="tel" inputmode="tel" autocomplete="tel" required></label></div>
      <label class="field"><span>Sujet</span><select name="subject">${['Question sur un produit', 'Ma commande', 'Échange / retour', 'Autre'].map((x) => `<option value="${x}">${x}</option>`).join('')}</select></label>
      <label class="field"><span>Message *</span><textarea name="message" rows="5" required maxlength="2000"></textarea></label>
      <button class="btn btn-dark">Envoyer le message</button>
    </form>
  </div></div>`;
  const f = $('#contactForm');
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(f));
    if (!d.name.trim() || !phoneOk(d.phone) || d.message.trim().length < 5) return toast('Merci de remplir correctement tous les champs', { type: 'err' });
    const b = f.querySelector('button'); b.disabled = true;
    try {
      await sendMessage({ name: d.name.trim().slice(0, 100), phone: cleanPhone(d.phone), subject: d.subject, message: d.message.trim().slice(0, 2000) });
      f.reset(); toast('Message envoyé, nous vous répondrons rapidement !');
    } catch { toast('Envoi impossible. Vérifiez votre connexion puis réessayez.', { type: 'err' }); }
    b.disabled = false;
  });
}

export const PAGES = { livraison: 'Livraison', retours: 'Retours & échanges', 'guide-tailles': 'Guide des tailles', 'a-propos': 'À propos', faq: 'Questions fréquentes', conditions: 'Conditions de vente', confidentialite: 'Confidentialité', mentions: 'Mentions légales' };
function mentions() {
  const s = cat.settings, l = s.legal || {};
  return [['Vendeur', l.name || shopName()], ['Registre du commerce', l.rc], ['Identifiant fiscal (NIF)', l.nif], ['Adresse', s.address], ['Téléphone', s.phone], ['E-mail', s.email]].filter(([, x]) => x).map(([k, x]) => `<p><b>${k}</b><br>${esc(x)}</p>`).join('');
}
export function page(ctx) {
  const id = ctx.m[1];
  if (!PAGES[id]) return notFound();
  title(PAGES[id]);
  const txt = (lang === 'ar' && cat.settings.ar?.pages?.[id]) || cat.settings.pages?.[id] || LEGAL_PAGES[id] || '';
  const body = id === 'mentions' ? mentions() : id === 'faq'
    ? txt.split(/\n{2,}/).map((b) => { const [q, ...a] = b.split('\n'); return `<details class="faq"><summary>${esc(q)}</summary><p>${esc(a.join(' '))}</p></details>`; }).join('')
    : nl2p(txt) + (id === 'guide-tailles' && cat.products.some((p) => p._kind === 'shoe') && !/pointure|chaussure|حذاء|أحذية/i.test(txt) ? `<h2>Chaussures</h2>${shoeGuide([36, 37, 38, 39, 40, 41])}` : '');
  view().innerHTML = `<div class="container narrow">${crumbs([[PAGES[id]]])}<h1>${PAGES[id]}</h1><div class="prose card-box">${body || '<p class="muted">Contenu bientôt disponible.</p>'}</div>
  <div class="page-links">${Object.entries(PAGES).filter(([k]) => k !== id).map(([k, l]) => `<a href="#/page/${k}" class="chip">${l}</a>`).join('')}<a href="#/contact" class="chip">Contact</a></div></div>`;
}
