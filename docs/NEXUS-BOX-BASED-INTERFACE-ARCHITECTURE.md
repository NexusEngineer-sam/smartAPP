# NEXUS Box-Based Interface Architecture

## Product rule
NEXUS must present the information and actions needed for the current task in a compact, box-based workspace. Users should not have to scroll through a long page to discover primary actions or move between unrelated tasks.

## Layout contract
- Use a responsive grid of compact information and action boxes.
- Keep the active module's primary controls and key data in the first viewport wherever practical.
- Use module tabs, segmented navigation, and quick-action boxes to switch between related tasks instead of stacking every task vertically.
- Keep secondary details in a focused dialog, drawer, or dedicated sub-view.
- Use internal scrolling only for genuinely long datasets (message history, feed history, tables, and logs); do not make the whole application a long scrolling document.
- On phones, use a compact two-column grid when controls remain readable, otherwise one column with short cards and sticky bottom navigation.

## Data-entry box standard
- Group fields by task in clearly titled boxes.
- Use two-column field layouts on wide screens and a readable single-column layout on narrow screens.
- Put the primary Save action and Cancel/Close action together and keep them easy to reach.
- Validate fields inline and preserve entered values when a request fails.
- Show a success message only after the server confirms the operation.
- Prevent duplicate submissions while a request is in progress.

## Interaction standard
- Confirm destructive or high-impact actions before execution.
- Use consistent success, error, warning, and informational feedback.
- Use dialogs or bottom sheets for short focused tasks; use a dedicated view for complex workflows.
- Provide visible loading, empty, error, and completed states.
- Keep keyboard focus visible and respect reduced-motion preferences.

## Responsive behavior
- Desktop: persistent navigation and a compact multi-column workspace.
- Tablet: reduced-column grid and horizontally scrollable module tabs.
- Mobile: full-width workspace, compact boxes, sticky bottom navigation, and no unused side canvas.

## Engineering constraints
- Preserve all existing NEXUS features, API contracts, database schema, authentication, authorization, and business rules.
- Do not add AI or AI-powered functionality.
- Prefer additive UI changes and reuse existing components.
- Do not hide required data or actions merely to achieve a no-scroll appearance. Long content may scroll inside its own bounded panel when necessary.
- Verify build and deployment status before describing a change as live.
