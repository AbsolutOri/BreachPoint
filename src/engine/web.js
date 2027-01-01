import { esc, md5, rand } from './util.js';

let SQL = null;
export const setSQL = (s) => {
  SQL = s;
};
export const newDb = () => new SQL.Database();
const rows = (db, sql, p) => {
  const r = db.exec(sql, p);
  return r.length ? { cols: r[0].columns, rows: r[0].values } : { cols: [], rows: [] };
};

const CSS = `body{font:15px/1.5 system-ui,sans-serif;margin:0;background:#f6f4ef;color:#23211d}header{background:#234236;color:#fff;padding:14px 26px;display:flex;gap:20px;align-items:center}header b{font-size:18px;margin-right:auto}header a{color:#cfe3d6;text-decoration:none}main{max-width:760px;margin:26px auto;padding:0 22px}h1{font-size:24px;margin:0 0 14px}table{border-collapse:collapse;width:100%;background:#fff}td,th{border:1px solid #ddd8cc;padding:8px 10px;text-align:left}input,textarea,select{font:inherit;padding:8px 10px;border:1px solid #b9b3a4;border-radius:4px;width:280px;max-width:100%}button{font:inherit;padding:8px 16px;background:#234236;color:#fff;border:0;border-radius:4px;cursor:pointer}label{display:block;margin:12px 0 4px;font-weight:600}.err{background:#fbe6e2;border-left:4px solid #b3412c;padding:10px 14px;margin:12px 0;white-space:pre-wrap;font-family:monospace}.ok{background:#e2f1e5;border-left:4px solid #2f7a45;padding:10px 14px;margin:12px 0}pre{background:#23211d;color:#e8e4d9;padding:12px;overflow:auto}.rev{background:#fff;border:1px solid #ddd8cc;padding:10px 14px;margin:10px 0}`;

/* Tayri Gear: a small shop with real SQL behind it and switchable weaknesses.
   The switches live in /etc/shop/shop.conf and take effect when nginx restarts. */
