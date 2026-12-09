import { BadRequestException } from "@nestjs/common";

const NAME = /^[a-z_][a-z0-9_]{0,62}$/;

export function assertNames(...names: string[]): void {
  for (const name of names) {
    if (!NAME.test(name)) {
      throw new BadRequestException("names must be lowercase letters, digits and underscores");
    }
  }
}

const EXTENSION = /^[A-Za-z0-9_-]{1,63}$/;

export function assertExtension(name: string): void {
  if (!EXTENSION.test(name)) {
    throw new BadRequestException("extension names are letters, digits, underscores and hyphens");
  }
}
