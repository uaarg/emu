export class TelemetryClient {
    constructor(url, token) {
        this.url = url;
        this.token = token;
        this.socket = null;
        this.reconnectDelayMs = 2000;
        this.stopped = false;
        this.reconnectTimer = null;
        this.sendQueue = [];
    }
    connectUrl() {
        const full = new URL(this.url);
        if (this.token) {
            full.searchParams.set("Authorization", this.token);
        }
        return full.toString();
    }
    connect() {
        this.socket = new WebSocket(this.connectUrl());

        this.socket.addEventListener("open", () => {
            console.log("[telemetry] connected");
            this.flush();
        });
        this.socket.addEventListener("message", (event) => {
            this.onMessage(event.data);
        });
        this.socket.addEventListener("close", () => {
            console.log("[telemetry] connection closed");
            this.scheduleReconnect();
        });
        this.socket.addEventListener("error", () => {
            console.log("[telemetry] connection error");
        });
        
    }
    onMessage(data) {
        console.log(`[telemetry] message received (${data.length} characters)`);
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
        console.log("[telemetry] reconnecting soon");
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
