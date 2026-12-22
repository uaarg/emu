/**
 * Telemetry Radio to connect to Fennec
 * 
 * Connects Emu's backend to the telemetry radio over a UART port and 
 * prints the MAVLink messages it receives.
 *
 */

import { SerialPort } from "serialport";
import process from "node:process";
import {MavLinkPacketParser, MavLinkPacketSplitter, ardupilotmega, common, minimal, } from "node-mavlink";

// temp
const DEFAULT_TELEMETRY_PORT = "COM3";
const DEFAULT_TELEMETRY_BAUD_RATE = 57600;

const messageSet = {
  ...minimal.REGISTRY,
  ...common.REGISTRY,
  ...ardupilotmega.REGISTRY,
};

export function connectTelemetry(options, SerialPortClass) {
  if (options === undefined) options = {};

  if (SerialPortClass === undefined) SerialPortClass = SerialPort;

  let path = options.path;
  if (path === undefined) {
    path = DEFAULT_TELEMETRY_PORT;
  }

  let baudRate = options.baudRate;
  if (baudRate === undefined) {
    if (process.env.DEFAULT_TELEMETRY_BAUD_RATE === undefined) {
      baudRate = DEFAULT_TELEMETRY_BAUD_RATE;
    } else {
      baudRate = Number(process.env.DEFAULT_TELEMETRY_BAUD_RATE);
    }
  }

  // checking if the radio path is set
  if (!path) {
    console.log("Telemetry radio not configured.");
    return null;
  }

  // checking if baud rate is valid
  if (isNaN(baudRate) || baudRate <= 0) {
    throw new Error(`Invalid telemetry baud rate: ${baudRate}`);
  }

  const port = new SerialPortClass({ path, baudRate });

  const reader = port
    .pipe(new MavLinkPacketSplitter())
    .pipe(new MavLinkPacketParser());

  // listeners for port events
  port.on("open", () => {
    console.log(`Telemetry radio connected on ${path} at ${baudRate} baud.`);
  });
  port.on("error", (error) => {
    console.error("Telemetry radio serial error:", error);
  });
  port.on("close", () => {
    console.log("Telemetry radio connection closed.");
  });

  reader.on("data", (packet) => {
    const messageType = messageSet[packet.header.msgid];

    if (!messageType) {
      console.log("Unknown message id:", packet.header.msgid);
      return;
    }

    try {
      const message = packet.protocol.data(packet.payload, messageType);
      console.log("Received:", message.constructor.name, message);
    } catch (error) {
      // if the message could not be read, print an error
      console.log("Could not read message id", packet.header.msgid, error);
    }
  });

  reader.on("error", (error) => {
    console.log("Stream error:", error);
  });

  return { port, reader };
}