const $ = (s) => document.querySelector(s);
const icon = (n) => `<img src="../assets/${n}.png">`;
let places, cwd, zip = null, inner = '', items = [], selected = new Set(), past = [], future = [];
let favs = JSON.parse(localStorage.favs || '[]');
document.documentElement.dataset.theme = localStorage.theme || 'dark';

const fail = (e) => alert(e.message.replace(/^.*?Error: /, ''));
const size = (n) => n < 1024 ? n + ' Б' : n < 1048576 ? Math.round(n / 1024) + ' КБ' : (n / 1048576).toFixed(1) + ' МБ';
const kind = (i) => i.dir ? ['folder', 'Папка'] : /\.zip$/i.test(i.name) ? ['archive', 'Архив ZIP'] : /\.(png|jpe?g|gif|webp|bmp)$/i.test(i.name) ? ['image', 'Изображение'] : ['file', 'Файл'];
const here = () => ({ cwd, zip, inner });

async function load(to) {
  let list;
  if (to.zip) {
    const found = new Map();
    for (const e of await api('zipList', to.zip)) {
      if (!e.full.startsWith(to.inner)) continue;
      const [name, ...rest] = e.full.slice(to.inner.length).split('/');
      if (name) found.set(name, { name, path: to.inner + name, dir: e.dir || rest.length > 0, size: e.size, time: e.time });
    }
    list = [...found.values()];
  } else list = await api('list', to.cwd);
  ({ cwd, zip, inner } = to);
  items = list.sort((a, b) => b.dir - a.dir || a.name.localeCompare(b.name));
  selected.clear(); draw();
}
async function go(to) {
  const old = cwd && here();
  try { await load(to); if (old) past.push(old); future = []; draw(); } catch (e) { fail(e); }
}
const folder = (p) => go({ cwd: p, zip: null, inner: '' });
async function step(from, to) {
  if (!from.length) return;
  const old = here();
  try { await load(from.pop()); to.push(old); draw(); } catch (e) { fail(e); }
}

function draw() {
  $('#rows').replaceChildren(...items.map((i, n) => {
    const tr = document.createElement('tr'), [ic, type] = kind(i);
    tr.innerHTML = `<td>${icon(ic)}<span></span></td><td>${i.dir ? '—' : size(i.size)}</td><td>${type}</td><td>${new Date(i.time).toLocaleString('ru', { dateStyle: 'short', timeStyle: 'short' })}</td>`;
    tr.querySelector('span').textContent = i.name;
    tr.onclick = (e) => { if (!e.ctrlKey) selected.clear(); selected.has(n) ? selected.delete(n) : selected.add(n); mark(); };
    tr.ondblclick = () => {
      if (zip) { if (i.dir) go({ cwd, zip, inner: i.path + '/' }); }
      else if (i.dir) folder(i.path);
      else if (kind(i)[0] === 'archive') go({ cwd, zip: i.path, inner: '' });
      else api('open', i.path);
    };
    return tr;
  }));
  $('#path').value = zip ? zip + ' / ' + inner : cwd;
  $('#back').disabled = !past.length; $('#fwd').disabled = !future.length;
  $('#total').textContent = 'Всего: ' + size(items.reduce((s, i) => s + (i.dir ? 0 : i.size), 0));
  mark();
}
function mark() {
  [...$('#rows').children].forEach((tr, n) => tr.classList.toggle('on', selected.has(n)));
  $('#sel').textContent = 'Выбрано: ' + selected.size;
}

async function run(action) {
  const chosen = [...selected].map(n => items[n]), paths = chosen.map(i => i.path);
  const archive = zip || (chosen.length === 1 && kind(chosen[0])[0] === 'archive' ? paths[0] : null);
  try {
    let msg;
    if (action === 'info') msg = chosen.length ? chosen.map(i => `${i.name}: ${i.dir ? 'папка' : size(i.size)}`).join('\n') : 'Выберите файл';
    else if (action === 'extract' || action === 'test') msg = archive ? await api(action, archive, ...(action === 'extract' ? [zip ? paths : []] : [])) : 'Выберите ZIP-архив';
    else if (zip) msg = 'Внутри архива доступны «Извлечь», «Тест» и «Информация»';
    else if (!paths.length) msg = 'Выберите файлы';
    else {
      msg = action === 'add' ? await api('add', paths) : action === 'delete' ? await api('remove', paths) : await api('transfer', paths, action === 'move');
      await load(here());
    }
    if (msg) alert(msg);
  } catch (e) { fail(e); }
}

const button = (html, fn) => { const b = document.createElement('button'); b.innerHTML = html; b.onclick = fn; return b; };
const tools = [['add', 'Добавить'], ['extract', 'Извлечь'], ['test', 'Тест'], ['copy', 'Копировать'], ['move', 'Переместить'], ['delete', 'Удалить'], ['info', 'Информация']];
$('#tools').append(...tools.map(([a, t]) => button(icon(a) + t, () => run(a))));

function side() {
  const link = (ic, text, p) => { const b = button(icon(ic) + '<span></span>', () => folder(p)); b.lastChild.textContent = text; return b; };
  $('#side').replaceChildren(
    link('star', 'Избранное', favs[0] || places.home), ...favs.map(p => link('folder', p.split(/[\\/]/).pop() || p, p)),
    link('docs', 'Документы', places.docs), link('downloads', 'Загрузки', places.downloads), link('desktop', 'Рабочий стол', places.desktop),
    link('computer', 'Этот компьютер', 'C:\\'), link('network', 'Сеть', '\\\\localhost\\Users'));
}
const fav = (add) => { favs = favs.filter(p => p !== cwd); if (add) favs.push(cwd); localStorage.favs = JSON.stringify(favs); side(); };
const theme = (t) => { document.documentElement.dataset.theme = localStorage.theme = t; };
const menus = {
  'Файл': [['Открыть папку', () => folder(cwd)], ['Выход', () => api('window', 'close')]],
  'Команды': tools.map(([a, t]) => [t, () => run(a)]),
  'Вид': [['Обновить', () => load(here()).catch(fail)]],
  'Избранное': [['Добавить эту папку', () => fav(true)], ['Убрать эту папку', () => fav(false)]],
  'Настройки': [['Тёмная тема', () => theme('dark')], ['Голубая тема', () => theme('blue')], ['Зелёная тема', () => theme('green')]],
  'Справка': [['О программе', () => alert('32zip 0.1.0\nКрасивый и строгий архиватор')]]
};
for (const [name, list] of Object.entries(menus)) {
  const m = document.createElement('span'), d = document.createElement('div');
  m.className = 'menu'; d.append(...list.map(([t, f]) => button(t, f)));
  m.append(button(name), d); $('#menu').append(m);
}
document.querySelectorAll('[data-w]').forEach(b => b.onclick = () => api('window', b.dataset.w));
$('#back').onclick = () => step(past, future);
$('#fwd').onclick = () => step(future, past);
$('#up').onclick = async () => {
  if (!zip) return folder(await api('parent', cwd));
  if (inner) go({ cwd, zip, inner: inner.replace(/[^/]+\/$/, '') }); else folder(cwd);
};
$('#path').onkeydown = (e) => { if (e.key === 'Enter') folder(e.target.value); };
api('places').then(p => { places = p; side(); folder(p.docs); });
