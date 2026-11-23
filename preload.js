const { contextBridge, ipcRenderer, webFrame, clipboard } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  openFile: () => ipcRenderer.invoke('dialog:openFile'),
  openDirectory: () => ipcRenderer.invoke('dialog:openDirectory'),
  saveFileAs: (defaultPath) => ipcRenderer.invoke('dialog:saveFileAs', defaultPath),
  alert: (message) => ipcRenderer.invoke('dialog:alert', message),
  confirm: (message) => ipcRenderer.invoke('dialog:confirm', message),
  readFile: (filePath) => ipcRenderer.invoke('file:read', filePath),
  writeFile: (filePath, content) => ipcRenderer.invoke('file:write', filePath, content),
  createInDir: (parentDir, fileName) => ipcRenderer.invoke('file:create-in-dir', parentDir, fileName),
  createDir: (parentDir, folderName) => ipcRenderer.invoke('dir:create', parentDir, folderName),
  deleteItem: (itemPath) => ipcRenderer.invoke('file:delete', itemPath),
  renameItem: (oldPath, newName) => ipcRenderer.invoke('file:rename', oldPath, newName),
  moveItem: (srcPath, destDir) => ipcRenderer.invoke('file:move', srcPath, destDir),
  moveItems: (srcPaths, destDir) => ipcRenderer.invoke('file:moveMany', srcPaths, destDir),
  showItemInFolder: (itemPath) => ipcRenderer.invoke('shell:showItemInFolder', itemPath),
  copyText: (text) => clipboard.writeText(text),
  listMarkdown: (dirPath) => ipcRenderer.invoke('dir:listMarkdown', dirPath),
  exportPdf: (htmlContent, defaultPath) => ipcRenderer.invoke('export:pdf', htmlContent, defaultPath),
  exportHtml: (htmlContent, defaultPath) => ipcRenderer.invoke('export:html', htmlContent, defaultPath),
  setZoomFactor: (factor) => webFrame.setZoomFactor(factor),
  onOpenFile: (callback) => {
    const listener = (_event, fileData) => callback(fileData);
    ipcRenderer.on('file:openExternal', listener);
    return () => ipcRenderer.removeListener('file:openExternal', listener);
  },
  setDirtyCount: (count) => ipcRenderer.send('window:setDirtyCount', count),
  onCloseActiveTab: (callback) => {
    const listener = () => callback();
    ipcRenderer.on('tab:closeActive', listener);
    return () => ipcRenderer.removeListener('tab:closeActive', listener);
  },
  onCloseCancelled: (callback) => {
    const listener = () => callback();
    ipcRenderer.on('window:closeCancelled', listener);
    return () => ipcRenderer.removeListener('window:closeCancelled', listener);
  },

  // Custom Window Controls
  minimize: () => ipcRenderer.send('window:minimize'),
  maximize: () => ipcRenderer.send('window:maximize'),
  close: () => ipcRenderer.send('window:close')
});
