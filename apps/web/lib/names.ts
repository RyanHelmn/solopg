import { z } from "zod";

const NAME = /^[a-z_][a-z0-9_]{0,62}$/;
const NAME_MESSAGE = "Enter a name that starts with a letter or underscore, up to 63 characters.";

export function toName(input: string) {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/^[^a-z0-9_]+|[^a-z0-9_]+$/g, "")
    .replace(/[^a-z0-9_]+/g, "_");
}

export const nameSchema = z.string().transform(toName).pipe(z.string().regex(NAME, NAME_MESSAGE));

export function branchNameSchema(database: string) {
  return nameSchema.refine((branch) => database.length + 1 + branch.length <= 63, {
    message: "The database name, an underscore and the branch name together can be at most 63 characters.",
  });
}
