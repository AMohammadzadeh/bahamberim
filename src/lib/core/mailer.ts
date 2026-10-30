import { emails } from "../db/schema";
import type { Db } from "../db/types";

export type EmailKind = "login_code" | "weekly_reminder" | "place_added" | "place_removed" | "place_status";

export interface OutgoingEmail {
  to: string;
  subject: string;
  body: string;
  kind: EmailKind;
}

export interface Mailer {
  send(email: OutgoingEmail): Promise<void>;
}

/**
 * The mock mail system: nothing is really sent. Each email is stored in the `emails` table
 * (visible at /dev/emails in development) and printed to the console.
 */
export function createOutboxMailer(db: Db, options: { log?: boolean } = {}): Mailer {
  const log = options.log ?? true;
  return {
    async send(email) {
      await db.insert(emails).values(email);
      if (log) {
        console.log(`\n[mock email → ${email.to}] ${email.subject}\n${email.body}\n`);
      }
    },
  };
}
