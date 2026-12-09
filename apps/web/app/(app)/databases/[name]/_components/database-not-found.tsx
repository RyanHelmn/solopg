import Link from "next/link";
import { ErrorState } from "@/components/error-state";

export function DatabaseNotFound({ name }: { name: string }) {
  return (
    <div className="mx-auto max-w-xl p-6">
      <ErrorState title="Database not found" message={`Solopg does not manage a database named ${name}.`}>
        <Link href="/" className="mt-2 text-sm font-medium text-primary underline-offset-4 hover:underline">
          Back to Databases
        </Link>
      </ErrorState>
    </div>
  );
}
