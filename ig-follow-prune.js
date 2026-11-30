(() => {
    if (!/(^|\.)instagram\.com$/.test(location.hostname)) {
        alert('Apri prima instagram.com (da loggato) e poi incolla di nuovo lo script.');
        return;
    }
    for (const id of ['igc-root', 'igc-pill']) {
        const o = document.getElementById(id);
        if (o) o.remove();
    }
    let DATA = {
        pending: [],
        nonfollowers: [],
        loaded: false
    };
    try {
        const d = JSON.parse(localStorage.getItem('igc_data_v1') || 'null');
        if (d && Array.isArray(d.pending) && Array.isArray(d.nonfollowers)) DATA = Object.assign(d, {
            loaded: true
        });
    } catch (e) {}
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const rnd = (a, b) => a + Math.random() * (b - a);

    //<parsers>
    const stripJson = t => JSON.parse(String(t).replace(/^for \(;;\);/, ''));

    function parseRoute(j, u) { // risposta di /ajax/bulk-route-definitions/
        const p = j && j.payload && j.payload.payloads && j.payload.payloads['/' + u + '/'];
        const ex = p && !p.error && p.result && p.result.exports;
        const id = ex && ex.rootView && ex.rootView.props && ex.rootView.props.id;
        if (!id) return {
            missing: true
        };
        const title = (ex.meta && ex.meta.title) || '';
        const k = title.indexOf(' (@');
        return {
            id: String(id),
            name: k > 0 ? title.slice(0, k) : ''
        };
    }

    function parseHover(j) { // PolarisUserHoverCardContentV2Query
        const x = j && j.data && j.data.xig_user_by_igid_v2 && j.data.xig_user_by_igid_v2.user_dict;
        if (!x) return null;
        return {
            name: x.full_name || '',
            pic: x.profile_pic_url,
            fs: x.friendship_status || {}
        };
    }

    function parseUnfollow(j) { // usePolarisUnfollowMutation
        const d = j && j.data && j.data.xdt_destroy_friendship;
        return !!(d && d.friendship_status && d.friendship_status.following === false && d.friendship_status.outgoing_request === false);
    }
    //</parsers>


    //<zip>
    async function readSlice(file, a, b) {
        return new DataView(await file.slice(a, b).arrayBuffer());
    }
    async function zipEntries(file) { // legge solo l'indice dello zip, mai tutto il file
        const size = file.size,
            tailLen = Math.min(size, 66000);
        const tail = new Uint8Array(await file.slice(size - tailLen, size).arrayBuffer()),
            tv = new DataView(tail.buffer);
        let e = -1;
        for (let i = tailLen - 22; i >= 0; i--)
            if (tv.getUint32(i, true) === 0x06054b50) {
                e = i;
                break;
            }
        if (e < 0) throw new Error('Non sembra un file .zip valido');
        let total = tv.getUint16(e + 10, true),
            cdSize = tv.getUint32(e + 12, true),
            cdOff = tv.getUint32(e + 16, true);
        if (total === 0xFFFF || cdSize === 0xFFFFFFFF || cdOff === 0xFFFFFFFF) { // zip64
            const l = e - 20;
            if (l < 0 || tv.getUint32(l, true) !== 0x07064b50) throw new Error('zip64 non leggibile');
            const r64 = Number(tv.getBigUint64(l + 8, true)),
                rv = await readSlice(file, r64, r64 + 56);
            if (rv.getUint32(0, true) !== 0x06064b50) throw new Error('zip64 non leggibile');
            total = Number(rv.getBigUint64(32, true));
            cdSize = Number(rv.getBigUint64(40, true));
            cdOff = Number(rv.getBigUint64(48, true));
        }
        const buf = await file.slice(cdOff, cdOff + cdSize).arrayBuffer(),
            cd = new DataView(buf),
            cb = new Uint8Array(buf),
            out = [];
        for (let p = 0; p + 46 <= cdSize && cd.getUint32(p, true) === 0x02014b50;) {
            const method = cd.getUint16(p + 10, true);
            let comp = cd.getUint32(p + 20, true),
                unc = cd.getUint32(p + 24, true);
            const nl = cd.getUint16(p + 28, true),
                el = cd.getUint16(p + 30, true),
                cl = cd.getUint16(p + 32, true);
            let off = cd.getUint32(p + 42, true);
            const name = new TextDecoder().decode(cb.subarray(p + 46, p + 46 + nl));
            for (let q = p + 46 + nl, end = q + el; q + 4 <= end;) {
                const id = cd.getUint16(q, true),
                    sz = cd.getUint16(q + 2, true);
                if (id === 1) {
                    let z = q + 4;
                    if (unc === 0xFFFFFFFF) {
                        unc = Number(cd.getBigUint64(z, true));
                        z += 8;
                    }
                    if (comp === 0xFFFFFFFF) {
                        comp = Number(cd.getBigUint64(z, true));
                        z += 8;
                    }
                    if (off === 0xFFFFFFFF) {
                        off = Number(cd.getBigUint64(z, true));
                    }
                }
                q += 4 + sz;
            }
            out.push({
                name,
                method,
                comp,
                off
            });
            p += 46 + nl + el + cl;
        }
        return out;
    }
    async function zipRead(file, ent) {
        const lh = await readSlice(file, ent.off, ent.off + 30);
        if (lh.getUint32(0, true) !== 0x04034b50) throw new Error('zip corrotto');
        const start = ent.off + 30 + lh.getUint16(26, true) + lh.getUint16(28, true),
            blob = file.slice(start, start + ent.comp);
        if (ent.method === 0) return new TextDecoder().decode(await blob.arrayBuffer());
        if (ent.method !== 8) throw new Error('compressione zip non supportata');
        if (typeof DecompressionStream === 'undefined') throw new Error('Questo browser non sa decomprimere gli zip: usa Chrome, Edge o Firefox aggiornati');
        return new TextDecoder().decode(await new Response(blob.stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    }
    const fixMoji = s => {
        try {
            if (/[^\x00-\xff]/.test(s)) return s;
            return new TextDecoder('utf-8', {
                fatal: true
            }).decode(Uint8Array.from(s, c => c.charCodeAt(0)));
        } catch (e) {
            return s;
        }
    };
    async function readExport(file) {
        const ents = await zipEntries(file),
            inDir = ents.filter(e => /followers_and_following\//.test(e.name)),
            pool = inDir.length ? inDir : ents;
        const pick = re => pool.filter(e => re.test(e.name));
        const fo = pick(/(^|\/)following\.json$/),
            fr = pick(/(^|\/)followers_\d+\.json$/),
            pe = pick(/(^|\/)pending_follow_requests\.json$/),
            cf = pick(/(^|\/)close_friends\.json$/);
        if (!fo.length || !fr.length) throw new Error('Nello zip non trovo following.json / followers_1.json. Richiedi a Instagram l’esportazione di “Follower e seguiti” in formato JSON.');
        const rd = async l => Promise.all(l.map(e => zipRead(file, e)));
        return {
            following: (await rd(fo))[0],
            followers: await rd(fr),
            pending: pe.length ? (await rd(pe))[0] : null,
            close: cf.length ? (await rd(cf))[0] : null
        };
    }

    function buildData(f) {
        const arr = (t, key) => {
            const j = JSON.parse(t);
            return Array.isArray(j) ? j : (j[key] || Object.values(j).find(Array.isArray) || []);
        };
        const sld = x => (x.string_list_data && x.string_list_data[0]) || {};
        const lv = p => {
            const o = {};
            for (const v of (p.label_values || [])) o[v.label] = v.value;
            return o;
        };
        const userOf = o => {
            for (const k in o)
                if (/utente|user/i.test(k) && o[k]) return o[k];
            return '';
        };
        const usersLv = (t, key) => arr(t, key).map(p => {
            if (p.label_values) {
                const o = lv(p);
                return [userOf(o), fixMoji(o.Nome || o.Name || '')];
            }
            return [sld(p).value || p.title || '', fixMoji(p.title || '')];
        }).filter(x => x[0]);
        const followers = new Set();
        f.followers.forEach(t => arr(t, 'relationships_followers').forEach(x => {
            const u = sld(x).value || x.title;
            if (u) followers.add(u);
        }));
        const close = new Set(f.close ? usersLv(f.close, 'relationships_close_friends').map(x => x[0]) : []);
        const seen = new Set(),
            non = [];
        let following = 0;
        for (const x of arr(f.following, 'relationships_following')) {
            const u = x.title || sld(x).value;
            if (!u || seen.has(u)) continue;
            seen.add(u);
            following++;
            if (!followers.has(u)) non.push([u, sld(x).timestamp || 0, close.has(u) ? 1 : 0]);
        }
        const pending = f.pending ? usersLv(f.pending, 'relationships_follow_requests_sent') : [];
        return {
            pending,
            nonfollowers: non,
            stats: {
                following,
                followers: followers.size,
                pending: pending.length,
                non: non.length,
                close: non.filter(x => x[2]).length
            }
        };
    }
    //</zip>

    //<core>
    let lastReq = 0,
        chain = Promise.resolve(),
        reqN = 0,
        coolUntil = 0;
    const FAST = [180, 320]; // SOLO anteprime: pausa minima (ms) tra una richiesta e l’altra
    function gate(kind) { // UNICO punto di uscita: serializza e impone una pausa minima tra QUALSIASI due richieste
        const run = chain.then(async () => {
            const cool = coolUntil - Date.now();
            if (cool > 0) await sleep(cool);
            const gap = kind === 'w' ? rnd(9000, 15000) : kind === 'f' ? rnd(FAST[0], FAST[1]) : rnd(2500, 4000);
            const wait = lastReq + gap - Date.now();
            if (wait > 0) await sleep(wait);
            lastReq = Date.now();
        });
        chain = run.catch(() => {});
        return run;
    }
    //</core>

    // ---------- cattura delle richieste vere fatte dal sito ----------
    const nativeFetch = window.fetch.bind(window);
    const tpl = {
        g: null,
        r: null
    };

    function norm(h) {
        const o = {};
        if (!h) return o;
        if (h instanceof Headers) h.forEach((v, k) => o[k.toLowerCase()] = v);
        else if (Array.isArray(h)) h.forEach(([k, v]) => o[String(k).toLowerCase()] = v);
        else
            for (const k in h) o[k.toLowerCase()] = h[k];
        return o;
    }

    function capture(url, method, headers, body) {
        try {
            if (String(method).toUpperCase() !== 'POST') return;
            if (body instanceof URLSearchParams) body = body.toString();
            if (typeof body !== 'string' || !body.includes('fb_dtsg')) return;
            url = String(url);
            if (url.includes('/api/graphql')) tpl.g = {
                headers: norm(headers),
                body
            };
            else if (url.includes('/ajax/bulk-route-definitions')) tpl.r = {
                headers: norm(headers),
                body
            };
            refreshReady();
        } catch (e) {}
    }
    window.fetch = function(input, init) {
        try {
            capture(typeof input === 'string' || input instanceof URL ? input : input.url, (init && init.method) || (input && input.method) || 'GET', (init && init.headers) || (input && input.headers), init && init.body);
        } catch (e) {}
        return nativeFetch(input, init);
    };
    const xo = XMLHttpRequest.prototype.open,
        xs = XMLHttpRequest.prototype.send,
        xh = XMLHttpRequest.prototype.setRequestHeader;
    XMLHttpRequest.prototype.open = function(m, u) {
        this._igc = {
            m,
            u,
            h: {}
        };
        return xo.apply(this, arguments);
    };
    XMLHttpRequest.prototype.setRequestHeader = function(k, v) {
        if (this._igc) this._igc.h[String(k).toLowerCase()] = v;
        return xh.apply(this, arguments);
    };
    XMLHttpRequest.prototype.send = function(b) {
        if (this._igc) capture(this._igc.u, this._igc.m, this._igc.h, b);
        return xs.apply(this, arguments);
    };
    const isReady = () => !!(tpl.g && tpl.r);

    // ---------- chiamate (usano gli stessi parametri/token del tuo browser) ----------
    let readFails = 0;
    async function post(url, t, over, kind, hdr) {
        await gate(kind);
        const p = new URLSearchParams(t.body);
        if (url.includes('bulk-route'))
            for (const k of [...p.keys()])
                if (k.startsWith('route_urls')) p.delete(k);
        for (const k in over) p.set(k, over[k]);
        p.set('__req', (++reqN + 60).toString(36));
        const headers = Object.assign({}, t.headers, hdr || {});
        delete headers['content-length'];
        const r = await nativeFetch(url, {
            method: 'POST',
            credentials: 'include',
            headers,
            body: p.toString()
        });
        if (r.status === 429) {
            coolUntil = Date.now() + 90000;
            setStatus('Instagram chiede di rallentare: pausa di 90 secondi…');
            throw new Error('HTTP 429');
        }
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const j = stripJson(await r.text());
        if (j && j.errors && j.errors.length) throw new Error('errore API: ' + String(j.errors[0].message || j.errors[0].summary || '').slice(0, 80));
        return j;
    }
    const gql = (name, doc, vars, kind) => post('/api/graphql', tpl.g, {
        fb_api_req_friendly_name: name,
        variables: JSON.stringify(vars),
        doc_id: doc
    }, kind, {
        'x-fb-friendly-name': name
    });
    const info = {}; // username -> {id,name,pic,fs,missing}
    function checkRoute(j) {
        if (!j || !j.payload || !j.payload.payloads || typeof j.payload.payloads !== 'object') throw new Error('risposta inattesa da Instagram');
    }

    function setRoute(u, r) {
        const i = info[u] = info[u] || {};
        if (r.id) {
            delete i.missing;
            Object.assign(i, r);
        } else {
            i.missing = true;
            delete i.id;
        }
    }
    async function resolveIds(users, force) { // una persona alla volta, come quando apri un profilo
        for (const u of users) {
            if (!force && info[u] && (info[u].id || info[u].missing)) continue;
            const over = {
                routing_namespace: new URLSearchParams(tpl.r.body).get('routing_namespace'),
                'route_urls[0]': '/' + u + '/',
                'route_urls[1]': '/stories/' + u + '/'
            };
            const j = await post('/ajax/bulk-route-definitions/', tpl.r, over, 'r');
            checkRoute(j);
            setRoute(u, parseRoute(j, u));
            readFails = 0;
        }
    }
    async function resolveBatch(users) { // SOLO anteprime: fino a 12 profili per chiamata (il sito ne raggruppa 15)
        const todo = users.filter(u => !info[u] || (!info[u].id && !info[u].missing));
        for (let i = 0; i < todo.length; i += 12) {
            const b = todo.slice(i, i + 12),
                over = {
                    routing_namespace: new URLSearchParams(tpl.r.body).get('routing_namespace')
                };
            b.forEach((u, k) => over['route_urls[' + k + ']'] = '/' + u + '/');
            const j = await post('/ajax/bulk-route-definitions/', tpl.r, over, 'f');
            checkRoute(j);
            const res = b.map(u => parseRoute(j, u));
            if (b.length >= 6 && res.every(r => r.missing)) throw new Error('troppi profili non trovati in un colpo: probabile cambio di Instagram, non li sposto');
            b.forEach((u, k) => setRoute(u, res[k]));
            readFails = 0;
        }
    }
    async function loadHover(u, force, kind) {
        const i = info[u];
        if (!i || !i.id || (i.pic !== undefined && !force)) return true;
        const x = parseHover(await gql('PolarisUserHoverCardContentV2Query', '28949219061332276', {
            userID: i.id
        }, kind || 'r'));
        if (x) Object.assign(i, x);
        else i.pic = null;
        readFails = 0;
        return !!x;
    }
    async function unfollow(id) {
        const j = await gql('usePolarisUnfollowMutation', '27789106940691111', {
            target_user_id: id,
            container_module: 'profile',
            nav_chain: 'PolarisProfilePostsTabRoot:profilePage:1:via_cold_start'
        }, 'w');
        return parseUnfollow(j);
    }

    // ---------- stato / UI ----------
    const KEY = 'igc_v2';
    let saved = {};
    try {
        saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    } catch (e) {}
    const S = {
        sel: new Set(saved.sel || []),
        done: new Set(saved.done || []),
        nf: new Map(Array.isArray(saved.nf) ? saved.nf : []),
        page: 0,
        sort: 'old',
        q: '',
        hideClose: false,
        tab: 'pend',
        stop: false,
        busy: false
    };
    const save = () => {
        try {
            localStorage.setItem(KEY, JSON.stringify({
                sel: [...S.sel],
                done: [...S.done],
                nf: [...S.nf]
            }));
        } catch (e) {}
    };

    function h(tag, props, ...kids) {
        const e = document.createElement(tag);
        for (const k in (props || {})) {
            if (k === 'style') Object.assign(e.style, props[k]);
            else if (k.startsWith('on')) e.addEventListener(k.slice(2), props[k]);
            else if (k === 'class') e.className = props[k];
            else e.setAttribute(k, props[k]);
        }
        for (const c of kids.flat())
            if (c != null) e.append(c.nodeType ? c : document.createTextNode(c));
        return e;
    }
    const css = `
#igc-root{position:fixed;inset:0;z-index:999999;background:#111;color:#eee;font:14px system-ui,sans-serif;display:none;flex-direction:column}
#igc-root.open{display:flex}
#igc-root *{box-sizing:border-box}
#igc-pill{position:fixed;right:16px;bottom:16px;z-index:999998;background:#0095f6;color:#fff;border-radius:22px;padding:10px 16px;font:600 13px system-ui,sans-serif;cursor:pointer;box-shadow:0 2px 12px #0006;max-width:340px}
#igc-pill.wait{background:#555;cursor:default}
.igc-top{display:flex;gap:8px;align-items:center;padding:10px 14px;background:#1b1b1b;border-bottom:1px solid #333;flex-wrap:wrap}
.igc-top b{font-size:16px;margin-right:8px}
.igc-btn{background:#333;color:#eee;border:0;border-radius:8px;padding:8px 12px;cursor:pointer;font-size:13px}
.igc-btn:hover{background:#444}.igc-btn.on{background:#0095f6}.igc-btn.red{background:#d62839}.igc-btn.red:hover{background:#b61f2f}
.igc-btn:disabled{opacity:.4;cursor:default}
#igc-status{margin-left:auto;color:#aaa;font-size:12px;max-width:45%;text-align:right}
.igc-body{flex:1;overflow:auto;padding:14px}
.igc-bar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:12px}
.igc-bar input,.igc-bar select{background:#222;color:#eee;border:1px solid #444;border-radius:8px;padding:7px 10px}
.igc-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:10px}
.igc-card{background:#1d1d1d;border:2px solid #2a2a2a;border-radius:12px;padding:10px;text-align:center;cursor:pointer;position:relative;user-select:none}
.igc-card:hover{border-color:#555}
.igc-card.sel{border-color:#d62839;background:#2a1519}
.igc-card.sel:after{content:'DA TOGLIERE';position:absolute;top:6px;right:6px;background:#d62839;font-size:10px;padding:2px 6px;border-radius:6px}
.igc-av{width:84px;height:84px;border-radius:50%;background:#333;margin:4px auto 8px;object-fit:cover;display:flex;align-items:center;justify-content:center;font-size:30px;color:#777}
.igc-nm{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.igc-un{color:#8ab4f8;font-size:12px;text-decoration:none;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.igc-meta{color:#888;font-size:11px;margin-top:4px}
.igc-badge{display:inline-block;background:#2e7d32;color:#fff;border-radius:6px;padding:1px 6px;font-size:10px;margin-left:4px}
.igc-prog{height:10px;background:#333;border-radius:6px;overflow:hidden;margin:12px 0}
.igc-prog>div{height:100%;background:#0095f6;width:0}
.igc-log{font:12px monospace;color:#aaa;max-height:300px;overflow:auto;background:#181818;padding:8px;border-radius:8px;margin-top:10px;white-space:pre-wrap}
.igc-row{display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:8px 10px;border-bottom:1px solid #2a2a2a}
.igc-list{columns:3 220px;font-size:13px;color:#ccc;margin-top:12px}
.igc-drop{border:2px dashed #555;border-radius:12px;padding:48px 20px;text-align:center;cursor:pointer;color:#bbb;margin:12px 0}
.igc-drop:hover{border-color:#0095f6;color:#fff}
`;
    const root = h('div', {
        id: 'igc-root'
    }, h('style', {}, css));
    const pill = h('div', {
        id: 'igc-pill',
        class: 'wait'
    }, 'Pulizia IG: clicca su un profilo qualsiasi per attivare');
    document.body.append(root, pill);
    const status = h('div', {
        id: 'igc-status'
    });
    const setStatus = t => {
        status.textContent = t;
    };
    const tabP = h('button', {
        class: 'igc-btn on',
        onclick: () => setTab('pend')
    });
    const tabN = h('button', {
        class: 'igc-btn',
        onclick: () => setTab('non')
    });
    const tabF = h('button', {
        class: 'igc-btn',
        onclick: () => setTab('nf')
    });
    const body = h('div', {
        class: 'igc-body'
    });
    root.append(h('div', {
            class: 'igc-top'
        }, h('b', {}, 'Pulizia Instagram'), tabP, tabN, tabF,
        h('button', {
            class: 'igc-btn',
            onclick: () => {
                S.stop = true;
                setStatus('Stop richiesto: mi fermo dopo l’azione in corso…');
            }
        }, '⏹ Stop'),
        h('button', {
            class: 'igc-btn',
            onclick: () => {
                if (!S.busy) viewLoad();
            }
        }, '📁 Carica export .zip'),
        h('button', {
            class: 'igc-btn',
            onclick: () => root.classList.remove('open')
        }, '▾ Riduci (per navigare)'),
        status), body);
    pill.addEventListener('click', () => {
        if (isReady()) root.classList.add('open');
    });
    let opened = false;

    function refreshReady() {
        if (!isReady()) return;
        pill.classList.remove('wait');
        pill.textContent = '✓ Pulizia IG pronta: clicca qui per aprire';
        if (!opened) {
            opened = true;
            root.classList.add('open');
            setTab('pend');
        }
    }

    // ---------- rimozione in blocco ----------
    async function napStop(ms) {
        for (let t = 0; t < ms && !S.stop; t += 1000) await sleep(Math.min(1000, ms - t));
    }
    async function runRemove(list, prefix, ui, mustBe) {
        if (S.busy) return;
        S.busy = true;
        S.stop = false;
        const origin = prefix === 'p:' ? 'p' : 'n';
        let ok = 0,
            ko = 0,
            streak = 0,
            nfStreak = 0,
            untilBreak = Math.round(rnd(6, 12));
        try {
            for (let i = 0; i < list.length && !S.stop; i++) {
                const u = list[i];
                ui.bar.style.width = (i / list.length * 100) + '%';
                setStatus(`(${i + 1}/${list.length}) @${u}`);
                let good = false,
                    skip = false,
                    gone = false;
                try {
                    await resolveIds([u], true); // 1) ID di QUESTA persona
                    const inf = info[u];
                    if (!inf || !inf.id || inf.missing) gone = true;
                    else if (!(await loadHover(u, true))) gone = true; // 2) stato attuale, subito prima dell'azione
                    else if (inf.fs && inf.fs[mustBe] === false) {
                        skip = true;
                        S.done.add(prefix + u);
                        S.sel.delete(u);
                        save();
                        ui.log(`• @${u}: già a posto`);
                    } else if (!inf.fs) ui.log(`✗ @${u}: stato non leggibile, non tocco nulla`);
                    else if (await unfollow(inf.id)) {
                        good = true;
                        ok++;
                        S.done.add(prefix + u);
                        S.sel.delete(u);
                        save();
                        ui.log(`✓ @${u}`);
                    } // 3) azione
                    else ui.log(`✗ @${u}: Instagram non ha confermato`);
                } catch (e) {
                    ui.log(`✗ @${u}: ${e.message}`);
                }
                if (gone) {
                    skip = true;
                    markNF(u, origin);
                    ui.log(`⤷ @${u}: non trovato, spostato in “Utenti non trovati”`);
                }
                if (gone) {
                    if (++nfStreak >= 3) {
                        ui.log('⚠ 3 profili non trovati di fila: potrebbe essere un problema di Instagram. Mi fermo. Li trovi in “Utenti non trovati” e da lì puoi ricontrollarli.');
                        break;
                    }
                } else nfStreak = 0;
                if (!good && !skip) {
                    ko++;
                    streak++;
                } else if (good) streak = 0;
                if (streak >= 2) {
                    ui.log('⚠ 2 errori di fila: mi fermo. Non riprovo da solo.');
                    break;
                }
                if (good && --untilBreak <= 0) { // ogni tanto una pausa lunga, come farebbe una persona
                    const s = Math.round(rnd(30, 90));
                    ui.log(`… pausa di ${s} secondi`);
                    setStatus(`Pausa di ${s} secondi…`);
                    await napStop(s * 1000);
                    untilBreak = Math.round(rnd(6, 12));
                }
            }
        } catch (e) {
            ui.log('⚠ ' + e.message + ' — mi fermo.');
        }
        ui.bar.style.width = '100%';
        setStatus(`Finito: ${ok} ok, ${ko} errori.`);
        ui.log(`--- Finito: ${ok} ok, ${ko} errori ---`);
        S.busy = false;
        setTab(S.tab, true);
    }

    // ---------- TAB richieste pendenti ----------
    function viewPend() {
        const todo = DATA.pending.filter(p => !S.done.has('p:' + p[0]) && !S.nf.has(p[0]));
        const bar = h('div'),
            log = h('div', {
                class: 'igc-log'
            });
        const ui = {
            bar,
            log: t => {
                log.append(t + '\n');
                log.scrollTop = 1e9;
            }
        };
        const mins = Math.ceil(todo.length * 20 / 60);
        const btn = h('button', {
            class: 'igc-btn red',
            onclick: async () => {
                if (!confirm(`Annullare ${todo.length} richieste di follow in sospeso?\nUna persona alla volta (ID, controllo, azione), circa ${mins} minuti con qualche pausa lunga. Tieni aperta questa scheda.\nSe le prime azioni falliscono mi fermo da solo.`)) return;
                btn.disabled = true;
                await runRemove(todo.map(p => p[0]), 'p:', ui, 'outgoing_request');
            }
        }, `Annulla tutte le ${todo.length} richieste pendenti`);
        if (!todo.length) btn.disabled = true;
        body.replaceChildren(
            h('p', {}, 'Richieste inviate e non ancora accettate. Un click le annulla una alla volta: per ognuna cerco il profilo, controllo lo stato e poi annullo, con pause casuali (e ogni tanto una più lunga).'),
            btn, h('div', {
                class: 'igc-prog'
            }, bar), log,
            h('div', {
                class: 'igc-list'
            }, todo.map(p => h('div', {}, `${p[1] || ''} (@${p[0]})`))));
    }

    // ---------- TAB non ti seguono ----------
    const PAGE = 40;
    let cards = {},
        loadToken = 0;

    function filtered() {
        let a = DATA.nonfollowers.filter(x => !S.done.has(x[0]) && !S.nf.has(x[0]));
        if (S.q) {
            const q = S.q.toLowerCase();
            a = a.filter(x => x[0].toLowerCase().includes(q) || ((info[x[0]] || {}).name || '').toLowerCase().includes(q));
        }
        if (S.hideClose) a = a.filter(x => !x[2]);
        a = a.slice();
        if (S.sort === 'old') a.sort((x, y) => x[1] - y[1]);
        else if (S.sort === 'new') a.sort((x, y) => y[1] - x[1]);
        else a.sort((x, y) => x[0].localeCompare(y[0]));
        return a;
    }
    const fmt = ts => ts ? new Date(ts * 1000).toLocaleDateString('it-IT', {
        month: 'short',
        year: 'numeric'
    }) : '';

    function paintCard(u) {
        const c = cards[u],
            i = info[u];
        if (!c || !i) return;
        c.nm.textContent = i.missing ? '(profilo non trovato)' : (i.name || u);
        if (i.pic) {
            const im = h('img', {
                class: 'igc-av',
                src: i.pic,
                referrerpolicy: 'no-referrer'
            });
            c.av.replaceWith(im);
            c.av = im;
        }
    }
    async function loadPage(list, token) {
        const users = list.map(x => x[0]);
        try {
            setStatus('Carico nomi e foto…');
            await resolveBatch(users);
            if (token !== loadToken || S.busy) return;
            users.forEach(u => {
                if (info[u] && info[u].missing) {
                    markNF(u, 'n');
                    dropCard(u);
                } else paintCard(u);
            });
            const q = users.filter(u => info[u] && info[u].id && info[u].pic === undefined);
            let idx = 0,
                fails = 0,
                done = 0,
                stopped = false;
            const worker = async () => {
                while (!stopped) {
                    if (token !== loadToken || S.busy) {
                        stopped = true;
                        return;
                    }
                    const u = q[idx++];
                    if (!u) return;
                    try {
                        if (await loadHover(u, false, 'f')) paintCard(u);
                        else {
                            markNF(u, 'n');
                            dropCard(u);
                        }
                        done++;
                        setStatus(`Anteprime: ${done}/${q.length}`);
                    } catch (e) {
                        if (++fails >= 3) {
                            stopped = true;
                            setStatus('Caricamento foto sospeso: ' + e.message);
                        }
                    }
                }
            };
            await Promise.all([worker(), worker(), worker(), worker()]);
            if (!stopped && token === loadToken) setStatus('Anteprime caricate.');
        } catch (e) {
            setStatus('Caricamento sospeso: ' + e.message);
        }
    }

    function viewNon() {
        const all = filtered(),
            pages = Math.max(1, Math.ceil(all.length / PAGE));
        S.page = Math.min(S.page, pages - 1);
        const list = all.slice(S.page * PAGE, S.page * PAGE + PAGE);
        cards = {};
        const token = ++loadToken;
        const counter = h('span');
        const upd = () => {
            counter.textContent = `Selezionati: ${S.sel.size}`;
            rm.textContent = `Smetti di seguire i ${S.sel.size} selezionati`;
            rm.disabled = !S.sel.size;
        };
        const rm = h('button', {
            class: 'igc-btn red',
            onclick: async () => {
                const ids = [...S.sel].filter(u => !S.done.has(u));
                if (!confirm(`Smettere di seguire ${ids.length} account?\nUna persona alla volta (ID, controllo, azione), circa ${Math.ceil(ids.length * 20 / 60)} minuti con qualche pausa lunga. Tieni aperta questa scheda.\nSe le prime azioni falliscono mi fermo da solo.`)) return;
                loadToken++;
                const bar = h('div'),
                    log = h('div', {
                        class: 'igc-log'
                    });
                const ui = {
                    bar,
                    log: t => {
                        log.append(t + '\n');
                        log.scrollTop = 1e9;
                    }
                };
                body.replaceChildren(h('p', {}, 'Rimozione in corso… non chiudere la scheda.'), h('div', {
                    class: 'igc-prog'
                }, bar), log);
                await runRemove(ids, '', ui, 'following');
            }
        });
        const go = d => () => {
            S.page = Math.max(0, Math.min(pages - 1, S.page + d));
            body.scrollTop = 0;
            viewNon();
        };
        const bar = h('div', {
                class: 'igc-bar'
            },
            h('input', {
                placeholder: 'Cerca…',
                value: S.q,
                oninput: e => {
                    S.q = e.target.value;
                    S.page = 0;
                    clearTimeout(viewNon.t);
                    viewNon.t = setTimeout(viewNon, 400);
                }
            }),
            h('select', {
                    onchange: e => {
                        S.sort = e.target.value;
                        S.page = 0;
                        viewNon();
                    }
                },
                ...[
                    ['old', 'Seguiti da più tempo'],
                    ['new', 'Seguiti più di recente'],
                    ['az', 'A → Z']
                ].map(o => h('option', Object.assign({
                    value: o[0]
                }, S.sort === o[0] ? {
                    selected: ''
                } : {}), o[1]))),
            h('button', {
                class: 'igc-btn' + (S.hideClose ? ' on' : ''),
                onclick: () => {
                    S.hideClose = !S.hideClose;
                    S.page = 0;
                    viewNon();
                }
            }, 'Nascondi amici stretti'),
            h('button', {
                class: 'igc-btn',
                onclick: () => {
                    list.forEach(x => S.sel.add(x[0]));
                    save();
                    viewNon();
                }
            }, 'Seleziona tutta la pagina'),
            h('button', {
                class: 'igc-btn',
                onclick: () => {
                    list.forEach(x => S.sel.delete(x[0]));
                    save();
                    viewNon();
                }
            }, 'Deseleziona pagina'),
            h('button', {
                class: 'igc-btn',
                onclick: () => {
                    S.sel.clear();
                    save();
                    viewNon();
                }
            }, 'Azzera selezione'),
            counter, rm);
        const nav = () => h('div', {
                class: 'igc-bar'
            }, h('button', {
                class: 'igc-btn',
                onclick: go(-1)
            }, '← Prec.'),
            `Pagina ${S.page + 1} / ${pages} (${all.length} account)`, h('button', {
                class: 'igc-btn',
                onclick: go(1)
            }, 'Succ. →'));
        const grid = h('div', {
            class: 'igc-grid'
        });
        for (const [u, ts, cl] of list) {
            const av = h('div', {
                    class: 'igc-av'
                }, u[0].toUpperCase()),
                nm = h('div', {
                    class: 'igc-nm'
                }, '…');
            const card = h('div', {
                    class: 'igc-card' + (S.sel.has(u) ? ' sel' : ''),
                    onclick: e => {
                        if (e.target.tagName === 'A') return;
                        if (S.sel.has(u)) S.sel.delete(u);
                        else S.sel.add(u);
                        card.classList.toggle('sel');
                        save();
                        upd();
                    }
                }, av, nm, h('a', {
                    class: 'igc-un',
                    href: 'https://www.instagram.com/' + u + '/',
                    target: '_blank'
                }, '@' + u),
                h('div', {
                    class: 'igc-meta'
                }, 'seguito da ' + fmt(ts), cl ? h('span', {
                    class: 'igc-badge'
                }, 'amico stretto') : null));
            cards[u] = {
                av,
                nm,
                el: card
            };
            grid.append(card);
            if (info[u]) paintCard(u);
        }
        body.replaceChildren(bar, nav(), grid, nav());
        upd();
        loadPage(list, token);
    }

    function refreshTabs() {
        tabP.textContent = `1 · Richieste pendenti (${DATA.pending.filter(p => !S.done.has('p:' + p[0]) && !S.nf.has(p[0])).length})`;
        tabN.textContent = `2 · Non ti seguono (${DATA.nonfollowers.filter(x => !S.done.has(x[0]) && !S.nf.has(x[0])).length})`;
        tabF.textContent = `3 · Utenti non trovati (${S.nf.size})`;
    }

    function markNF(u, origin) {
        S.nf.set(u, origin);
        S.sel.delete(u);
        save();
        refreshTabs();
    }

    function dropCard(u) {
        const c = cards[u];
        if (c && c.el) c.el.remove();
    }

    function setTab(t, keep) {
        S.tab = t;
        if (!keep) loadToken++;
        tabP.className = 'igc-btn' + (t === 'pend' ? ' on' : '');
        tabN.className = 'igc-btn' + (t === 'non' ? ' on' : '');
        tabF.className = 'igc-btn' + (t === 'nf' ? ' on' : '');
        refreshTabs();
        if (!DATA.loaded) viewLoad();
        else if (t === 'pend') viewPend();
        else if (t === 'non') viewNon();
        else viewNF();
    }
    async function runRecheck(ui) {
        if (S.busy) return;
        S.busy = true;
        S.stop = false;
        const list = [...S.nf.keys()];
        let back = 0,
            still = 0,
            streak = 0;
        try {
            for (let i = 0; i < list.length && !S.stop; i++) {
                const u = list[i];
                ui.bar.style.width = (i / list.length * 100) + '%';
                setStatus(`(${i + 1}/${list.length}) @${u}`);
                try {
                    delete info[u]; // ripartiamo da zero per questo utente
                    await resolveIds([u], true);
                    let found = !!(info[u] && info[u].id);
                    if (found) found = await loadHover(u, true);
                    if (found) {
                        S.nf.delete(u);
                        save();
                        refreshTabs();
                        back++;
                        ui.log(`✓ @${u}: ritrovato, torna nella sezione d’origine`);
                        ui.restored(u);
                    } else {
                        still++;
                        ui.log(`• @${u}: ancora non trovato`);
                    }
                    streak = 0;
                } catch (e) {
                    ui.log(`✗ @${u}: ${e.message}`);
                    if (++streak >= 3) {
                        ui.log('⚠ 3 errori di fila: mi fermo.');
                        break;
                    }
                }
            }
        } catch (e) {
            ui.log('⚠ ' + e.message + ' — mi fermo.');
        }
        ui.bar.style.width = '100%';
        setStatus(`Finito: ${back} ritrovati, ${still} ancora non trovati.`);
        ui.log(`--- Finito: ${back} ritrovati, ${still} ancora non trovati ---`);
        S.busy = false;
    }

    function viewNF() {
        const rows = new Map(),
            log = h('div', {
                class: 'igc-log'
            }),
            bar = h('div'),
            count = h('b'),
            list = h('div');
        const pendName = new Map(DATA.pending.map(p => [p[0], p[1]])),
            non = new Map(DATA.nonfollowers.map(x => [x[0], x]));
        const upd = () => {
            count.textContent = `${S.nf.size} profili`;
            btn.disabled = !S.nf.size;
        };
        const ui = {
            bar,
            log: t => {
                log.append(t + '\n');
                log.scrollTop = 1e9;
            },
            restored: u => {
                const r = rows.get(u);
                if (r) r.remove();
                rows.delete(u);
                upd();
            }
        };
        const btn = h('button', {
            class: 'igc-btn on',
            onclick: async () => {
                btn.disabled = true;
                await runRecheck(ui);
                upd();
            }
        }, '🔄 Cerca di nuovo tutti');
        for (const [u, o] of S.nf) {
            const x = non.get(u);
            const row = h('div', {
                    class: 'igc-row'
                }, h('a', {
                    class: 'igc-un',
                    style: {
                        display: 'inline'
                    },
                    href: 'https://www.instagram.com/' + u + '/',
                    target: '_blank'
                }, '@' + u),
                pendName.get(u) || '', h('span', {
                    class: 'igc-badge',
                    style: {
                        background: '#555'
                    }
                }, o === 'p' ? 'richiesta pendente' : 'non ti segue'), x && x[1] ? 'seguito da ' + fmt(x[1]) : '');
            rows.set(u, row);
            list.append(row);
        }
        body.replaceChildren(h('p', {}, 'Profili che Instagram non ha trovato (cancellati, rinominati o che ti hanno bloccato). Restano qui, fuori dalle altre liste. Se tornano disponibili, “Cerca di nuovo” li rimette nella sezione d’origine.'),
            h('div', {
                class: 'igc-bar'
            }, btn, count), h('div', {
                class: 'igc-prog'
            }, bar), log, list);
        upd();
    }

    function viewLoad() {
        loadToken++;
        const out = h('div', {
            class: 'igc-log'
        }, 'Nessun export caricato.');
        const next = h('button', {
            class: 'igc-btn on',
            style: {
                display: 'none',
                marginTop: '12px'
            },
            onclick: () => setTab('pend')
        }, 'Continua →');
        const handle = async f => {
            if (!f) return;
            out.textContent = 'Leggo ' + f.name + '…';
            next.style.display = 'none';
            try {
                const d = buildData(await readExport(f));
                DATA = Object.assign(d, {
                    loaded: true
                });
                {
                    const pp = new Set(d.pending.map(p => p[0])),
                        nn = new Set(d.nonfollowers.map(x => x[0]));
                    for (const [u, o] of [...S.nf])
                        if (!(o === 'p' ? pp : nn).has(u)) S.nf.delete(u);
                    save();
                }
                try {
                    localStorage.setItem('igc_data_v1', JSON.stringify({
                        pending: d.pending,
                        nonfollowers: d.nonfollowers,
                        stats: d.stats
                    }));
                } catch (e) {}
                const st = d.stats;
                out.textContent = `Export letto ✓\nSeguiti: ${st.following}\nFollower: ${st.followers}\nRichieste pendenti: ${st.pending}\nNon ti seguono: ${st.non} (di cui ${st.close} amici stretti)`;
                next.style.display = '';
            } catch (e) {
                out.textContent = 'Errore: ' + e.message;
            }
        };
        const input = h('input', {
            type: 'file',
            accept: '.zip,application/zip',
            style: {
                display: 'none'
            },
            onchange: e => handle(e.target.files[0])
        });
        const box = h('div', {
                class: 'igc-drop',
                onclick: () => input.click(),
                ondragover: e => e.preventDefault(),
                ondrop: e => {
                    e.preventDefault();
                    handle(e.dataTransfer.files[0]);
                }
            },
            '📁 Trascina qui lo .zip dell’esportazione Instagram (JSON), oppure clicca per sceglierlo');
        body.replaceChildren(h('p', {}, 'Il file viene letto solo nel tuo browser: non viene inviato da nessuna parte. Serve l’esportazione “Follower e seguiti” in formato JSON.'), box, input, out, next);
    }
    refreshReady();
})();
