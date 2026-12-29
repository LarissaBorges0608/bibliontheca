const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('IndiceDesktop', {
  isDesktop: true,
  platform: process.platform
});
