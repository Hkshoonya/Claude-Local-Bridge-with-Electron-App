const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("claudeAgent", {
    run: (payload) => ipcRenderer.invoke("agent:run", payload),
    onEvent: (handler) => {
        const listener = (_evt, msg) => handler(msg);
        ipcRenderer.on("agent:event", listener);
        return () => ipcRenderer.removeListener("agent:event", listener);
    }
});
