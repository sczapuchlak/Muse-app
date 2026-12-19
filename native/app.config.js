// Extends app.json. Two installed apps from this one project (docs/MUSE_IOS_BUILDS.md):
//
//   APP_VARIANT=development → "Muse Dev", life.hellomuse.app.dev, scheme muse-dev, Staging data (expo-dev-client)
//   APP_VARIANT=beta        → "Muse",     life.hellomuse.app,     scheme muse,     Production data (TestFlight)
//
// The variant fixes the app's identity; EXPO_PUBLIC_MUSE_ENV picks its backend. Both come from the EAS environment
// (development / production) on expo.dev, for cloud builds AND `eas update`, so an update can never be bundled with
// the laptop's .env.local by accident. Mismatches stop the build or update here instead of shipping:
// Muse Dev never touches Production data, and the Beta only ever talks to Production.
// With no APP_VARIANT (Expo Go on the laptop) nothing changes: Expo Go ignores the identity, .env.local picks the data.
const VARIANTS = {
  development: { name: 'Muse Dev', bundleIdentifier: 'life.hellomuse.app.dev', scheme: 'muse-dev', env: 'staging' },
  beta: { name: 'Muse', bundleIdentifier: 'life.hellomuse.app', scheme: 'muse', env: 'production' },
};
const PRODUCTION_SUPABASE = 'ajjtlpwpvxirwsygnzlt';

module.exports = ({ config }) => {
  const variantName = process.env.APP_VARIANT;
  const env = process.env.EXPO_PUBLIC_MUSE_ENV ?? 'staging';
  const extra = { ...config.extra, museEnv: env, appVariant: variantName ?? 'expo-go' };
  if (!variantName) return { ...config, name: env === 'production' ? 'Muse' : 'Muse Staging', extra };

  const variant = VARIANTS[variantName];
  if (!variant) throw new Error(`Unknown APP_VARIANT "${variantName}" (use development or beta).`);
  if (env !== variant.env) throw new Error(`${variant.name} uses ${variant.env} data, but EXPO_PUBLIC_MUSE_ENV is "${env}". Check the EAS environment.`);
  const productionUrl = (process.env.EXPO_PUBLIC_SUPABASE_URL ?? '').includes(PRODUCTION_SUPABASE);
  if (productionUrl !== (env === 'production')) throw new Error(`${variant.name}: EXPO_PUBLIC_SUPABASE_URL does not match ${env}. Check the EAS environment.`);

  return {
    ...config,
    name: variant.name,
    scheme: variant.scheme,
    ios: { ...config.ios, bundleIdentifier: variant.bundleIdentifier },
    extra,
  };
};
