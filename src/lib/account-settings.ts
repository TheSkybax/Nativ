import type { VerificationSealVariant } from "@/components/verified-seal";

export const ACCOUNT_NAME_SETTINGS_STORAGE_KEY = "nativ-demo-account-names";
/** A Verified Creator badge is for creators with a large following. */
export const VERIFIED_CREATOR_MIN_FOLLOWERS = 1000;

export type AccountNameMode = "person" | "creator" | "member";
export type LastNameStyle = "full" | "initial";

export type VerifiedPersonNameSettings = {
  mode: "person";
  firstName: string;
  lastName: string;
  lastNameStyle: LastNameStyle;
};

export type CreatorNameSettings = {
  mode: "creator";
  displayName: string;
};

export type MemberNameSettings = {
  mode: "member";
  displayName: string;
};

export type AccountNameSettings =
  | VerifiedPersonNameSettings
  | CreatorNameSettings
  | MemberNameSettings;

export type AccountNameSettingsMap = Record<string, AccountNameSettings>;

export type AccountNameAccount = {
  displayName: string;
  verified?: boolean;
  verificationType?: VerificationSealVariant;
  /** Full last name when the public name only shows an initial. */
  fullLastName?: string;
};

export type AccountNameErrors = {
  firstName?: string;
  lastName?: string;
  displayName?: string;
};

