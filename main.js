const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const fs = require('fs'), path = require('path'), AdmZip = require('adm-zip');
let win;
app.whenReady().then(() => {
  win = new BrowserWindow({ width: 1020, height: 640, minWidth: 860, minHeight: 480, frame: false,
    icon: path.join(__dirname, 'assets/icon.ico'), webPreferences: { preload: path.join(__dirname, 'preload.js') } });
  win.loadFile('src/index.html');
});
app.on('window-all-closed', () => app.quit());

const info = (p) => { const s = fs.statSync(p); return { name: path.basename(p), path: p, dir: s.isDirectory(), size: s.size, time: s.mtimeMs }; };
const pick = async () => { const r = await dialog.showOpenDialog(win, { properties: ['openDirectory', 'createDirectory'] }); return r.canceled ? null : r.filePaths[0]; };

// Защита от zip slip: запись только внутрь выбранной папки
function extract(file, out, only) {
  for (const e of new AdmZip(file).getEntries()) {
    if (only.length && !only.some(o => e.entryName === o || e.entryName.startsWith(o + '/'))) continue;
    const to = path.resolve(out, e.entryName);
    if (!to.startsWith(path.resolve(out) + path.sep)) throw new Error('Опасный путь в архиве: ' + e.entryName);
    if (e.isDirectory) fs.mkdirSync(to, { recursive: true });
    else { fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, e.getData(), { flag: 'wx' }); }
  }
}

const api = {
  places: () => ({ docs: app.getPath('documents'), downloads: app.getPath('downloads'), desktop: app.getPath('desktop'), home: app.getPath('home') }),
  list: (p) => fs.readdirSync(p).flatMap(n => { try { return [info(path.join(p, n))]; } catch { return []; } }),
  parent: (p) => path.dirname(p),
  zipList: (f) => new AdmZip(f).getEntries().map(e => ({ full: e.entryName, dir: e.isDirectory, size: e.header.size, time: e.header.time.getTime() })),
  open: (p) => shell.openPath(p),
  async add(items) {
    const r = await dialog.showSaveDialog(win, { defaultPath: items[0] + '.zip', filters: [{ name: 'ZIP', extensions: ['zip'] }] });
    if (r.canceled) return;
    const z = new AdmZip();
    for (const p of items) fs.statSync(p).isDirectory() ? z.addLocalFolder(p, path.basename(p)) : z.addLocalFile(p);
    z.writeZip(r.filePath);
    return 'Архив создан';
  },
  async extract(file, only) { const out = await pick(); if (out) { extract(file, out, only); return 'Извлечено'; } },
  test(file) { if (!new AdmZip(file).test()) throw new Error('Архив повреждён'); return 'Ошибок не найдено'; },
  async transfer(items, move) {
    const out = await pick(); if (!out) return;
    for (const p of items) {
      const to = path.join(out, path.basename(p));
      if (fs.existsSync(to)) throw new Error('Уже существует: ' + to);
      fs.cpSync(p, to, { recursive: true });
      if (move) fs.rmSync(p, { recursive: true });
    }
    return move ? 'Перемещено' : 'Скопировано';
  },
  async remove(items) {
    const r = await dialog.showMessageBox(win, { type: 'warning', message: `Удалить в корзину: ${items.length}?`, buttons: ['Удалить', 'Отмена'], cancelId: 1 });
    if (r.response === 0) for (const p of items) await shell.trashItem(p);
  },
  window: (a) => a === 'close' ? win.close() : a === 'min' ? win.minimize() : win.isMaximized() ? win.unmaximize() : win.maximize()
};
ipcMain.handle('api', (_, name, args) => api[name](...args));
