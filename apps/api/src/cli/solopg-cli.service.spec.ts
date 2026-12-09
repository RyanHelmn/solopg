import { describe, expect, it, jest } from "@jest/globals";
import { BadRequestException } from "@nestjs/common";
import { type ExecFile, SolopgCliService } from "./solopg-cli.service.js";

function serviceWith(exec: ExecFile) {
  return new SolopgCliService(exec);
}

describe("SolopgCliService", () => {
  it("runs the solopg command through sudo with an argument array", async () => {
    const exec = jest.fn<ExecFile>().mockResolvedValue({ stdout: "ok\n", stderr: "" });
    const output = await serviceWith(exec).run(["drop", "app; rm -rf /", "--yes"]);
    expect(output).toBe("ok\n");
    expect(exec).toHaveBeenCalledWith("sudo", [
      "-n",
      "/usr/local/bin/solopg",
      "drop",
      "app; rm -rf /",
      "--yes",
    ]);
  });

  it("passes input on standard input, not as an argument", async () => {
    const exec = jest.fn<ExecFile>().mockResolvedValue({ stdout: "", stderr: "" });
    await serviceWith(exec).run(["import", "app", "--start"], "postgres://u:p@h/d\n");
    expect(exec).toHaveBeenCalledWith("sudo", ["-n", "/usr/local/bin/solopg", "import", "app", "--start"], "postgres://u:p@h/d\n");
  });

  it("surfaces the CLI output from stdout as a 400", async () => {
    const exec = jest
      .fn<ExecFile>()
      .mockRejectedValue(Object.assign(new Error("Command failed"), { stdout: "  no such database\n", stderr: "" }));
    const error = await serviceWith(exec).run(["url", "x"]).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(BadRequestException);
    expect((error as BadRequestException).getResponse()).toMatchObject({ message: "no such database" });
  });

  it("joins stdout and stderr, then falls back to a generic message without leaking the error", async () => {
    const both = jest
      .fn<ExecFile>()
      .mockRejectedValue(Object.assign(new Error("boom"), { stdout: "step 1\n", stderr: "line 9: failed\n" }));
    await expect(serviceWith(both).run(["list"])).rejects.toMatchObject({
      response: { message: "step 1\nline 9: failed" },
    });

    const fromStderr = jest
      .fn<ExecFile>()
      .mockRejectedValue(Object.assign(new Error("boom"), { stdout: "", stderr: "sudo: a password is required\n" }));
    await expect(serviceWith(fromStderr).run(["list"])).rejects.toMatchObject({
      response: { message: "sudo: a password is required" },
    });

    const bare = jest.fn<ExecFile>().mockRejectedValue(new Error("spawn sudo ENOENT"));
    await expect(serviceWith(bare).run(["list"])).rejects.toMatchObject({
      response: { message: "Solopg command failed" },
    });
  });
});
