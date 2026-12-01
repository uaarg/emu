export class WebSocketBase {
    constructor(name) {
        this.name = name;
        this.socket = null;
        this.reconnectDelayMs = 2000;
        this.stopped = false;
        this.reconnectTimer = null;
        this.sendQueue = [];
    }
    log(text) {
        console.log(`[${this.name}] ${text}`);
    }
    connectUrl() {
        throw new Error("connectUrl() must be implemented by a subclass");
    }
    connect() {
        this.socket = new WebSocket(this.connectUrl());

        this.socket.addEventListener("open", () => {
            this.log("connected");
            this.flush();
        });
        this.socket.addEventListener("message", (event) => {
            this.onMessage(event.data);
        });
        this.socket.addEventListener("close", () => {
            this.log("connection closed");
            this.scheduleReconnect();
        });
        this.socket.addEventListener("error", () => {
            this.log("connection error");
        });
        
    }
    onMessage(data) {
            this.log(`message received (${data.length} characters)`);
    }
    
    send(message) {
        this.sendQueue.push(message);
        this.flush();
    }

    flush() {
        while (
            this.sendQueue.length > 0 &&
            this.socket &&
            this.socket.readyState === WebSocket.OPEN
        ) {
            const message = this.sendQueue.shift();
            this.socket.send(message);
        }
    }
    
    scheduleReconnect() {
        if (this.stopped) {
            return;
        }
        this.log("reconnecting soon");
        this.reconnectTimer = setTimeout(() => {
            this.connect();
        }, this.reconnectDelayMs);
    }
    stop() {
        this.stopped = true;
        clearTimeout(this.reconnectTimer);
        if (this.socket) {
            this.socket.close();
        }
    }
}
