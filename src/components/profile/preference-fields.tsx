import { ChoiceChips } from "@/components/ui/choice-chips";
import { Field, Input, Select } from "@/components/ui/field";
import {
  COLORS,
  COUNTRY_CODES,
  OCCASIONS,
  STYLES,
  TEMPERATURE_PREFERENCES,
} from "@/domain/taxonomy";
import type { Preferences, Profile } from "@/server/services/profile";

type Errors = Record<string, string[] | undefined> | undefined;

const regionNames = new Intl.DisplayNames(["en"], { type: "region" });
const COUNTRY_OPTIONS = COUNTRY_CODES.map((code) => ({
  code,
  label: regionNames.of(code) ?? code,
})).sort((a, b) => a.label.localeCompare(b.label));

export function ProfileFields({ profile, errors }: { profile?: Profile; errors?: Errors }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <Field
        label="Display name"
        htmlFor="display_name"
        optional
        error={errors?.display_name}
        className="sm:col-span-2"
      >
        <Input
          id="display_name"
          name="display_name"
          defaultValue={profile?.displayName ?? ""}
          maxLength={80}
          autoComplete="nickname"
        />
      </Field>
      <Field
        label="Country or region"
        htmlFor="country_code"
        optional
        error={errors?.country_code}
        hint="Used only for future seasonal guidance. Never detected automatically."
      >
        <Select id="country_code" name="country_code" defaultValue={profile?.countryCode ?? ""}>
          <option value="">Prefer not to say</option>
          {COUNTRY_OPTIONS.map((c) => (
            <option key={c.code} value={c.code}>
              {c.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="City" htmlFor="city" optional error={errors?.city}>
        <Input
          id="city"
          name="city"
          defaultValue={profile?.city ?? ""}
          maxLength={80}
          autoComplete="address-level2"
        />
      </Field>
    </div>
  );
}

export function PreferenceFields({ prefs, errors }: { prefs?: Preferences; errors?: Errors }) {
  return (
    <div className="space-y-7">
      <ChoiceChips
        name="preferred_styles"
        legend="Styles you enjoy"
        optional
        options={STYLES}
        defaultValue={prefs?.preferredStyles}
        error={errors?.preferred_styles}
      />
      <ChoiceChips
        name="preferred_colors"
        legend="Colours you like to wear"
        optional
        options={COLORS}
        defaultValue={prefs?.preferredColors}
        error={errors?.preferred_colors}
      />
      <ChoiceChips
        name="common_occasions"
        legend="What you usually dress for"
        optional
        options={OCCASIONS}
        defaultValue={prefs?.commonOccasions}
        error={errors?.common_occasions}
      />
      <ChoiceChips
        name="temperature_preference"
        legend="Temperature comfort"
        type="radio"
        optional
        options={TEMPERATURE_PREFERENCES}
        defaultValue={prefs?.temperaturePreference ? [prefs.temperaturePreference] : []}
        error={errors?.temperature_preference}
      />
    </div>
  );
}
