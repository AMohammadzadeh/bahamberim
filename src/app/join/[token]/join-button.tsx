"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { joinInviteAction } from "@/app/actions/lists";
import { Button, ErrorText } from "@/components/ui";
import { useAction } from "@/components/use-action";

/** Joins the list. With `auto` (right after signing in through the link) it happens by itself. */
export function JoinButton({ token, auto }: { token: string; auto: boolean }) {
  const router = useRouter();
  const { pending, error, run } = useAction();
  const started = useRef(false);

  function join() {
    run(
      () => joinInviteAction(token),
      ({ listId }) => router.replace(`/l/${listId}`),
    );
  }

  useEffect(() => {
    if (auto && !started.current) {
      started.current = true;
      join();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto]);

  return (
    <>
      <ErrorText>{error}</ErrorText>
      <Button type="button" onClick={join} loading={pending}>
        پیوستن به لیست
      </Button>
    </>
  );
}
