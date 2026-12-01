import { WebSocketBase } from "./websocketBase.js";

export class TelemetryClient extends WebSocketBase {
    constructor(url, token) {
        super("telemetry");
        this.url = url;
        this.token = token;
    }

    connectUrl() {
        const full = new URL(this.url);
        if (this.token) {
            full.searchParams.set("Authorization", this.token);
        }
        return full.toString();
    }
}