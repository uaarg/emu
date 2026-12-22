import { SerialPort } from "serialport";
import {MavLinkPacketParser, MavLinkPacketSplitter, ardupilotmega, common, minimal,} from "node-mavlink";

const messageSet= {
  ...minimal.REGISTRY,
  ...common.REGISTRY,
  ...ardupilotmega.REGISTRY,
};

export function connectTelemetry({
  path = process.env.TELEMETRY_PORT,
  baudRate =
    process.env.TELEMETRY_BAUD_RATE === undefined
      ? 57600
      : Number(process.env.TELEMETRY_BAUD_RATE),
} = {}, SerialPortClass = SerialPort) {
  if (!path) {
    console.log("Telemetry radio not configured.");
    return null;
  }

  if (!Number.isInteger(baudRate) || baudRate <= 0) {
    throw new Error(`Invalid telemetry baud rate: ${baudRate}`);
  }

  const port = new SerialPortClass({ path, baudRate });
  const reader = port
    .pipe(new MavLinkPacketSplitter())
    .pipe(new MavLinkPacketParser());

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
    const messageClass = messageSet[packet.header.msgid];

    if (!messageClass) {
      console.log(
        `[MAVLink] Unknown message id ${packet.header.msgid} ` +
          `(system ${packet.header.sysid}, component ${packet.header.compid}):`,
        packet.debug(),
      );
      return;
    }

    try {
      const message = packet.protocol.data(packet.payload, messageClass);
      console.log(
        `[MAVLink] ${message.constructor.name} ` +
          `(system ${packet.header.sysid}, component ${packet.header.compid}):`,
        message,
      );
    } catch (error) {
      console.error(
        `[MAVLink] Failed to decode message id ${packet.header.msgid}:`,
        error,
      );
    }
  });
  reader.on("error", (error) => {
    console.error("Telemetry radio MAVLink stream error:", error);
  });

  return { port, reader };
}