import { execFile } from "node:child_process";
import { BadRequestException, Inject, Injectable } from "@nestjs/common";

export const EXEC_FILE = Symbol("EXEC_FILE");

export type ExecFile = (
  file: string,
  args: string[],
  input?: string,
) => Promise<{ stdout: string; stderr: string }>;

export const nodeExecFile: ExecFile = (file, args, input) =>
  new Promise((resolve, reject) => {
    const child = execFile(file, args, { maxBuffer: 64 * 1024 * 1024 }, (error, stdout, stderr) => {
      if (error) reject(Object.assign(error, { stdout, stderr }));
      else resolve({ stdout, stderr });
    });
    child.stdin?.end(input);
  });

@Injectable()
export class SolopgCliService {
  constructor(@Inject(EXEC_FILE) private readonly exec: ExecFile) {}

  async run(args: string[], input?: string): Promise<string> {
    try {
      const command = ["-n", "/usr/local/bin/solopg", ...args];
      const { stdout } = await (input === undefined ? this.exec("sudo", command) : this.exec("sudo", command, input));
      return stdout;
    } catch (error) {
      const { stdout, stderr } = error as { stdout?: string; stderr?: string };
      const message = [stdout, stderr]
        .map((s) => s?.trim())
        .filter(Boolean)
        .join("\n");
      throw new BadRequestException(message || "Solopg command failed");
    }
  }
}
