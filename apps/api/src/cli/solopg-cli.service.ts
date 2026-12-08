import { execFile } from "node:child_process";
import { BadRequestException, Inject, Injectable } from "@nestjs/common";

export const EXEC_FILE = Symbol("EXEC_FILE");

export type ExecFile = (
  file: string,
  args: string[],
) => Promise<{ stdout: string; stderr: string }>;

export const nodeExecFile: ExecFile = (file, args) =>
  new Promise((resolve, reject) => {
    execFile(file, args, { maxBuffer: 64 * 1024 * 1024 }, (error, stdout, stderr) => {
      if (error) reject(Object.assign(error, { stdout, stderr }));
      else resolve({ stdout, stderr });
    });
  });

@Injectable()
export class SolopgCliService {
  constructor(@Inject(EXEC_FILE) private readonly exec: ExecFile) {}

  async run(args: string[]): Promise<string> {
    try {
      const { stdout } = await this.exec("sudo", ["-n", "/usr/local/bin/solopg", ...args]);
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