const FIRST_NAME_PATTERN = /^[\p{L}\p{M}][\p{L}\p{M}'’-]*$/u;
const LAST_NAME_PATTERN = /^[\p{L}\p{M}][\p{L}\p{M}'’ .-]*$/u;
const INITIAL_PATTERN = /^\p{L}\.?$/u;
export const MAX_NAME_LENGTH = 40;
export const MAX_DISPLAY_NAME_LENGTH = 50;

export function normalizeNameText(value: string) {
  return value.trim().replace(/\s+/g, " ");
}

export function getAccountNameMode(account: AccountNameAccount): AccountNameMode {
  if (!account.verified) {
    return "member";
  }

  return account.verificationType === "creator" ? "creator" : "person";
}

export function hasLargeFollowing(followers: number) {
  return followers >= VERIFIED_CREATOR_MIN_FOLLOWERS;
}

export function isValidFirstName(value: string) {
  const name = normalizeNameText(value);
  return name.length > 0 && name.length <= MAX_NAME_LENGTH && FIRST_NAME_PATTERN.test(name);
}

export function isValidFullLastName(value: string) {
  const name = normalizeNameText(value);
  const letterCount = name.match(/\p{L}/gu)?.length ?? 0;
  return (
    name.length >= 2 &&
    name.length <= MAX_NAME_LENGTH &&
    letterCount >= 2 &&
    LAST_NAME_PATTERN.test(name)
  );
}

export function isLastNameInitial(value: string) {
  return INITIAL_PATTERN.test(normalizeNameText(value));
}

export function isValidLastNameForStyle(value: string, style: LastNameStyle) {
  return style === "initial"
    ? isLastNameInitial(value) || isValidFullLastName(value)
    : isValidFullLastName(value);
}

export function getLastNameInitial(value: string) {
  const cleaned = normalizeNameText(value).replace(/\./g, "");
  return cleaned.charAt(0).toUpperCase();
}

/** A verified person's name must be a first name plus a last name or initial. */
export function formatVerifiedPersonName(settings: VerifiedPersonNameSettings) {
  if (
    !isValidFirstName(settings.firstName) ||
    !isValidLastNameForStyle(settings.lastName, settings.lastNameStyle)
  ) {
    return null;
  }

  const firstName = normalizeNameText(settings.firstName);
  const lastName = settings.lastNameStyle === "initial"
    ? `${getLastNameInitial(settings.lastName)}.`
    : normalizeNameText(settings.lastName);

  return `${firstName} ${lastName}`;
}

export function isVerifiedPersonDisplayName(displayName: string) {
  const settings = buildDefaultAccountNameSettings({
    displayName,
    verified: true,
    verificationType: "standard"
  });

  return settings.mode === "person" && formatVerifiedPersonName(settings) !== null;
}

export function buildDefaultAccountNameSettings(
  account: AccountNameAccount
): AccountNameSettings {
  const mode = getAccountNameMode(account);
  const displayName = normalizeNameText(account.displayName);

  if (mode !== "person") {
    return { mode, displayName };
  }

  const [firstName = "", ...remaining] = displayName.split(" ");
  const lastName = remaining.join(" ");

  if (lastName && isLastNameInitial(lastName)) {
    const fullLastName = account.fullLastName
      ? normalizeNameText(account.fullLastName)
      : "";
    return {
      mode: "person",
      firstName,
      lastName: isValidFullLastName(fullLastName)
        ? fullLastName
        : lastName.replace(/\.$/, ""),
      lastNameStyle: "initial"
    };
  }

  if (lastName && isValidFullLastName(lastName)) {
    return {
      mode: "person",
      firstName,
      lastName,
      lastNameStyle: "full"
    };
  }

  return {
    mode: "person",
    firstName: isValidFirstName(firstName) ? firstName : "",
    lastName: lastName.replace(/\.$/, ""),
    lastNameStyle: "initial"
  };
}

export function resolveAccountNameSettings(
  account: AccountNameAccount,
  settings: AccountNameSettings | null | undefined
): AccountNameSettings {
  const defaultSettings = buildDefaultAccountNameSettings(account);

  if (!settings || settings.mode !== defaultSettings.mode) {
    return defaultSettings;
  }

  // Unverified members can choose any display name.
  if (defaultSettings.mode === "member" && settings.mode === "member") {
    return settings;
  }

  // Verified accounts cannot change their name. A verified person can only
  // choose whether the last name shows in full or as an initial. Verified
  // Creator names and pseudonyms stay locked.
  if (defaultSettings.mode === "person" && settings.mode === "person") {
    if (isValidLastNameForStyle(defaultSettings.lastName, settings.lastNameStyle)) {
      return { ...defaultSettings, lastNameStyle: settings.lastNameStyle };
    }
  }

  return defaultSettings;
}

export function validateAccountNameSettings(
  settings: AccountNameSettings
): AccountNameErrors {
  if (settings.mode === "person") {
    const errors: AccountNameErrors = {};

    if (!normalizeNameText(settings.firstName)) {
      errors.firstName = "Enter your first name.";
    } else if (!isValidFirstName(settings.firstName)) {
      errors.firstName = "Use a first name with letters, hyphens, or apostrophes only.";
    }

    const lastName = normalizeNameText(settings.lastName);
    if (!lastName) {
      errors.lastName = "Enter your last name.";
    } else if (settings.lastNameStyle === "full" && !isValidFullLastName(lastName)) {
      errors.lastName = "Enter your full last name, or choose Last initial only.";
    } else if (!isValidLastNameForStyle(lastName, settings.lastNameStyle)) {
      errors.lastName = "Use a last name with letters, spaces, hyphens, or apostrophes.";
    }

    return errors;
  }

  const displayName = normalizeNameText(settings.displayName);
  if (!displayName) {
    return { displayName: "Enter a display name." };
  }
  if (displayName.length > MAX_DISPLAY_NAME_LENGTH) {
    return { displayName: `Use ${MAX_DISPLAY_NAME_LENGTH} characters or fewer.` };
  }

  return {};
}

export function normalizeAccountNameSettings(
  settings: AccountNameSettings
): AccountNameSettings {
  if (settings.mode === "person") {
    return {
      mode: "person",
      firstName: normalizeNameText(settings.firstName),
      lastName: settings.lastNameStyle === "initial"
        ? normalizeNameText(settings.lastName).replace(/\./g, "")
        : normalizeNameText(settings.lastName),
      lastNameStyle: settings.lastNameStyle
    };
  }

  return {
    mode: settings.mode,
    displayName: normalizeNameText(settings.displayName)
  };
}

export function getPublicDisplayName(
  account: AccountNameAccount,
  settings: AccountNameSettings | null | undefined
) {
  const resolved = resolveAccountNameSettings(account, settings);

  if (resolved.mode === "person") {
    return formatVerifiedPersonName(resolved) ?? account.displayName;
  }

  return normalizeNameText(resolved.displayName) || account.displayName;
}

function isStoredSettings(value: unknown): value is AccountNameSettings {
  if (!value || typeof value !== "object") {
    return false;
  }

  const record = value as Record<string, unknown>;

  if (record.mode === "person") {
    return (
      typeof record.firstName === "string" &&
      typeof record.lastName === "string" &&
      (record.lastNameStyle === "full" || record.lastNameStyle === "initial")
    );
  }

  if (record.mode === "creator" || record.mode === "member") {
    return typeof record.displayName === "string";
  }

  return false;
}

export function parseAccountNameSettingsMap(raw: string | null): AccountNameSettingsMap {
  if (!raw) {
    return {};
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }

    const map: AccountNameSettingsMap = {};
    for (const [accountId, settings] of Object.entries(parsed)) {
      if (accountId && isStoredSettings(settings)) {
        map[accountId] = settings;
      }
    }
    return map;
  } catch {
    return {};
  }
}

export function serializeAccountNameSettingsMap(map: AccountNameSettingsMap) {
  return JSON.stringify(map);
}

export function readAccountNameSettingsMap(): AccountNameSettingsMap {
  if (typeof window === "undefined") {
    return {};
  }

  try {
    return parseAccountNameSettingsMap(
      window.localStorage.getItem(ACCOUNT_NAME_SETTINGS_STORAGE_KEY)
    );
  } catch {
    return {};
  }
}

export function readAccountNameSettings(
  accountId: string,
  account: AccountNameAccount
): AccountNameSettings | null {
  const stored = readAccountNameSettingsMap()[accountId];
  if (!stored || stored.mode !== getAccountNameMode(account)) {
    return null;
  }

  if (stored.mode === "member") {
    return normalizeNameText(stored.displayName) ? stored : null;
  }

  const resolved = resolveAccountNameSettings(account, stored);
  if (resolved.mode === "person") {
    return formatVerifiedPersonName(resolved) ? resolved : null;
  }

  return resolved;
}

export function writeAccountNameSettings(
  accountId: string,
  settings: AccountNameSettings
) {
  if (typeof window === "undefined") {
    return;
  }

  try {
    const current = readAccountNameSettingsMap();
    window.localStorage.setItem(
      ACCOUNT_NAME_SETTINGS_STORAGE_KEY,
      serializeAccountNameSettingsMap({
        ...current,
        [accountId]: normalizeAccountNameSettings(settings)
      })
    );
  } catch {
    // Keep the in-memory choice when storage is unavailable.
  }
}
