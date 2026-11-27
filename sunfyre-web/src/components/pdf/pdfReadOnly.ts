/**
 * Read-only guard for the EmbedPDF viewer.
 *
 * Why this exists:
 * Turning off the annotation / form / redaction categories removes the tools,
 * but fillable form fields inside the PDF are still real <input>, <textarea>
 * and <select> elements and can still be typed into. Verified in a browser
 * against a fillable government form.
 *
 * What it does:
 *  1. Injects a style so form controls ignore the pointer (clicks fall
 *     through to the page underneath, so scrolling and text selection
 *     keep working).
 *  2. Blocks every editing related event that starts on a form control,
 *     in the capture phase, before the viewer can react to it.
 *
 * Keyboard scrolling (PageUp, PageDown, arrows) keeps working, because only
 * events that originate on a form control are blocked.
 */

const STYLE_ELEMENT_ID = "sunfyre-pdf-readonly-style";

const READ_ONLY_CSS = `
input,
textarea,
select {
    pointer-events: none !important;
    user-select: none !important;
    caret-color: transparent !important;
}
`;

const BLOCKED_EVENT_NAMES: string[] = [
    "pointerdown",
    "mousedown",
    "mouseup",
    "click",
    "dblclick",
    "touchstart",
    "focusin",
    "keydown",
    "keypress",
    "keyup",
    "beforeinput",
    "input",
    "change",
    "paste",
    "cut",
    "drop",
];

const FORM_CONTROL_TAG_NAMES = new Set(["INPUT", "TEXTAREA", "SELECT"]);

function isFormControl(candidate: EventTarget): boolean {
    return (
        candidate instanceof HTMLElement &&
        (FORM_CONTROL_TAG_NAMES.has(candidate.tagName) || candidate.isContentEditable)
    );
}

function startedOnFormControl(event: Event): boolean {
    // composedPath() sees through the shadow DOM boundary
    return event.composedPath().some(isFormControl);
}

function blockEditingEvent(event: Event): void {
    if (!startedOnFormControl(event)) {
        return;
    }

    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();

    const target = event.target;
    if (event.type === "focusin" && target instanceof HTMLElement) {
        target.blur();
    }
}

function ensureStyleElement(shadowRoot: ShadowRoot): void {
    if (shadowRoot.getElementById(STYLE_ELEMENT_ID)) {
        return;
    }

    const styleElement = document.createElement("style");
    styleElement.id = STYLE_ELEMENT_ID;
    styleElement.textContent = READ_ONLY_CSS;
    shadowRoot.appendChild(styleElement);
}

/**
 * Applies the guard and returns a function that removes it again.
 * Safe to call with a null root, it simply does nothing.
 */
export function applyReadOnlyGuard(shadowRoot: ShadowRoot | null | undefined): () => void {
    if (!shadowRoot) {
        return () => undefined;
    }

    ensureStyleElement(shadowRoot);

    // The viewer re-renders its own tree, so make sure our style survives.
    const styleKeeper = new MutationObserver(() => ensureStyleElement(shadowRoot));
    styleKeeper.observe(shadowRoot, { childList: true });

    BLOCKED_EVENT_NAMES.forEach((eventName) => {
        shadowRoot.addEventListener(eventName, blockEditingEvent, true);
    });

    return () => {
        styleKeeper.disconnect();

        BLOCKED_EVENT_NAMES.forEach((eventName) => {
            shadowRoot.removeEventListener(eventName, blockEditingEvent, true);
        });

        shadowRoot.getElementById(STYLE_ELEMENT_ID)?.remove();
    };
}
