"use client";

import { useState } from "react";
import { Dialog, Sheet } from "@/components/sheet";
import { Button, inputClass } from "@/components/ui";

export function ModalFixture() {
  const [parent, setParent] = useState(false);
  const [child, setChild] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [empty, setEmpty] = useState(false);
  const [backgroundClicks, setBackgroundClicks] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [form, setForm] = useState(false);
  return (
    <main>
      <button onClick={() => setParent(true)}>Open parent</button>
      <button onClick={() => setEmpty(true)}>Open empty</button>
      <button onClick={() => setForm(true)}>Open form</button>
      <button aria-label="Background action" onClick={() => setBackgroundClicks(backgroundClicks + 1)}>{backgroundClicks}</button>
      <a href="#background">Background link</a>
      <Sheet open={parent} onClose={() => setParent(false)} title="Parent">
        <input aria-label="Parent input" autoFocus />
        <div className="h-[120dvh] shrink-0">Scrollable fixture</div>
        <button onClick={() => setChild(true)}>Open child</button>
        <button onClick={() => setConfirm(true)}>Open confirmation</button>
        <button onClick={() => setExpanded(!expanded)}>Toggle content</button>
        {expanded ? <button>Added control</button> : null}
        <button disabled>Disabled control</button>
        <button hidden>Hidden control</button>
        <Sheet open={child} onClose={() => setChild(false)} title="Child">
          <input aria-label="Child input" autoFocus />
          <button onClick={() => { setChild(false); setParent(false); }}>Close all</button>
          <button onClick={() => setChild(false)}>Save child</button>
        </Sheet>
        <Dialog open={confirm} onClose={() => setConfirm(false)} label="Confirmation">
          <button onClick={() => setConfirm(false)}>Cancel</button>
          <button onClick={() => setConfirm(false)}>Confirm</button>
        </Dialog>
      </Sheet>
      <Sheet open={empty} onClose={() => setEmpty(false)} title="Empty">
        <p>No controls</p>
      </Sheet>
      <Sheet open={form} onClose={() => setForm(false)} title="Form" footer={<Button onClick={() => setForm(false)}>Save form</Button>}>
        <div className="h-40">Tall content</div>
        <textarea aria-label="Form note" rows={3} className={`${inputClass} h-auto resize-none py-3`} />
        <div className="h-40">More content</div>
      </Sheet>
    </main>
  );
}