export class ShopSite {
  constructor(o = {}) {
    this.o = { users: [], secret: 'FLAG{none}', ...o };
    this.sess = {};
    this.n = 1;
    this.vuln = {};
    const db = (this.db = newDb());
    db.run(`CREATE TABLE products(id INTEGER, name TEXT, category TEXT, price TEXT);
      INSERT INTO products VALUES(1,'Trail pack 35L','bags','89.00'),(2,'Day sling','bags','34.00'),(3,'Steel bottle','camp','21.00'),(4,'Gas stove','camp','47.50'),(5,'Rope 40m','climb','112.00'),(6,'Chalk bag','climb','18.00');
      CREATE TABLE users(id INTEGER, name TEXT, password TEXT, role TEXT);
      CREATE TABLE invoices(id INTEGER, owner TEXT, total TEXT, card TEXT, note TEXT);
      CREATE TABLE reviews(id INTEGER, author TEXT, body TEXT);
      INSERT INTO reviews VALUES(1,'nora','Strap is comfy, zip feels solid.');`);
    this.o.users.forEach((u, i) =>
      db.run('INSERT INTO users VALUES(?,?,?,?)', [i + 1, u.name, md5(u.pass), u.role || 'customer']),
    );
    (
      this.o.invoices || [
        [1041, 'nora', '89.00', '**** 4410', ''],
        [1042, 'sam', '159.50', '**** 9034', ''],
        [1043, 'admin', '0.00', '-', this.o.invoiceFlag || 'internal test order'],
      ]
    ).forEach((r) => db.run('INSERT INTO invoices VALUES(?,?,?,?,?)', r));
  }
  static files(o = {}) {
    const v = {
      unsafe_sql: 'yes',
      escape_html: 'no',
      ping_tool: 'on',
      check_invoice_owner: 'no',
      safe_downloads: 'no',
      ...o,
    };
    return {
      '/etc/shop/shop.conf': {
        c: `# Tayri Gear shop settings. Restart nginx after a change.\n# unsafe_sql: yes builds queries by gluing text together, no uses parameters\n${Object.entries(
          v,
        )
          .map(([k, x]) => `${k} = ${x}`)
          .join('\n')}\n`,
        owner: 'root',
      },
      '/var/www/shop/manuals/stove.txt':
        'Gas stove manual\n1. Attach the canister outdoors.\n2. Open the valve a quarter turn.\n3. Light it from the side.\n',
      '/var/www/shop/config.php': {
        c: `<?php\n$db_host = "10.10.20.30";\n$db_user = "shop";\n$db_pass = "${o.dbPass || 'Gravel-Otter-19'}";\n`,
        owner: 'www-data',
        mode: 0o640,
      },
    };
  }
  reload(h) {
    const c = h.parseConf('/etc/shop/shop.conf');
    this.vuln = {
      sqli: c.unsafe_sql === 'yes',
      xss: c.escape_html === 'no',
      cmdi: c.ping_tool === 'on',
      idor: c.check_invoice_owner === 'no',
      lfi: c.safe_downloads === 'no',
    };
  }
  page(title, body, s) {
    return `<!doctype html><title>${esc(title)}</title><style>${CSS}</style><header><b>Tayri Gear</b><a href="/">Shop</a><a href="/reviews">Reviews</a><a href="/search">Search</a>${s ? `<a href="/invoice?id=${this.db.exec('SELECT id FROM invoices WHERE owner=?', [s.name])[0]?.values[0][0] ?? 1041}">My invoice</a>${s.role === 'admin' ? '<a href="/admin">Admin</a>' : ''}<a href="/logout">Log out ${esc(s.name)}</a>` : '<a href="/login">Log in</a>'}</header><main>${body}</main>`;
  }
  async handle(q, h) {
    /* with sessDir, sessions are files on the server, as PHP keeps them: without its file a session is over */
    const sid = q.cookies.session,
      s = !this.o.sessDir || h.fs.get(`${this.o.sessDir}/sess_${sid}`) ? this.sess[sid] : undefined,
      P = (t, b, x = {}) => ({ body: this.page(t, b, s), ...x }),
      go = (to, hd = {}) => ({ status: 302, headers: { Location: to, ...hd }, body: '' });
    const tidy = (x) => esc(x);
    switch (q.path.replace(/(.)\/$/, '$1')) {
      case '/':
        return P(
          'Tayri Gear',
          `<h1>Outdoor gear, small batches</h1><p>Browse by <a href="/products?category=bags">bags</a>, <a href="/products?category=camp">camp</a> or <a href="/products?category=climb">climb</a>. Need a manual? <a href="/download?file=stove.txt">Stove manual</a>.</p>${this.o.comment ? `<!-- ${this.o.comment} -->` : ''}`,
        );
      case '/robots.txt':
        return {
          body: `User-agent: *\nDisallow: /admin\nDisallow: /backup\n`,
          headers: { 'Content-Type': 'text/plain' },
        };
      case '/backup':
        return this.o.backup
          ? { body: `<h1>Index of /backup</h1><a href="/backup/notes.txt">notes.txt</a>` }
          : { status: 403, body: '<h1>403 Forbidden</h1>' };
      case '/backup/notes.txt':
        return this.o.backup
          ? { body: this.o.backup, headers: { 'Content-Type': 'text/plain' } }
          : { status: 404, body: '<h1>404 Not Found</h1>' };
      case '/products': {
        const cat = q.q.category || 'bags';
        let r;
        try {
          r = this.vuln.sqli
            ? rows(this.db, `SELECT id, name, price FROM products WHERE category = '${cat}'`)
            : rows(this.db, 'SELECT id, name, price FROM products WHERE category = ?', [cat]);
        } catch (e) {
          return P(
            'Error',
            `<h1>Something broke</h1><div class="err">SQL error: ${tidy(e.message)}\nQuery: SELECT id, name, price FROM products WHERE category = '${tidy(cat)}'</div>`,
            { status: 500 },
          );
        }
        return P(
          'Products',
          `<h1>Category: ${tidy(cat.slice(0, 40))}</h1><table><tr><th>No.</th><th>Item</th><th>Price</th></tr>${r.rows.map((x) => `<tr>${x.map((y) => `<td>${tidy(y)}</td>`).join('')}</tr>`).join('')}</table>${r.rows.length ? '' : '<p>Nothing in this category.</p>'}`,
        );
      }
      case '/login': {
        const form = (m = '') =>
          `<h1>Log in</h1>${m}<form method="post" action="/login"><label for="u">User name</label><input id="u" name="user" autocomplete="off"><label for="p">Password</label><input id="p" name="pass" type="password"><p><button>Log in</button></p></form>`;
        if (q.method !== 'POST') return P('Log in', form());
        const { user = '', pass = '' } = q.form;
        let r;
        const glued = `SELECT id, name, role FROM users WHERE name = '${user}' AND password = '${md5(pass)}'`;
        try {
          r = this.vuln.sqli
            ? rows(this.db, glued)
            : rows(this.db, 'SELECT id, name, role FROM users WHERE name = ? AND password = ?', [user, md5(pass)]);
        } catch (e) {
          return P('Log in', form(`<div class="err">SQL error: ${tidy(e.message)}\nQuery: ${tidy(glued)}</div>`), {
            status: 500,
          });
        }
        if (!r.rows.length)
          return P('Log in', form('<div class="err">Wrong user name or password.</div>'), { status: 401 });
        const [, name, role] = r.rows[0],
          sid = md5(String(Math.random()));
        this.sess[sid] = { name, role };
        if (this.o.sessDir)
          h.fs.put(`${this.o.sessDir}/sess_${sid}`, `user|${name};role|${role};\n`, { owner: 'www-data', mode: 0o600 });
        h.w.emit('weblogin', { user: name, role, sqli: /['"]/.test(user), ip: q.ip });
        return go(role === 'admin' ? '/admin' : '/', { 'Set-Cookie': `session=${sid}` });
      }
      case '/logout':
        delete this.sess[q.cookies.session];
        return go('/', { 'Set-Cookie': 'session=' });
      case '/search': {
        const t = q.q.q || '';
        const r = rows(this.db, 'SELECT id,name,price FROM products WHERE name LIKE ?', ['%' + t + '%']);
        return P(
          'Search',
          `<h1>Search</h1><form action="/search"><input name="q" value="${tidy(t)}" aria-label="Search"> <button>Search</button></form>${t ? `<p>Results for: ${this.vuln.xss ? t : tidy(t)}</p><ul>${r.rows.map((x) => `<li>${tidy(x[1])}, ${tidy(x[2])}</li>`).join('') || '<li>No matches</li>'}</ul>` : ''}`,
        );
      }
      case '/reviews': {
        if (q.method === 'POST') {
          this.db.run('INSERT INTO reviews VALUES(?,?,?)', [
            ++this.n,
            (q.form.author || 'guest').slice(0, 30),
            q.form.body || '',
          ]);
          h.w.emit('review', { body: q.form.body, host: h.name });
          return go('/reviews');
        }
        const r = rows(this.db, 'SELECT author, body FROM reviews ORDER BY id');
        return P(
          'Reviews',
          `<h1>Reviews</h1>${r.rows.map(([a, b]) => `<div class="rev"><b>${tidy(a)}</b><br>${this.vuln.xss ? b : tidy(b)}</div>`).join('')}<form method="post" action="/reviews"><label for="a">Name</label><input id="a" name="author"><label for="b">Review</label><textarea id="b" name="body" rows="4"></textarea><p><button>Post review</button></p></form>`,
        );
      }
      case '/invoice': {
        if (!s) return go('/login');
        const r = rows(this.db, 'SELECT * FROM invoices WHERE id = ?', [q.q.id || '']).rows[0];
        if (!r) return P('Invoice', '<h1>No such invoice</h1>', { status: 404 });
        if (!this.vuln.idor && r[1] !== s.name)
          return P('Invoice', '<h1>403</h1><p>This invoice belongs to someone else.</p>', { status: 403 });
        if (r[1] !== s.name) h.w.emit('idor', { owner: r[1], by: s.name });
        return P(
          'Invoice',
          `<h1>Invoice ${tidy(r[0])}</h1><table><tr><th>Customer</th><td>${tidy(r[1])}</td></tr><tr><th>Total</th><td>${tidy(r[2])}</td></tr><tr><th>Card</th><td>${tidy(r[3])}</td></tr><tr><th>Note</th><td>${tidy(r[4])}</td></tr></table>`,
        );
      }
      case '/download': {
        const f = q.q.file || '';
        const p = ('/var/www/shop/manuals/' + f)
            .split('/')
            .reduce((a, x) => (x === '..' ? a.slice(0, -1) : x && x !== '.' ? [...a, x] : a), []),
          full = '/' + p.join('/');
        if (!this.vuln.lfi && !full.startsWith('/var/www/shop/manuals/'))
          return { status: 400, body: '<h1>400</h1><p>Bad file name.</p>' };
        const n = h.fs.get(full);
        if (!n || n.type === 'd') return { status: 404, body: `<h1>404</h1><p>No file at ${tidy(full)}</p>` };
        if (!h.fs.can(h.users['www-data'], full, 'r'))
          return { status: 403, body: `<h1>403</h1><p>Permission denied: ${tidy(full)}</p>` };
        if (!full.startsWith('/var/www/shop/manuals/')) h.w.emit('lfi', { path: full });
        return { body: n.content, headers: { 'Content-Type': 'text/plain' } };
      }
      case '/admin':
        if (s?.role !== 'admin') return P('Admin', '<h1>403</h1><p>Admins only.</p>', { status: 403 });
        h.w.emit('admin', { ip: q.ip });
        return P(
          'Admin',
          `<h1>Admin</h1><div class="ok">Signed in as ${tidy(s.name)}. ${tidy(this.o.secret)}</div>${this.vuln.cmdi ? '<p>Tools: <a href="/admin/ping">Ping a supplier host</a></p>' : ''}<h1>Customers</h1><table><tr><th>Name</th><th>Role</th></tr>${rows(
            this.db,
            'SELECT name, role FROM users',
          )
            .rows.map((x) => `<tr><td>${tidy(x[0])}</td><td>${tidy(x[1])}</td></tr>`)
            .join('')}</table>`,
        );
      case '/admin/ping': {
        if (s?.role !== 'admin' && !this.o.openPing)
          return P('Admin', '<h1>403</h1><p>Admins only.</p>', { status: 403 });
        if (!this.vuln.cmdi) return P('Ping', '<h1>404</h1><p>This tool is switched off.</p>', { status: 404 });
        let o = '';
        const host = q.method === 'POST' ? q.form.host : q.q.host;
        if (host) {
          const cmd = `ping -c 1 ${host}`;
          if (/[;&|`$\n]/.test(host)) {
            h.w.log(h, 'proc', `audit: EXECVE ppid=nginx uid=33 a0="sh" a1="-c" a2="${cmd}"`, {
              type: 'webcmd',
              sev: 'high',
              user: 'www-data',
              ip: q.ip,
            });
          }
          const r = await h.w.run(h, 'www-data', cmd, { cwd: '/var/www/shop' });
          o = `<pre>$ ${tidy(cmd)}\n${tidy(r.out.replace(/\x1b\[\d+m/g, ''))}</pre>`;
          h.w.emit('ping', { host, out: r.out });
        }
        return P(
          'Ping',
          `<h1>Ping a supplier host</h1><form method="post" action="/admin/ping"><label for="h">Host</label><input id="h" name="host" autocomplete="off"> <button>Ping</button></form>${o}`,
        );
      }
    }
    if (this.o.routes?.[q.path]) return this.o.routes[q.path](q, h, this);
    return { status: 404, body: '<h1>404 Not Found</h1><hr>nginx' };
  }
}
/* a tiny site from a route table */
export class PageSite {
  constructor(r) {
    this.r = r;
  }
  async handle(q, h) {
    const f = this.r[q.path] ?? this.r['*'];
    if (f === undefined) return { status: 404, body: '<h1>404 Not Found</h1>' };
    const v = typeof f === 'function' ? await f(q, h) : f;
    return typeof v === 'string' ? { body: v } : v;
  }
}
void rand;
