import { stdin, stdout } from "node:process";
import { createInterface } from "node:readline/promises";

export type DatabaseTarget = {
  host: string;
  port: string;
  database: string;
  schema: string;
};

export async function promptLine(question: string) {
  const readline = createInterface({ input: stdin, output: stdout });
  try {
    return await readline.question(question);
  } finally {
    readline.close();
  }
}

export async function promptSecret(question: string): Promise<string> {
  if (!stdin.isTTY || !stdout.isTTY) {
    throw new Error("Administrator passwords must be entered using an interactive terminal.");
  }

  stdout.write(question);
  stdin.setRawMode(true);
  stdin.resume();

  return new Promise((resolve, reject) => {
    let value = "";
    const finish = (error?: Error) => {
      stdin.off("data", onData);
      stdin.setRawMode(false);
      stdin.pause();
      stdout.write("\n");
      if (error) reject(error);
      else resolve(value);
    };
    const onData = (chunk: Buffer) => {
      for (const byte of chunk) {
        if (byte === 3) {
          finish(new Error("Password entry cancelled."));
          return;
        }
        if (byte === 10 || byte === 13) {
          finish();
          return;
        }
        if (byte === 8 || byte === 127) {
          value = value.slice(0, -1);
        } else if (byte >= 32 && byte <= 126) {
          value += String.fromCharCode(byte);
        }
      }
    };

    stdin.on("data", onData);
  });
}

export async function confirmOperation(
  action: string,
  target: DatabaseTarget,
): Promise<void> {
  stdout.write(
    `Connected database target: ${target.host}:${target.port}/${target.database} (schema ${target.schema})\n`,
  );
  const confirmation = await promptLine(`Type "${action}" to continue: `);
  if (confirmation !== action) {
    throw new Error("Confirmation did not match; no changes were made.");
  }
}

export function getDatabaseTarget(
  connectionString: string,
  database: string,
  schema: string,
): DatabaseTarget {
  const url = new URL(connectionString);
  return {
    host: url.hostname,
    port: url.port || "5432",
    database,
    schema,
  };
}
