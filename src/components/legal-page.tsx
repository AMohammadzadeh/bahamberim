import type { ReactNode } from "react";
import { LegalFooter } from "./legal-footer";
import { PageHeader, Screen } from "./ui";

export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Screen>
      <PageHeader title={title} backHref="/" />
      <article className="space-y-6 text-[15px] leading-8 [&_h2]:mb-2 [&_h2]:text-[17px] [&_h2]:font-semibold [&_p+p]:mt-3 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:ps-5">
        {children}
      </article>
      <LegalFooter />
    </Screen>
  );
}
