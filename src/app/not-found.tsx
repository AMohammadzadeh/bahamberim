import { IconPin } from "@/components/icons";
import { Button, Screen, Spacer } from "@/components/ui";

export default function NotFound() {
  return (
    <Screen center>
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="grid h-24 w-24 place-items-center rounded-[10px] bg-fill text-accent">
          <IconPin size={44} />
        </div>
        <h1 className="text-[22px] font-semibold">این صفحه پیدا نشد</h1>
        <p className="text-[15px] leading-7 text-sub">شاید لینک اشتباهه، یا دیگه به این لیست دسترسی نداری.</p>
      </div>
      <Spacer />
      <Button href="/">برو به با هم بریم</Button>
    </Screen>
  );
}
