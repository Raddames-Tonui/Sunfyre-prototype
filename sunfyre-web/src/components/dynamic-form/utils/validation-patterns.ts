
/**
 * import {vp} from "@components/dynamic-form/utils/validation-patterns.ts";
 *
 * email:    { ...rules: { pattern: vp("email") } },
 * website:  { ...rules: { pattern: vp("url") } },
 * phone:    { ...rules: { pattern: vp("phone") } },
 * vatKE:    { ...rules: { pattern: vp("vatKE") } },
 * */
export const patterns = {

    // Contact
    email:          /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
    phone:          /^\+?[\d\s\-().]{7,20}$/,
    phoneStrict:    /^\+[1-9]\d{6,14}$/,                          // E.164 format: +254712345678
    url:            /^(https?:\/\/)[\w-]+(\.[\w-]+)+[/#?]?.*$/i,
    urlOptional:    /^(https?:\/\/)?[\w-]+(\.[\w-]+)+[/#?]?.*$/i, // allows omitting https://

    // Identity / codes
    alphanumeric:   /^[a-zA-Z0-9]+$/,
    alphanumericDash: /^[a-zA-Z0-9_-]+$/,                         // slugs, usernames
    numeric:        /^\d+$/,
    integer:        /^-?\d+$/,
    decimal:        /^-?\d+(\.\d+)?$/,
    postalCode:     /^[A-Z0-9\s-]{3,10}$/i,
    slug:           /^[a-z0-9]+(?:-[a-z0-9]+)*$/,                 // kebab-case slugs

    // Finance
    currency:       /^\d{1,15}(\.\d{1,2})?$/,                     // 1234.56
    iban:           /^[A-Z]{2}\d{2}[A-Z0-9]{1,30}$/,
    swift:          /^[A-Z]{4}[A-Z]{2}[A-Z0-9]{2}([A-Z0-9]{3})?$/,

    // Document / tax numbers
    vatKE:          /^P\d{9}[A-Z]$/,                              // Kenya VAT: P051234567X
    pinKE:          /^[AP]\d{9}[A-Z]$/,                           // Kenya KRA PIN

    // Dates (string validation, not date picker)
    dateISO:        /^\d{4}-\d{2}-\d{2}$/,                        // YYYY-MM-DD
    dateTime:       /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/,  // YYYY-MM-DDTHH:mm

    // Security
    // At least 8 chars, 1 uppercase, 1 lowercase, 1 digit, 1 special char
    passwordStrong: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]).{8,}$/,
    passwordMedium: /^(?=.*[a-zA-Z])(?=.*\d).{8,}$/,             // letter + digit, min 8
    noWhitespace:   /^\S+$/,

    // XML / HTML safety
    xmlSafe:        /^[^&<>"']*$/,
    noHtml:         /^[^<>]*$/,
    noScript:       /^(?!.*<script).*$/i,

    // Names
    name:           /^[a-zA-ZÀ-ÿ\s'\-]{2,100}$/,                 // Unicode-friendly personal name
    companyName:    /^[a-zA-Z0-9À-ÿ\s'&.,\-()]{2,150}$/,

    // Coordinates
    latitude:       /^-?([1-8]?\d(\.\d+)?|90(\.0+)?)$/,
    longitude:      /^-?(1[0-7]\d(\.\d+)?|[1-9]?\d(\.\d+)?|180(\.0+)?)$/,

    // Misc
    hexColor:       /^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/,
    ipv4:           /^(\d{1,3}\.){3}\d{1,3}$/,
    uuid:           /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    semver:         /^\d+\.\d+\.\d+$/,

} as const;


// Messages
export const messages = {

    // Contact─
    email:             "Invalid email address",
    phone:             "Invalid phone number",
    phoneStrict:       "Enter a valid international phone number (e.g. +254712345678)",
    url:               "Enter a valid URL starting with http:// or https://",
    urlOptional:       "Enter a valid URL (e.g. https://example.com)",

    // Identity / codes
    alphanumeric:      "Only letters and numbers are allowed",
    alphanumericDash:  "Only letters, numbers, underscores and hyphens are allowed",
    numeric:           "Only digits are allowed",
    integer:           "Must be a whole number",
    decimal:           "Must be a valid number",
    postalCode:        "Invalid postal code",
    slug:              "Must be lowercase letters and numbers separated by hyphens",

    // Finance
    currency:          "Enter a valid amount (e.g. 1234.56)",
    iban:              "Invalid IBAN",
    swift:             "Invalid SWIFT / BIC code",

    // Document / tax numbers
    vatKE:             "Invalid Kenya VAT number (e.g. P051234567X)",
    pinKE:             "Invalid KRA PIN (e.g. A012345678B)",

    // Dates
    dateISO:           "Date must be in YYYY-MM-DD format",
    dateTime:          "Date and time must be in YYYY-MM-DDTHH:mm format",

    // Security
    passwordStrong:    "Password must be at least 8 characters and include uppercase, lowercase, a digit, and a special character",
    passwordMedium:    "Password must be at least 8 characters and include both letters and a digit",
    noWhitespace:      "Must not contain spaces",

    // XML / HTML safety
    xmlSafe:           "Cannot contain characters: & < > \" '",
    noHtml:            "HTML tags are not allowed",
    noScript:          "Script tags are not allowed",

    // Names
    name:              "Enter a valid name (letters, spaces, hyphens and apostrophes only)",
    companyName:       "Enter a valid company name",

    // Coordinates
    latitude:          "Enter a valid latitude (-90 to 90)",
    longitude:         "Enter a valid longitude (-180 to 180)",

    // Misc
    hexColor:          "Enter a valid hex color (e.g. #FF5733)",
    ipv4:              "Enter a valid IPv4 address",
    uuid:              "Enter a valid UUID",
    semver:            "Enter a valid version number (e.g. 1.0.0)",

} as const;


export type PatternKey = keyof typeof patterns;

export function vp(key: PatternKey): { value: RegExp; message: string } {
    return {
        value: patterns[key],
        message: messages[key]
    };
}