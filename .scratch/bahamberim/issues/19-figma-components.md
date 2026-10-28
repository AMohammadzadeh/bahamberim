# 19: Figma components for the repeated pieces

**What to build:** The pieces that repeat across the phone screens become real Figma components using the variables and text styles already in the file: button (primary, secondary, disabled), chip (selected and not), place card, list card, toggle, input field, bottom sheet frame, top bar, and bottom tab bar. The existing screens use instances of them, so a change to one component updates every screen. Dark mode is not part of this ticket.

**Blocked by:** None (the colour, radius and spacing variables and the 15 text styles already exist in the file)

**Status:** ready-for-agent

- [ ] Each listed piece exists as one component (with variants where it has states) and is built only from the file's variables and text styles
- [ ] The existing screens use instances of them; screens look unchanged afterwards (compare before and after)
- [ ] Components are named to match the app's code pieces where possible
- [ ] One page shows every component and its states
- [ ] The one-off text sizes and the near-duplicate gaps and corner radii (10, 14, 18, 22, 28) are listed, and the owner decides whether to tidy them
