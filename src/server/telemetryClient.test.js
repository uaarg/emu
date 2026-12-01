import test from "node:test";
import assert from "node:assert/strict";
import { WebSocketServer } from "ws";
import { TelemetryClient } from "./telemetryClient.js";
async function startServer() {
    const server = new WebSocketServer({ port: 0 });
    await new Promise((resolve) => server.on("listening", resolve));
    return { server, port: server.address().port };
}

test("connects to the server and sends the token", { timeout: 5000 }, async () => {
    const { server, port } = await startServer();

    const requestUrlPromise = new Promise((resolve) => {
        server.on("connection", (socket, request) => resolve(request.url));
    });

    const client = new TelemetryClient(`ws://localhost:${port}`, "secret123");
    client.connect();

    try {
        const requestUrl = await requestUrlPromise;
        assert.equal(requestUrl, "/?Authorization=secret123");
    } finally {
        client.stop();
        server.close();
    }
});

test("reconnects after the server drops the connection", { timeout: 5000 }, async () => {
    const { server, port } = await startServer();

    let connections = 0;
    const secondConnection = new Promise((resolve) => {
        server.on("connection", (socket) => {
            connections += 1;
            if (connections === 1) {
                socket.close();
            } else {
                resolve();
            }
        });
    });
 const client = new TelemetryClient(`ws://localhost:${port}`, "secret123");
    client.reconnectDelayMs = 50;
    client.connect();

    try {
        await secondConnection;
        assert.equal(connections, 2);
    } finally {
        client.stop();
        server.close();
    }
});

test("delivers messages that were sent before the connection opened", { timeout: 5000 }, async () => {
    const { server, port } = await startServer();

    const received = new Promise((resolve) => {
        server.on("connection", (socket) => {
            socket.on("message", (data) => resolve(data.toString()));
        });
    });

    const client = new TelemetryClient(`ws://localhost:${port}`, "secret123");
    client.send("hello server");
    client.connect();

    try {
        assert.equal(await received, "hello server");
    } finally {
        client.stop();
        server.close();
    }
});

test("does not reconnect after stop() is called", { timeout: 5000 }, async () => {
    const { server, port } = await startServer();

    let connections = 0;
    const firstConnection = new Promise((resolve) => {
        server.on("connection", () => {
            connections += 1;
            resolve();
        });
    });

    const client = new TelemetryClient(`ws://localhost:${port}`, "secret123");
    client.reconnectDelayMs = 50;
    client.connect();

    try {
        await firstConnection;
        client.stop();
        await new Promise((resolve) => setTimeout(resolve, 300));
        assert.equal(connections, 1);
    } finally {
        client.stop();
        server.close();
    }
});