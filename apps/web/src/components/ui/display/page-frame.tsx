import type { ReactNode } from "react";
import { PageHeader } from "./page-header";

interface PageFrameProps {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}

export function PageFrame({ title, description, actions, children }: PageFrameProps) {
  return (
    <section className="mx-auto flex w-full max-w-[44rem] flex-col gap-7">
      <PageHeader title={title} description={description} actions={actions} />
      {children}
    </section>
  );
}
